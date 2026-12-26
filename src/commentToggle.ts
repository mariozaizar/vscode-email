/**
 * Pure RFC 5322 header comment `( ... )` toggling helpers.
 */

const HEADER_LINE_RE = /^([A-Za-z0-9-]+:[ \t]*)(.*)$/;
const INDENTED_LINE_RE = /^([ \t]+)(.*)$/;

function unwrapOrWrapParens(text: string): string {
  const trimmed = text.trim();
  if (trimmed === '') {
    return '( )';
  }
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    return inner.startsWith(' ') && inner.endsWith(' ') && inner.length >= 2
      ? inner.slice(1, -1)
      : inner.trim();
  }
  return `( ${trimmed} )`;
}

/**
 * Toggle RFC 5322 `( ... )` comment on a single header line or folded
 * continuation line, preserving the header key or leading indentation.
 */
export function toggleHeaderCommentOnLine(lineText: string): string {
  const headerMatch = HEADER_LINE_RE.exec(lineText);
  if (headerMatch) {
    const prefix = headerMatch[1];
    const value = headerMatch[2];
    const sep = prefix.endsWith(':') ? ' ' : '';
    return `${prefix}${sep}${unwrapOrWrapParens(value)}`;
  }

  const indentMatch = INDENTED_LINE_RE.exec(lineText);
  if (indentMatch) {
    const indent = indentMatch[1];
    const rest = indentMatch[2];
    return `${indent}${unwrapOrWrapParens(rest)}`;
  }

  return unwrapOrWrapParens(lineText);
}

/**
 * Toggle RFC 5322 `( ... )` comment around an explicit selection inside a
 * header block, preserving surrounding whitespace.
 */
export function toggleHeaderCommentSelection(selectedText: string): string {
  const leading = /^\s*/.exec(selectedText)?.[0] ?? '';
  const rest = selectedText.slice(leading.length);
  const trailing = /\s*$/.exec(rest)?.[0] ?? '';
  const core = rest.slice(0, rest.length - trailing.length);
  return `${leading}${unwrapOrWrapParens(core)}${trailing}`;
}
