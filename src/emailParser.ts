/**
 * Pure TypeScript structural parser for RFC 5322 / MIME / MBOX email documents.
 *
 * Designed for linear-time O(N) scanning with zero VS Code runtime dependencies
 * so it can be unit-tested directly against the shared fixture corpus.
 */

export interface EmailHeader {
  name: string;
  normalizedName: string;
  value: string;
  startLine: number;
  endLine: number;
  valueStartColumn: number;
}

export interface Base64Block {
  startLine: number;
  endLine: number;
}

export interface MimePart {
  boundary: string;
  startLine: number;
  endLine: number;
  headerStartLine: number;
  headerEndLine: number;
  bodyStartLine: number | null;
  headers: EmailHeader[];
  contentType: string;
  filename: string | null;
  isAttachment: boolean;
  children: MimePart[];
  embeddedMessage: EmailMessage | null;
  base64Blocks: Base64Block[];
}

export interface EmailMessage {
  index: number;
  envelopeLine: number | null;
  envelopeSender: string | null;
  startLine: number;
  endLine: number;
  headerStartLine: number;
  headerEndLine: number;
  bodyStartLine: number | null;
  headers: EmailHeader[];
  messageId: string | null;
  messageIdLine: number | null;
  subject: string | null;
  from: string | null;
  contentType: string;
  filename: string | null;
  isAttachment: boolean;
  parts: MimePart[];
  base64Blocks: Base64Block[];
}

export interface ParsedEmailDocument {
  isMbox: boolean;
  messages: EmailMessage[];
  headerRanges: Array<{ startLine: number; endLine: number }>;
}

const MBOX_ENVELOPE_RE =
  /^From[ \t]+(\S+)[ \t]+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+/;
const HEADER_START_RE = /^([A-Za-z0-9-]+):([ \t]*)(.*)$/;
const FOLDED_LINE_RE = /^[ \t]+\S/;
const BOUNDARY_PARAM_RE = /\bboundary\s*=\s*(?:"([^"\r\n]+)"|([^;\s\r\n]+))/i;
const FILENAME_PARAM_RE = /\b(?:filename|name)\*?\s*=\s*(?:"([^"\r\n]+)"|([^;\s\r\n]+))/i;
const MESSAGE_ID_RE = /<([^<>\s]+@[^<>\s]+)>/;
const BASE64_LINE_RE = /^(?:[0-9A-Za-z+/]{4})+(?:[0-9A-Za-z+/]{2}==|[0-9A-Za-z+/]{3}=)?[ \t]*$/;

const MAX_HEADER_LINES = 5000;

function extractBoundary(contentTypeValue: string): string | null {
  const match = BOUNDARY_PARAM_RE.exec(contentTypeValue);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

function extractFilename(headers: EmailHeader[]): string | null {
  for (const h of headers) {
    if (h.normalizedName === 'content-disposition' || h.normalizedName === 'content-type') {
      const match = FILENAME_PARAM_RE.exec(h.value);
      if (match) {
        return match[1] ?? match[2] ?? null;
      }
    }
  }
  return null;
}

function extractMimeType(contentTypeValue: string): string {
  const semi = contentTypeValue.indexOf(';');
  const raw = (semi === -1 ? contentTypeValue : contentTypeValue.slice(0, semi)).trim();
  return raw.toLowerCase() || 'text/plain';
}

function isAttachmentPart(headers: EmailHeader[], filename: string | null): boolean {
  for (const h of headers) {
    if (h.normalizedName === 'content-disposition' && /^\s*attachment\b/i.test(h.value)) {
      return true;
    }
  }
  return filename !== null;
}

function parseHeaders(
  lines: string[],
  startLine: number,
  endLine: number
): { headers: EmailHeader[]; headerEndLine: number; bodyStartLine: number | null } {
  const headers: EmailHeader[] = [];
  const limit = Math.min(endLine, startLine + MAX_HEADER_LINES);
  let i = startLine;
  let lastHeaderLine = startLine - 1;

  while (i <= limit) {
    const line = lines[i];
    if (line.trim() === '') {
      return {
        headers,
        headerEndLine: lastHeaderLine >= startLine ? lastHeaderLine : startLine,
        bodyStartLine: i + 1 <= endLine ? i + 1 : null,
      };
    }

    const match = HEADER_START_RE.exec(line);
    if (match) {
      const name = match[1];
      const leadingWs = match[2];
      const firstVal = match[3];
      const valueStartColumn = name.length + 1 + leadingWs.length;
      const valueParts = [firstVal.trimEnd()];
      const hStart = i;
      let hEnd = i;

      while (i + 1 <= limit && FOLDED_LINE_RE.test(lines[i + 1])) {
        i += 1;
        hEnd = i;
        valueParts.push(lines[i].trim());
      }

      headers.push({
        name,
        normalizedName: name.toLowerCase(),
        value: valueParts.join(' ').trim(),
        startLine: hStart,
        endLine: hEnd,
        valueStartColumn,
      });
      lastHeaderLine = hEnd;
      i += 1;
    } else {
      // Non-header line encountered before blank line; stop header scan
      return {
        headers,
        headerEndLine: lastHeaderLine >= startLine ? lastHeaderLine : startLine,
        bodyStartLine: i,
      };
    }
  }

  return {
    headers,
    headerEndLine: lastHeaderLine >= startLine ? lastHeaderLine : startLine,
    bodyStartLine: null,
  };
}

function findBase64Blocks(lines: string[], startLine: number, endLine: number): Base64Block[] {
  const blocks: Base64Block[] = [];
  let blockStart: number | null = null;

  for (let i = startLine; i <= endLine; i += 1) {
    const line = lines[i];
    if (line.length >= 16 && BASE64_LINE_RE.test(line)) {
      if (blockStart === null) {
        blockStart = i;
      }
    } else {
      if (blockStart !== null && i - 1 - blockStart >= 2) {
        blocks.push({ startLine: blockStart, endLine: i - 1 });
      }
      blockStart = null;
    }
  }

  if (blockStart !== null && endLine - blockStart >= 2) {
    blocks.push({ startLine: blockStart, endLine });
  }

  return blocks;
}

function parseSingleMessage(
  lines: string[],
  startLine: number,
  endLine: number,
  index: number,
  envelopeLine: number | null,
  sender: string | null,
  headerRanges: Array<{ startLine: number; endLine: number }>,
  depth = 0
): EmailMessage | null {
  const headerStart = envelopeLine !== null ? envelopeLine + 1 : startLine;
  if (headerStart > endLine) {
    return null;
  }

  const { headers, headerEndLine, bodyStartLine } = parseHeaders(lines, headerStart, endLine);
  if (headers.length > 0) {
    headerRanges.push({ startLine: headerStart, endLine: headerEndLine });
  }

  const msgIdHeader = headers.find((h) => h.normalizedName === 'message-id');
  const msgIdMatch = msgIdHeader ? MESSAGE_ID_RE.exec(msgIdHeader.value) : null;
  const messageId = msgIdMatch ? msgIdMatch[1] : null;
  const messageIdLine = msgIdHeader && messageId ? msgIdHeader.startLine : null;
  const subject = headers.find((h) => h.normalizedName === 'subject')?.value ?? null;
  const from = headers.find((h) => h.normalizedName === 'from')?.value ?? sender;
  const ctHeader = headers.find((h) => h.normalizedName === 'content-type');
  const contentType = ctHeader ? extractMimeType(ctHeader.value) : 'text/plain';
  const filename = extractFilename(headers);
  const isAttachment = isAttachmentPart(headers, filename);
  const boundary = ctHeader ? extractBoundary(ctHeader.value) : null;

  let parts: MimePart[] = [];
  let base64Blocks: Base64Block[] = [];

  if (bodyStartLine !== null && bodyStartLine <= endLine) {
    if (boundary) {
      parts = parseMultipartBody(lines, boundary, bodyStartLine, endLine, headerRanges, depth);
    } else {
      base64Blocks = findBase64Blocks(lines, bodyStartLine, endLine);
    }
  }

  return {
    index,
    envelopeLine,
    envelopeSender: sender,
    startLine,
    endLine,
    headerStartLine: headerStart,
    headerEndLine,
    bodyStartLine,
    headers,
    messageId,
    messageIdLine,
    subject,
    from,
    contentType,
    filename,
    isAttachment,
    parts,
    base64Blocks,
  };
}

function parseMultipartBody(
  lines: string[],
  boundary: string,
  startLine: number,
  endLine: number,
  headerRanges: Array<{ startLine: number; endLine: number }>,
  depth = 0
): MimePart[] {
  const openMarker = `--${boundary}`;
  const closeMarker = `--${boundary}--`;

  const partStarts: number[] = [];
  let closeLine: number | null = null;

  for (let i = startLine; i <= endLine; i += 1) {
    const trimmed = lines[i].trimEnd();
    if (trimmed === closeMarker) {
      closeLine = i;
      break;
    }
    if (trimmed === openMarker) {
      partStarts.push(i);
    }
  }

  const parts: MimePart[] = [];
  for (let idx = 0; idx < partStarts.length; idx += 1) {
    const partStart = partStarts[idx];
    const nextStart = idx + 1 < partStarts.length ? partStarts[idx + 1] : closeLine;
    const partEnd = nextStart !== null ? nextStart - 1 : endLine;

    const headerStart = partStart + 1;
    if (headerStart > partEnd) {
      continue;
    }

    const { headers, headerEndLine, bodyStartLine } = parseHeaders(lines, headerStart, partEnd);
    if (headers.length > 0) {
      headerRanges.push({ startLine: headerStart, endLine: headerEndLine });
    }

    const ctHeader = headers.find((h) => h.normalizedName === 'content-type');
    const contentType = ctHeader ? extractMimeType(ctHeader.value) : 'text/plain';
    const filename = extractFilename(headers);
    const isAttachment = isAttachmentPart(headers, filename);
    const nestedBoundary = ctHeader ? extractBoundary(ctHeader.value) : null;

    let children: MimePart[] = [];
    let embeddedMessage: EmailMessage | null = null;
    let base64Blocks: Base64Block[] = [];

    if (bodyStartLine !== null && bodyStartLine <= partEnd) {
      if (nestedBoundary) {
        children = parseMultipartBody(
          lines,
          nestedBoundary,
          bodyStartLine,
          partEnd,
          headerRanges,
          depth + 1
        );
      } else if (contentType === 'message/rfc822' && depth < 8) {
        embeddedMessage = parseSingleMessage(
          lines,
          bodyStartLine,
          partEnd,
          0,
          null,
          null,
          headerRanges,
          depth + 1
        );
      } else {
        base64Blocks = findBase64Blocks(lines, bodyStartLine, partEnd);
      }
    }

    parts.push({
      boundary,
      startLine: partStart,
      endLine: partEnd,
      headerStartLine: headerStart,
      headerEndLine,
      bodyStartLine,
      headers,
      contentType,
      filename,
      isAttachment,
      children,
      embeddedMessage,
      base64Blocks,
    });
  }

  return parts;
}

/**
 * Parse an entire email or MBOX document into structured messages, headers,
 * MIME parts, and Base64 payload ranges.
 */
export function parseEmailDocument(text: string): ParsedEmailDocument {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  // Trim trailing empty element produced by final newline if document has > 1 line
  if (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  const envelopeLines: Array<{ line: number; sender: string }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = MBOX_ENVELOPE_RE.exec(lines[i]);
    if (match) {
      envelopeLines.push({ line: i, sender: match[1] });
    }
  }

  const isMbox = envelopeLines.length > 0;
  const headerRanges: Array<{ startLine: number; endLine: number }> = [];
  const messages: EmailMessage[] = [];

  const slices: Array<{ startLine: number; endLine: number; envelopeLine: number | null; sender: string | null }> = [];
  if (isMbox) {
    for (let idx = 0; idx < envelopeLines.length; idx += 1) {
      const start = envelopeLines[idx].line;
      const end = idx + 1 < envelopeLines.length ? envelopeLines[idx + 1].line - 1 : lines.length - 1;
      slices.push({
        startLine: start,
        endLine: end,
        envelopeLine: start,
        sender: envelopeLines[idx].sender,
      });
    }
  } else if (lines.length > 0) {
    slices.push({
      startLine: 0,
      endLine: lines.length - 1,
      envelopeLine: null,
      sender: null,
    });
  }

  for (let idx = 0; idx < slices.length; idx += 1) {
    const slice = slices[idx];
    const msg = parseSingleMessage(
      lines,
      slice.startLine,
      slice.endLine,
      idx,
      slice.envelopeLine,
      slice.sender,
      headerRanges,
      0
    );
    if (msg) {
      messages.push(msg);
    }
  }

  return { isMbox, messages, headerRanges };
}

/**
 * Fast header-only Message-ID scanner for cross-file workspace lookup.
 * Stops scanning each message at the first blank line so multi-MB Base64
 * payloads are never read into header parsing.
 */
export function extractMessageIds(
  text: string
): Array<{ messageId: string; line: number; subject: string | null }> {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const results: Array<{ messageId: string; line: number; subject: string | null }> = [];

  let inHeaders = true;
  let currentMsgId: { messageId: string; line: number } | null = null;
  let currentSubject: string | null = null;

  const flush = () => {
    if (currentMsgId) {
      results.push({ ...currentMsgId, subject: currentSubject });
    }
    currentMsgId = null;
    currentSubject = null;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (MBOX_ENVELOPE_RE.test(line)) {
      flush();
      inHeaders = true;
      continue;
    }

    if (!inHeaders) {
      continue;
    }

    if (line.trim() === '') {
      flush();
      inHeaders = false;
      continue;
    }

    const match = HEADER_START_RE.exec(line);
    if (!match) {
      continue;
    }

    const normalized = match[1].toLowerCase();
    if (normalized === 'message-id') {
      const headerLine = i;
      let fullVal = match[3];
      while (i + 1 < lines.length && FOLDED_LINE_RE.test(lines[i + 1])) {
        i += 1;
        fullVal += ' ' + lines[i].trim();
      }
      const idMatch = MESSAGE_ID_RE.exec(fullVal);
      if (idMatch) {
        currentMsgId = { messageId: idMatch[1], line: headerLine };
      }
    } else if (normalized === 'subject') {
      let fullVal = match[3].trim();
      while (i + 1 < lines.length && FOLDED_LINE_RE.test(lines[i + 1])) {
        i += 1;
        fullVal += ' ' + lines[i].trim();
      }
      currentSubject = fullVal.trim() || null;
    }
  }

  flush();
  return results;
}

export interface PlainFoldingRange {
  start: number;
  end: number;
}

function collectBase64Folds(blocks: Base64Block[], out: PlainFoldingRange[]): void {
  for (const block of blocks) {
    if (block.endLine > block.startLine) {
      out.push({ start: block.startLine, end: block.endLine });
    }
  }
}

function collectMessageFolds(msg: EmailMessage, isMbox: boolean, out: PlainFoldingRange[]): void {
  if (isMbox && msg.endLine > msg.startLine) {
    out.push({ start: msg.startLine, end: msg.endLine });
  }
  if (msg.headers.length > 0 && msg.headerEndLine > msg.headerStartLine) {
    out.push({ start: msg.headerStartLine, end: msg.headerEndLine });
  }
  collectBase64Folds(msg.base64Blocks, out);
  collectPartFolds(msg.parts, out);
}

function collectPartFolds(parts: MimePart[], out: PlainFoldingRange[]): void {
  for (const part of parts) {
    if (part.endLine > part.startLine) {
      out.push({ start: part.startLine, end: part.endLine });
    }
    if (part.headers.length > 0 && part.headerEndLine > part.headerStartLine) {
      out.push({ start: part.headerStartLine, end: part.headerEndLine });
    }
    collectBase64Folds(part.base64Blocks, out);
    collectPartFolds(part.children, out);
    if (part.embeddedMessage) {
      collectMessageFolds(part.embeddedMessage, false, out);
    }
  }
}

/**
 * Compute folding ranges for header blocks, MIME multipart sections, Base64
 * payloads, and individual MBOX messages.
 */
export function computeEmailFoldingRanges(parsed: ParsedEmailDocument): PlainFoldingRange[] {
  const ranges: PlainFoldingRange[] = [];

  for (const msg of parsed.messages) {
    collectMessageFolds(msg, parsed.isMbox, ranges);
  }

  return ranges;
}

/**
 * Returns true if the given 0-based line number falls inside any header block
 * (either top-level message headers or MIME part headers).
 */
export function isLineInHeaderBlock(doc: ParsedEmailDocument, lineNumber: number): boolean {
  return doc.headerRanges.some(
    (range) => lineNumber >= range.startLine && lineNumber <= range.endLine
  );
}
