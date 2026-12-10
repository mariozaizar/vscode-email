import { parseEmailDocument, type EmailHeader, type EmailMessage, type MimePart } from './emailParser.js';
import {
  decodeBase64ToBytes,
  decodeBytesWithCharset,
  decodeEncodedWords,
  decodeQuotedPrintableToBytes,
  extractCharsetFromHeaders,
} from './emailTransforms.js';

export interface EmailPreviewData {
  subject: string;
  from: string;
  to: string;
  cc: string;
  date: string;
  messageId: string;
  bodyHtml: string;
  isHtml: boolean;
  attachments: Array<{ filename: string; contentType: string }>;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodePartBody(
  lines: string[],
  headers: EmailHeader[],
  bodyStartLine: number | null,
  endLine: number
): string {
  if (bodyStartLine === null || bodyStartLine > endLine) {
    return '';
  }
  const raw = lines.slice(bodyStartLine, endLine + 1).join('\n');
  const charset = extractCharsetFromHeaders(headers);
  const cte =
    headers
      .find((h) => h.normalizedName === 'content-transfer-encoding')
      ?.value.trim()
      .toLowerCase() ?? '';

  if (cte === 'base64') {
    const bytes = decodeBase64ToBytes(raw);
    return bytes ? decodeBytesWithCharset(bytes, charset) : raw;
  }
  if (cte === 'quoted-printable') {
    const bytes = decodeQuotedPrintableToBytes(raw);
    return decodeBytesWithCharset(bytes, charset);
  }
  return raw;
}

function collectPartsFlat(parts: MimePart[], out: MimePart[] = []): MimePart[] {
  for (const part of parts) {
    out.push(part);
    if (part.children.length > 0) {
      collectPartsFlat(part.children, out);
    }
  }
  return out;
}

function detectSupportedImageMime(bytes: Uint8Array, declaredContentType: string): string | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (/^image\/(?:png|jpeg|gif|webp)$/i.test(declaredContentType)) {
    return declaredContentType.toLowerCase();
  }
  return null;
}

const DROP_WITH_CONTENT_TAGS = new Set(['script', 'iframe', 'object', 'applet']);
const DROP_TAG_ONLY = new Set(['embed', 'base', 'form', 'input', 'button']);
const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);

function isAsciiSpace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function isTagNameChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    ch === '-' ||
    ch === ':'
  );
}

function findTagEnd(html: string, start: number): number {
  let quote: string | null = null;
  for (let i = start; i < html.length; i += 1) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

function sanitizeTagAttributes(tagName: string, rawAttrs: string, selfClosing: boolean): string {
  const kept: string[] = [];
  let i = 0;
  let isMetaRefresh = false;

  while (i < rawAttrs.length) {
    while (i < rawAttrs.length && (isAsciiSpace(rawAttrs[i]) || rawAttrs[i] === '/')) {
      i += 1;
    }
    if (i >= rawAttrs.length) {
      break;
    }

    const nameStart = i;
    while (
      i < rawAttrs.length &&
      !isAsciiSpace(rawAttrs[i]) &&
      rawAttrs[i] !== '=' &&
      rawAttrs[i] !== '/' &&
      rawAttrs[i] !== '>'
    ) {
      i += 1;
    }
    const attrName = rawAttrs.slice(nameStart, i);
    const attrLower = attrName.toLowerCase();

    while (i < rawAttrs.length && isAsciiSpace(rawAttrs[i])) {
      i += 1;
    }

    let hasValue = false;
    let rawValue = '';
    let quoteChar = '"';
    if (i < rawAttrs.length && rawAttrs[i] === '=') {
      hasValue = true;
      i += 1;
      while (i < rawAttrs.length && isAsciiSpace(rawAttrs[i])) {
        i += 1;
      }
      if (i < rawAttrs.length && (rawAttrs[i] === '"' || rawAttrs[i] === "'")) {
        quoteChar = rawAttrs[i];
        i += 1;
        const valStart = i;
        while (i < rawAttrs.length && rawAttrs[i] !== quoteChar) {
          i += 1;
        }
        rawValue = rawAttrs.slice(valStart, i);
        if (i < rawAttrs.length && rawAttrs[i] === quoteChar) {
          i += 1;
        }
      } else {
        const valStart = i;
        while (i < rawAttrs.length && !isAsciiSpace(rawAttrs[i]) && rawAttrs[i] !== '>') {
          i += 1;
        }
        rawValue = rawAttrs.slice(valStart, i);
      }
    }

    if (!attrLower || attrLower.startsWith('on')) {
      continue;
    }

    if (tagName === 'meta' && attrLower === 'http-equiv' && rawValue.trim().toLowerCase() === 'refresh') {
      isMetaRefresh = true;
    }

    if ((tagName === 'a' || tagName === 'area') && attrLower === 'href') {
      continue;
    }

    if (hasValue && URL_ATTRS.has(attrLower)) {
      const normalized = rawValue.replace(/[\x00-\x20]+/g, '').toLowerCase();
      const isSafeDataImage =
        attrLower === 'src' && /^data:image\/(?:png|jpeg|gif|webp);base64,/.test(normalized);
      if (
        normalized.startsWith('javascript:') ||
        normalized.startsWith('vbscript:') ||
        (normalized.startsWith('data:') && !isSafeDataImage)
      ) {
        kept.push(`${attrName}="#"`);
        continue;
      }
    }

    if (hasValue) {
      kept.push(`${attrName}=${quoteChar}${rawValue}${quoteChar}`);
    } else {
      kept.push(attrName);
    }
  }

  if (isMetaRefresh) {
    return '';
  }

  const attrsStr = kept.length > 0 ? ` ${kept.join(' ')}` : '';
  return `<${tagName}${attrsStr}${selfClosing ? ' /' : ''}>`;
}

/**
 * Strip dangerous tags, inline event handlers, and javascript:/vbscript: URIs
 * from untrusted email HTML using a single-pass O(N) tag/attribute tokenizer.
 */
export function sanitizeEmailHtml(html: string): string {
  const out: string[] = [];
  let skipUntilTag: string | null = null;
  let i = 0;

  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      if (!skipUntilTag) {
        out.push(html.slice(i));
      }
      break;
    }

    if (!skipUntilTag && lt > i) {
      out.push(html.slice(i, lt));
    }

    // Preserve HTML comments / DOCTYPE safely when not skipping
    if (html.startsWith('<!--', lt)) {
      const endComment = html.indexOf('-->', lt + 4);
      const nextIdx = endComment === -1 ? html.length : endComment + 3;
      i = nextIdx;
      continue;
    }
    if (html.startsWith('<!', lt)) {
      const gt = html.indexOf('>', lt + 2);
      const nextIdx = gt === -1 ? html.length : gt + 1;
      if (!skipUntilTag) {
        out.push(html.slice(lt, nextIdx));
      }
      i = nextIdx;
      continue;
    }

    const gt = findTagEnd(html, lt + 1);
    if (gt === -1) {
      if (!skipUntilTag) {
        out.push(escapeHtml(html.slice(lt)));
      }
      break;
    }

    let cursor = lt + 1;
    let isClosing = false;
    if (cursor < gt && html[cursor] === '/') {
      isClosing = true;
      cursor += 1;
    }
    while (cursor < gt && isAsciiSpace(html[cursor])) {
      cursor += 1;
    }

    const nameStart = cursor;
    while (cursor < gt && isTagNameChar(html[cursor])) {
      cursor += 1;
    }
    const tagName = html.slice(nameStart, cursor).toLowerCase();

    if (!tagName) {
      if (!skipUntilTag) {
        out.push(escapeHtml(html.slice(lt, gt + 1)));
      }
      i = gt + 1;
      continue;
    }

    if (skipUntilTag) {
      if (isClosing && tagName === skipUntilTag) {
        skipUntilTag = null;
      }
      i = gt + 1;
      continue;
    }

    if (DROP_WITH_CONTENT_TAGS.has(tagName)) {
      const selfClosing = !isClosing && html.slice(cursor, gt).trimEnd().endsWith('/');
      if (!isClosing && !selfClosing) {
        skipUntilTag = tagName;
      }
      i = gt + 1;
      continue;
    }

    if (DROP_TAG_ONLY.has(tagName)) {
      i = gt + 1;
      continue;
    }

    if (isClosing) {
      out.push(`</${tagName}>`);
    } else {
      const rawAttrs = html.slice(cursor, gt);
      const selfClosing = rawAttrs.trimEnd().endsWith('/');
      const trimmedAttrs = selfClosing ? rawAttrs.trimEnd().slice(0, -1) : rawAttrs;
      out.push(sanitizeTagAttributes(tagName, trimmedAttrs, selfClosing));
    }

    i = gt + 1;
  }

  return out.join('');
}

function buildCidMap(lines: string[], parts: MimePart[]): Map<string, string> {
  const cidMap = new Map<string, string>();
  for (const part of parts) {
    const cidHeader = part.headers.find((h) => h.normalizedName === 'content-id');
    if (!cidHeader || part.bodyStartLine === null || part.bodyStartLine > part.endLine) {
      continue;
    }
    const cid = cidHeader.value.trim().replace(/^<|>$/g, '').toLowerCase();
    if (!cid) {
      continue;
    }
    const cte =
      part.headers
        .find((h) => h.normalizedName === 'content-transfer-encoding')
        ?.value.trim()
        .toLowerCase() ?? '';
    if (cte !== 'base64') {
      continue;
    }
    const raw = lines.slice(part.bodyStartLine, part.endLine + 1).join('\n');
    const bytes = decodeBase64ToBytes(raw);
    if (!bytes || bytes.byteLength > 2 * 1024 * 1024) {
      continue;
    }
    const mime = detectSupportedImageMime(bytes, part.contentType);
    if (mime) {
      cidMap.set(cid, `data:${mime};base64,${bytes.toString('base64')}`);
    }
  }
  return cidMap;
}

/**
 * Extract structured email headers, best renderable body (HTML preferred over
 * plain-text, with inline `cid:` images resolved), and attachment metadata.
 */
export function extractEmailPreviewData(documentText: string): EmailPreviewData {
  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  const doc = parseEmailDocument(documentText);
  const msg: EmailMessage | undefined = doc.messages[0];

  if (!msg) {
    return {
      subject: '(empty document)',
      from: '',
      to: '',
      cc: '',
      date: '',
      messageId: '',
      bodyHtml: '<p><em>No email content found.</em></p>',
      isHtml: false,
      attachments: [],
    };
  }

  const getHeader = (name: string): string =>
    decodeEncodedWords(msg.headers.find((h) => h.normalizedName === name)?.value ?? '');

  const subject = getHeader('subject') || '(no subject)';
  const from = getHeader('from');
  const to = getHeader('to');
  const cc = getHeader('cc');
  const date = getHeader('date');
  const messageId = getHeader('message-id');

  const flatParts = collectPartsFlat(msg.parts);
  const attachments = flatParts
    .filter((p) => p.isAttachment)
    .map((p) => ({
      filename: p.filename ? decodeEncodedWords(p.filename) : p.contentType,
      contentType: p.contentType,
    }));

  const cidMap = buildCidMap(lines, flatParts);

  // Prefer non-attachment text/html (or text/x-amp-html), then text/plain
  const htmlPart = flatParts.find(
    (p) => !p.isAttachment && (p.contentType === 'text/html' || p.contentType === 'text/x-amp-html')
  );
  const plainPart = flatParts.find((p) => !p.isAttachment && p.contentType === 'text/plain');

  let rawHtml: string | null = null;
  let rawPlain: string | null = null;

  if (htmlPart) {
    rawHtml = decodePartBody(lines, htmlPart.headers, htmlPart.bodyStartLine, htmlPart.endLine);
  } else if (plainPart) {
    rawPlain = decodePartBody(lines, plainPart.headers, plainPart.bodyStartLine, plainPart.endLine);
  } else if (msg.parts.length === 0) {
    const body = decodePartBody(lines, msg.headers, msg.bodyStartLine, msg.endLine);
    if (msg.contentType === 'text/html' || msg.contentType === 'text/x-amp-html') {
      rawHtml = body;
    } else {
      rawPlain = body;
    }
  }

  if (rawHtml !== null) {
    let safeHtml = sanitizeEmailHtml(rawHtml);
    if (cidMap.size > 0) {
      safeHtml = safeHtml.replace(
        /src\s*=\s*(["'])cid:([^"']+)\1/gi,
        (full, quote: string, cidRef: string) => {
          const dataUri = cidMap.get(cidRef.trim().toLowerCase());
          return dataUri ? `src=${quote}${dataUri}${quote}` : full;
        }
      );
    }
    return { subject, from, to, cc, date, messageId, bodyHtml: safeHtml, isHtml: true, attachments };
  }

  const plainBody = rawPlain ?? '';
  const bodyHtml = plainBody.trim()
    ? `<pre class="email-plain-body">${escapeHtml(plainBody)}</pre>`
    : '<p class="email-empty"><em>(Empty body)</em></p>';

  return { subject, from, to, cc, date, messageId, bodyHtml, isHtml: false, attachments };
}

export interface PreviewRenderOptions {
  allowRemoteImages?: boolean;
  title?: string;
}

/**
 * Build the complete sandboxed Webview HTML document with strict CSP.
 * External images are blocked by default (`img-src data:`) unless
 * `options.allowRemoteImages` is explicitly enabled.
 */
export function buildEmailPreviewWebviewHtml(
  documentText: string,
  options?: PreviewRenderOptions
): string {
  const allowRemoteImages = options?.allowRemoteImages === true;
  const headingTitle = options?.title?.trim()
    ? `Preview: ${options.title.trim()}`
    : 'Email preview';
  const imgSrc = allowRemoteImages ? 'data: https: http:' : 'data:';
  const footerNote = allowRemoteImages
    ? 'Links and scripts are blocked for security. External images are enabled via <code>email.preview.allowRemoteImages</code>.'
    : 'External images, links, and scripts are blocked by default for privacy and security. Setting: <code>email.preview.allowRemoteImages</code>.';
  const data = extractEmailPreviewData(documentText);

  const metaRows: string[] = [];
  if (data.messageId) {
    metaRows.push(`<tr><th>Message-ID</th><td>${escapeHtml(data.messageId)}</td></tr>`);
  }
  if (data.date) {
    metaRows.push(`<tr><th>Date</th><td>${escapeHtml(data.date)}</td></tr>`);
  }
  if (data.subject) {
    metaRows.push(`<tr><th>Subject</th><td>${escapeHtml(data.subject)}</td></tr>`);
  }
  if (data.from) {
    metaRows.push(`<tr><th>From</th><td>${escapeHtml(data.from)}</td></tr>`);
  }
  if (data.to) {
    metaRows.push(`<tr><th>To</th><td>${escapeHtml(data.to)}</td></tr>`);
  }
  if (data.cc) {
    metaRows.push(`<tr><th>Cc</th><td>${escapeHtml(data.cc)}</td></tr>`);
  }

  const attachmentBadges =
    data.attachments.length > 0
      ? `<div class="attachments">${data.attachments
          .map(
            (a) =>
              `<span class="badge" title="${escapeHtml(a.contentType)}">📎 ${escapeHtml(a.filename)}</span>`
          )
          .join('')}</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(headingTitle)}</title>
  <style>
    :root {
      color-scheme: light;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1f2328;
      background: #ffffff;
      line-height: 1.5;
    }
    .vscode-email-preview-shell {
      padding: 16px !important;
      box-sizing: border-box;
      min-height: 100vh;
      background: #ffffff;
    }
    .header-card {
      border: 1px solid #d0d7de;
      border-radius: 8px;
      padding: 14px 16px;
      margin-bottom: 16px;
      background: #f6f8fa;
    }
    .subject {
      margin: 0 0 10px 0;
      font-size: 1.15rem;
      font-weight: 600;
      word-break: break-word;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9rem;
    }
    .meta-table th {
      text-align: left;
      vertical-align: top;
      width: 96px;
      white-space: nowrap;
      padding: 2px 10px 2px 0;
      color: #57606a;
      font-weight: 600;
    }
    .meta-table td {
      padding: 2px 0;
      word-break: break-word;
    }
    .attachments {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid #d0d7de;
    }
    .badge {
      display: inline-block;
      font-size: 0.82rem;
      padding: 2px 8px;
      border-radius: 12px;
      background: #eaeef2;
      color: #1f2328;
    }
    .body-container {
      border: 1px solid #d0d7de;
      border-radius: 8px;
      padding: 16px;
      background: #ffffff;
      color: #1f2328;
      overflow-x: auto;
    }
    .body-container a {
      pointer-events: none !important;
      cursor: default !important;
      text-decoration: underline dotted;
    }
    .email-plain-body {
      margin: 0;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 0.92rem;
    }
    .email-empty {
      color: #57606a;
      margin: 0;
    }
    .csp-note {
      margin-top: 12px;
      font-size: 0.78rem;
      color: #57606a;
    }
  </style>
</head>
<body>
  <div class="vscode-email-preview-shell">
    <header class="header-card">
      <h1 class="subject">${escapeHtml(headingTitle)}</h1>
      ${metaRows.length > 0 ? `<table class="meta-table">${metaRows.join('')}</table>` : ''}
      ${attachmentBadges}
    </header>
    <main class="body-container">
      ${data.bodyHtml}
    </main>
    <footer class="csp-note">${footerNote}</footer>
  </div>
</body>
</html>`;
}
