import {
  decodeBase64ToBytes,
  decodeBytesWithCharset,
  getCharsetAtLine,
  isLikelyBinary,
} from './emailTransforms.js';

export interface TimestampHoverResult {
  matchedText: string;
  startCol: number;
  endCol: number;
  localFormatted: string;
  relative: string;
  markdown: string;
}

export interface Base64HoverResult {
  kind: 'image' | 'text' | 'binary';
  startLine: number;
  endLine: number;
  markdown: string;
}

const RFC5322_DATE_RE =
  /\b(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),[ \t]+)?(?:0?[1-9]|[12]\d|3[01])[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+(?:19\d{2}|20\d{2})[ \t]+(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,4})?)?(?:[ \t]+[+-](?:0\d{3}|1[0-2]\d{2}))?\b/g;

const ASCTIME_DATE_RE =
  /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+[ \t0-3]?\d[ \t]+\d{2}:\d{2}:\d{2}(?:[ \t]+[A-Z]{2,5})?[ \t]+\d{4}\b/g;

const BASE64_LINE_RE = /^(?:[0-9A-Za-z+/]{4})+(?:[0-9A-Za-z+/]{2}==|[0-9A-Za-z+/]{3}=)?$/;
const MAX_HOVER_TEXT_LINES = 100;
const MAX_HOVER_IMAGE_BYTES = 1024 * 1024; // 1 MB cap for inline hover image

/**
 * Format a human-readable relative time string compared to `nowMs`.
 */
export function formatRelativeTime(targetMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.round((nowMs - targetMs) / 1000);
  const future = diffSec < 0;
  const abs = Math.abs(diffSec);

  let label: string;
  if (abs < 45) {
    return 'just now';
  } else if (abs < 3600) {
    const mins = Math.round(abs / 60);
    label = `${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
  } else if (abs < 86400) {
    const hrs = Math.round(abs / 3600);
    label = `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
  } else if (abs < 86400 * 30) {
    const days = Math.round(abs / 86400);
    label = `${days} ${days === 1 ? 'day' : 'days'}`;
  } else if (abs < 86400 * 365) {
    const months = Math.round(abs / (86400 * 30));
    label = `${months} ${months === 1 ? 'month' : 'months'}`;
  } else {
    const years = Math.round(abs / (86400 * 365));
    label = `${years} ${years === 1 ? 'year' : 'years'}`;
  }

  return future ? `in ${label}` : `${label} ago`;
}

/**
 * Detect a `Date:` / `Received:` / MBOX timestamp under `character` on
 * `lineText` and return a Local timestamp + relative time hover markdown.
 */
export function buildTimestampHover(
  lineText: string,
  character: number,
  nowMs: number = Date.now()
): TimestampHoverResult | null {
  for (const regex of [RFC5322_DATE_RE, ASCTIME_DATE_RE]) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(lineText)) !== null) {
      const startCol = match.index;
      const endCol = startCol + match[0].length;
      if (character < startCol || character > endCol) {
        continue;
      }

      const parsedMs = Date.parse(match[0]);
      if (!Number.isFinite(parsedMs)) {
        continue;
      }

      const date = new Date(parsedMs);
      const localFormatted = new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      }).format(date);
      const relative = formatRelativeTime(parsedMs, nowMs);

      return {
        matchedText: match[0],
        startCol,
        endCol,
        localFormatted,
        relative,
        markdown: `**Local Time:** ${localFormatted} *(${relative})*`,
      };
    }
  }

  return null;
}

function detectHoverImageMime(bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/gif' | null {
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
  return null;
}

/**
 * Detect a contiguous Base64 block at `lineNumber` and build either an inline
 * image preview (PNG, JPEG, GIF) or a decoded text preview (first 100 lines).
 */
export function buildBase64Hover(documentText: string, lineNumber: number): Base64HoverResult | null {
  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  if (lineNumber < 0 || lineNumber >= lines.length) {
    return null;
  }

  const isB64Line = (idx: number): boolean => {
    const trimmed = lines[idx].trim();
    return trimmed.length >= 16 && BASE64_LINE_RE.test(trimmed);
  };

  if (!isB64Line(lineNumber)) {
    return null;
  }

  let startLine = lineNumber;
  while (startLine > 0 && isB64Line(startLine - 1)) {
    startLine -= 1;
  }
  let endLine = lineNumber;
  while (endLine + 1 < lines.length && isB64Line(endLine + 1)) {
    endLine += 1;
  }

  const rawBlock = lines.slice(startLine, endLine + 1).join('\n');
  const bytes = decodeBase64ToBytes(rawBlock);
  if (!bytes || bytes.byteLength === 0) {
    return null;
  }

  const imageMime = detectHoverImageMime(bytes);
  if (imageMime) {
    if (bytes.byteLength > MAX_HOVER_IMAGE_BYTES) {
      return {
        kind: 'binary',
        startLine,
        endLine,
        markdown: `**Base64 Image (${imageMime})** — ${(bytes.byteLength / 1024).toFixed(1)} KB *(too large for inline hover; use **Email > Save Attachment**)*`,
      };
    }
    const cleanB64 = bytes.toString('base64');
    return {
      kind: 'image',
      startLine,
      endLine,
      markdown: `**Base64 Image Preview** (${imageMime}, ${bytes.byteLength} bytes)\n\n![Base64 image preview](data:${imageMime};base64,${cleanB64})`,
    };
  }

  if (isLikelyBinary(bytes)) {
    return {
      kind: 'binary',
      startLine,
      endLine,
      markdown: `**Binary Base64 Payload** (${bytes.byteLength} bytes) — *use **Email > Save Attachment** to save.*`,
    };
  }

  const charset = getCharsetAtLine(documentText, startLine);
  const decoded = decodeBytesWithCharset(bytes, charset);
  const allLines = decoded.replace(/\r\n/g, '\n').split('\n');
  const truncated = allLines.length > MAX_HOVER_TEXT_LINES;
  const shownLines = allLines.slice(0, MAX_HOVER_TEXT_LINES);
  // Prevent code-fence breakouts inside untrusted Base64 text
  const safeBody = shownLines.join('\n').replace(/```/g, '` ` `');
  const suffix = truncated
    ? `\n\n*… (${allLines.length - MAX_HOVER_TEXT_LINES} more lines truncated)*`
    : '';

  return {
    kind: 'text',
    startLine,
    endLine,
    markdown: `**Decoded Base64 Preview** (${bytes.byteLength} bytes)\n\n\`\`\`text\n${safeBody}\n\`\`\`${suffix}`,
  };
}
