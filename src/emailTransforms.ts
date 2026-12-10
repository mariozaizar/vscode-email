import * as path from 'node:path';
import { parseEmailDocument, type EmailHeader, type MimePart } from './emailParser.js';

export interface DecodeTextResult {
  ok: boolean;
  text: string;
  reason?: 'empty' | 'invalid' | 'binary' | 'unchanged';
}

export interface ExtractedAttachment {
  bytes: Buffer;
  filename: string;
  contentType: string;
}

const MIME_EXTENSIONS: Record<string, string> = {
  'application/json': '.json',
  'application/pdf': '.pdf',
  'application/xml': '.xml',
  'application/zip': '.zip',
  'image/bmp': '.bmp',
  'image/gif': '.gif',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/svg+xml': '.svg',
  'image/webp': '.webp',
  'message/rfc822': '.eml',
  'text/calendar': '.ics',
  'text/csv': '.csv',
  'text/html': '.html',
  'text/plain': '.txt',
  'text/x-diff': '.diff',
  'text/x-patch': '.patch',
  'text/xml': '.xml',
};

const BASE64_CLEAN_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const CHARSET_PARAM_RE = /\bcharset\s*=\s*(?:"([^"]+)"|([^\s;]+))/i;
const ENCODED_WORD_RE = /=\?([a-zA-Z0-9_.-]+)(?:\*[a-zA-Z0-9_.-]+)?\?([bBqQ])\?([^?\s]*)\?=/g;
const ADJACENT_ENCODED_WORDS_RE = /(\?=)[ \t\r\n]+(=\?)/g;

/**
 * Decode raw bytes using a MIME charset name (via Node's ICU TextDecoder)
 * with safe fallback to UTF-8 and Latin-1.
 */
export function decodeBytesWithCharset(bytes: Uint8Array, charset = 'utf-8'): string {
  const candidates = [charset.trim().toLowerCase(), 'utf-8', 'latin1'];
  for (const enc of candidates) {
    if (!enc) {
      continue;
    }
    try {
      const decoder = new TextDecoder(enc, { fatal: enc === 'utf-8' });
      return decoder.decode(bytes);
    } catch {
      continue;
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/**
 * Heuristic check for binary payloads (NUL bytes or excessive control bytes)
 * to prevent corrupting editor buffers during in-place decoding.
 */
export function isLikelyBinary(bytes: Uint8Array): boolean {
  if (bytes.length === 0) {
    return false;
  }
  const sampleLen = Math.min(bytes.length, 4096);
  let controlCount = 0;
  for (let i = 0; i < sampleLen; i += 1) {
    const b = bytes[i];
    if (b === 0x00) {
      return true;
    }
    if (b < 0x09 || (b > 0x0d && b < 0x20 && b !== 0x1b)) {
      controlCount += 1;
    }
  }
  return controlCount / sampleLen > 0.1;
}

/**
 * Decode a Base64 string (single-line or multi-line) into raw bytes.
 * Returns null if the input is not valid Base64.
 */
export function decodeBase64ToBytes(text: string): Buffer | null {
  const clean = text.replace(/\s+/g, '');
  if (clean.length < 4 || !BASE64_CLEAN_RE.test(clean)) {
    return null;
  }
  const padLen = (4 - (clean.length % 4)) % 4;
  const padded = clean + '='.repeat(padLen);
  return Buffer.from(padded, 'base64');
}

/**
 * Decode Base64 to text with a binary safeguard.
 */
export function decodeBase64Text(text: string, charset = 'utf-8'): DecodeTextResult {
  if (!text.trim()) {
    return { ok: false, text, reason: 'empty' };
  }
  const bytes = decodeBase64ToBytes(text);
  if (!bytes || bytes.length === 0) {
    return { ok: false, text, reason: 'invalid' };
  }
  if (isLikelyBinary(bytes)) {
    return { ok: false, text, reason: 'binary' };
  }
  return { ok: true, text: decodeBytesWithCharset(bytes, charset) };
}

/**
 * Encode UTF-8 text to Base64 wrapped at RFC 2045's 76-character line limit.
 */
export function encodeBase64Text(text: string, lineWidth = 76): string {
  const b64 = Buffer.from(text, 'utf8').toString('base64');
  if (lineWidth <= 0 || b64.length <= lineWidth) {
    return b64;
  }
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += lineWidth) {
    lines.push(b64.slice(i, i + lineWidth));
  }
  return lines.join('\n');
}

/**
 * Decode Quoted-Printable text into raw bytes (unwrapping soft line breaks and
 * decoding =XX hex sequences).
 */
export function decodeQuotedPrintableToBytes(text: string): Buffer {
  // Unwrap RFC 2045 soft line breaks: '=' followed by optional spaces/tabs and newline
  const unwrapped = text.replace(/=[ \t]*\r?\n/g, '');
  const out: number[] = [];

  for (let i = 0; i < unwrapped.length; i += 1) {
    const ch = unwrapped[i];
    if (
      ch === '=' &&
      i + 2 < unwrapped.length &&
      /^[0-9A-Fa-f]{2}$/.test(unwrapped.slice(i + 1, i + 3))
    ) {
      out.push(Number.parseInt(unwrapped.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = Buffer.from(ch, 'utf8');
      for (const byte of encoded) {
        out.push(byte);
      }
    }
  }

  return Buffer.from(out);
}

/**
 * Decode Quoted-Printable text using the declared MIME charset with a binary safeguard.
 */
export function decodeQuotedPrintableText(text: string, charset = 'utf-8'): DecodeTextResult {
  if (!text) {
    return { ok: false, text, reason: 'empty' };
  }
  if (!/=(?:[0-9A-Fa-f]{2}|[ \t]*(?:\r?\n|$))/.test(text)) {
    return { ok: false, text, reason: 'unchanged' };
  }
  const bytes = decodeQuotedPrintableToBytes(text);
  if (isLikelyBinary(bytes)) {
    return { ok: false, text, reason: 'binary' };
  }
  const decoded = decodeBytesWithCharset(bytes, charset);
  if (decoded === text) {
    return { ok: false, text, reason: 'unchanged' };
  }
  return { ok: true, text: decoded };
}

/**
 * Encode UTF-8 text to RFC 2045 Quoted-Printable with 76-character soft wraps.
 */
export function encodeQuotedPrintableText(text: string, lineWidth = 76): string {
  const inputLines = text.replace(/\r\n/g, '\n').split('\n');
  const encodedLines: string[] = [];

  for (const line of inputLines) {
    const bytes = Buffer.from(line, 'utf8');
    let current = '';

    const pushToken = (token: string) => {
      if (current.length + token.length > lineWidth - 1) {
        encodedLines.push(`${current}=`);
        current = token;
      } else {
        current += token;
      }
    };

    for (let i = 0; i < bytes.length; i += 1) {
      const b = bytes[i];
      const isLast = i === bytes.length - 1;
      const isTrailingWs = isLast && (b === 0x20 || b === 0x09);
      const isSafeLiteral =
        !isTrailingWs && ((b >= 33 && b <= 60) || (b >= 62 && b <= 126) || b === 0x20 || b === 0x09);

      if (isSafeLiteral) {
        pushToken(String.fromCharCode(b));
      } else {
        pushToken(`=${b.toString(16).toUpperCase().padStart(2, '0')}`);
      }
    }

    encodedLines.push(current);
  }

  return encodedLines.join('\n');
}

/**
 * Decode RFC 2047 encoded-words (`=?charset[*lang]?B|Q?text?=`) within a string.
 */
export function decodeEncodedWords(text: string): string {
  if (!text || !text.includes('=?')) {
    return text;
  }

  // RFC 2047 §6.2: linear whitespace between adjacent encoded-words is ignored
  const normalized = text.replace(ADJACENT_ENCODED_WORDS_RE, '$1$2');

  return normalized.replace(
    ENCODED_WORD_RE,
    (fullMatch, charset: string, encoding: string, payload: string) => {
      try {
        const enc = encoding.toUpperCase();
        let bytes: Buffer;
        if (enc === 'B') {
          const decoded = decodeBase64ToBytes(payload);
          if (!decoded) {
            return fullMatch;
          }
          bytes = decoded;
        } else {
          // RFC 2047 Q-encoding: '_' represents 0x20 (space)
          const qPayload = payload.replace(/_/g, ' ');
          bytes = decodeQuotedPrintableToBytes(qPayload);
        }
        return decodeBytesWithCharset(bytes, charset);
      } catch {
        return fullMatch;
      }
    }
  );
}

/**
 * Extract the declared charset from a list of headers, defaulting to utf-8.
 */
export function extractCharsetFromHeaders(headers: EmailHeader[]): string {
  for (const h of headers) {
    if (h.normalizedName === 'content-type') {
      const m = CHARSET_PARAM_RE.exec(h.value);
      const cs = m?.[1] ?? m?.[2];
      if (cs) {
        return cs.trim();
      }
    }
  }
  return 'utf-8';
}

function sanitizeFilename(rawName: string): string {
  const decoded = decodeEncodedWords(rawName).trim();
  const base = path.basename(decoded.replace(/\\/g, '/'));
  // Strip ASCII control characters and reserved filename characters
  const cleaned = base.replace(/[\x00-\x1f<>:"|?*]/g, '_').trim();
  return cleaned || 'attachment.bin';
}

function findDeepestPartAtLine(parts: MimePart[], line: number): MimePart | null {
  for (const part of parts) {
    if (line >= part.startLine && line <= part.endLine) {
      const deeper = findDeepestPartAtLine(part.children, line);
      if (deeper) {
        return deeper;
      }
      if (part.embeddedMessage) {
        const embeddedPart = findDeepestPartAtLine(part.embeddedMessage.parts, line);
        if (embeddedPart) {
          return embeddedPart;
        }
      }
      return part;
    }
  }
  return null;
}

/**
 * Find the enclosing MIME part's charset for a given 0-based line number.
 */
export function getCharsetAtLine(documentText: string, line: number): string {
  const doc = parseEmailDocument(documentText);
  for (const msg of doc.messages) {
    if (line >= msg.startLine && line <= msg.endLine) {
      const part = findDeepestPartAtLine(msg.parts, line);
      if (part) {
        return extractCharsetFromHeaders(part.headers);
      }
      return extractCharsetFromHeaders(msg.headers);
    }
  }
  return 'utf-8';
}

/**
 * Extract attachment bytes and sanitized filename from the selection or the
 * MIME part / message enclosing `cursorLine`.
 */
export function extractAttachmentFromDocument(
  documentText: string,
  cursorLine: number,
  selectedText?: string
): ExtractedAttachment | null {
  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  const doc = parseEmailDocument(documentText);

  let targetHeaders: EmailHeader[] = [];
  let targetContentType = 'application/octet-stream';
  let targetFilename: string | null = null;
  let bodyStartLine: number | null = null;
  let bodyEndLine = lines.length - 1;

  for (const msg of doc.messages) {
    if (cursorLine >= msg.startLine && cursorLine <= msg.endLine) {
      const part = findDeepestPartAtLine(msg.parts, cursorLine);
      if (part && !part.contentType.startsWith('multipart/')) {
        targetHeaders = part.headers;
        targetContentType = part.contentType;
        targetFilename = part.filename;
        bodyStartLine = part.bodyStartLine;
        bodyEndLine = part.endLine;
      } else if (!msg.contentType.startsWith('multipart/')) {
        targetHeaders = msg.headers;
        targetContentType = msg.contentType;
        targetFilename = msg.filename;
        bodyStartLine = msg.bodyStartLine;
        bodyEndLine = msg.endLine;
      }
      break;
    }
  }

  const fallbackExt = MIME_EXTENSIONS[targetContentType] ?? '.bin';
  let filename = targetFilename ? sanitizeFilename(targetFilename) : `attachment${fallbackExt}`;
  if (!path.extname(filename) && fallbackExt !== '.bin') {
    filename = `${filename}${fallbackExt}`;
  }

  // 1. Direct selection takes precedence
  if (selectedText && selectedText.trim()) {
    const b64 = decodeBase64ToBytes(selectedText);
    return {
      bytes: b64 ?? Buffer.from(selectedText, 'utf8'),
      filename,
      contentType: targetContentType,
    };
  }

  // 2. Enclosing MIME part or single-part body
  if (bodyStartLine === null || bodyStartLine > bodyEndLine) {
    return null;
  }

  const bodyText = lines.slice(bodyStartLine, bodyEndLine + 1).join('\n');
  if (!bodyText.trim()) {
    return null;
  }

  const cte =
    targetHeaders
      .find((h) => h.normalizedName === 'content-transfer-encoding')
      ?.value.trim()
      .toLowerCase() ?? '';

  if (cte === 'base64') {
    const bytes = decodeBase64ToBytes(bodyText);
    return bytes ? { bytes, filename, contentType: targetContentType } : null;
  }
  if (cte === 'quoted-printable') {
    return {
      bytes: decodeQuotedPrintableToBytes(bodyText),
      filename,
      contentType: targetContentType,
    };
  }

  // Fallback: if the body looks like pure Base64 even without explicit CTE
  const maybeB64 = decodeBase64ToBytes(bodyText);
  if (maybeB64 && targetContentType.startsWith('image/')) {
    return { bytes: maybeB64, filename, contentType: targetContentType };
  }

  return {
    bytes: Buffer.from(bodyText, 'utf8'),
    filename,
    contentType: targetContentType,
  };
}
