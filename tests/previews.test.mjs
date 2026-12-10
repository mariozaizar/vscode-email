import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const fixturesRoot = path.join(repoRoot, 'tests', 'fixtures', 'emails');

function loadTsModule(relPath) {
  const result = esbuild.buildSync({
    entryPoints: [path.join(repoRoot, relPath)],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
  });
  const mod = { exports: {} };
  const fn = vm.runInThisContext(
    `(function(exports, require, module) { ${result.outputFiles[0].text}\n })`,
    { filename: relPath }
  );
  fn(
    mod.exports,
    (id) => {
      if (id === 'node:path' || id === 'path') {
        return path;
      }
      throw new Error(`unexpected require "${id}" in ${relPath}`);
    },
    mod
  );
  return mod.exports;
}

const {
  sanitizeEmailHtml,
  extractEmailPreviewData,
  buildEmailPreviewWebviewHtml,
} = loadTsModule('src/previewHtml.ts');

const {
  formatRelativeTime,
  buildTimestampHover,
  buildBase64Hover,
} = loadTsModule('src/hoverHelpers.ts');

test('buildEmailPreviewWebviewHtml renders nested multipart HTML, resolves cid: images, and enforces strict CSP', () => {
  const raw = fs.readFileSync(
    path.join(fixturesRoot, 'multipart', 'nested_multipart.eml'),
    'utf8'
  );
  const data = extractEmailPreviewData(raw);
  assert.equal(data.isHtml, true);
  assert.match(data.bodyHtml, /data:image\/png;base64,iVBORw0KGgo/);
  assert.ok(data.attachments.some((a) => a.filename === 'summary.txt'));

  const html = buildEmailPreviewWebviewHtml(raw, { title: 'nested_multipart.eml' });
  assert.match(
    html,
    /Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline';"/
  );
  assert.match(html, /email\.preview\.allowRemoteImages/);
  assert.match(html, /<h1 class="subject">Preview: nested_multipart\.eml<\/h1>/);
  assert.match(html, /<tr><th>Subject<\/th><td>Release Checklist/);
  assert.match(html, /<tr><th>Message-ID<\/th><td>&lt;nested-multipart-fixture-001@example\.com&gt;<\/td><\/tr>/);
  assert.match(html, /summary\.txt/);

  // When allowRemoteImages is enabled, CSP permits http:/https: images while still blocking scripts
  const remoteHtml = buildEmailPreviewWebviewHtml(raw, { allowRemoteImages: true });
  assert.match(
    remoteHtml,
    /Content-Security-Policy" content="default-src 'none'; img-src data: https: http:; style-src 'unsafe-inline';"/
  );
  assert.match(remoteHtml, /External images are enabled/);
});

test('buildEmailPreviewWebviewHtml decodes Quoted-Printable HTML and falls back cleanly for plain-text', () => {
  const qpRaw = fs.readFileSync(
    path.join(fixturesRoot, 'encodings', 'quoted_printable_html.eml'),
    'utf8'
  );
  const qpData = extractEmailPreviewData(qpRaw);
  assert.equal(qpData.isHtml, true);
  assert.ok(!qpData.bodyHtml.includes('=3D'));

  const plainRaw = fs.readFileSync(
    path.join(fixturesRoot, 'basic', 'non_multipart_plain.eml'),
    'utf8'
  );
  const plainData = extractEmailPreviewData(plainRaw);
  assert.equal(plainData.isHtml, false);
  assert.match(plainData.bodyHtml, /<pre class="email-plain-body">/);
});

test('sanitizeEmailHtml strips scripts, iframes, inline event handlers, and javascript: URIs', () => {
  const hostile = [
    '<p onclick="alert(1)">Hello</p>',
    '<script>fetch("https://evil.test")</script >',
    '<iframe src="https://evil.test">fallback</iframe>',
    '<meta http-equiv="refresh" content="0;url=https://evil.test">',
    '<a href="javascript:alert(2)">click</a>',
    '<a href="https://phishing.example.com">visit</a>',
    '<a href="data:text/html,<script>alert(3)</script>">data-link</a>',
    '<img src="data:image/png;base64,iVBORw0KGgo=" alt="ok">',
  ].join('\n');

  const safe = sanitizeEmailHtml(hostile);
  assert.ok(!safe.includes('<script'));
  assert.ok(!safe.includes('fetch('));
  assert.ok(!safe.includes('<iframe'));
  assert.ok(!safe.includes('fallback'));
  assert.ok(!safe.includes('http-equiv'));
  assert.ok(!safe.includes('onclick='));
  assert.ok(!safe.includes('javascript:'));
  assert.ok(!safe.includes('href='));
  assert.ok(!safe.includes('data:text/html'));
  assert.match(safe, /data:image\/png;base64,iVBORw0KGgo=/);
  assert.match(safe, /Hello/);
});

test('buildTimestampHover formats Local time and relative time for Date:, Received:, and MBOX timestamps', () => {
  const baseMs = Date.parse('2026-12-10T12:00:00Z');
  assert.equal(formatRelativeTime(baseMs - 10_000, baseMs), 'just now');
  assert.equal(formatRelativeTime(baseMs - 2 * 3600_000, baseMs), '2 hours ago');
  assert.equal(formatRelativeTime(baseMs + 5 * 60_000, baseMs), 'in 5 minutes');

  const dateLine = 'Date: Thu, 10 Dec 2026 10:00:00 +0000';
  const hover = buildTimestampHover(dateLine, 12, baseMs);
  assert.ok(hover, 'expected timestamp hover');
  assert.equal(hover.relative, '2 hours ago');
  assert.match(hover.markdown, /\*\*Local Time:\*\*/);
  assert.match(hover.markdown, /2 hours ago/);

  // Cursor outside timestamp returns null
  assert.equal(buildTimestampHover(dateLine, 1, baseMs), null);

  // MBOX asctime timestamp
  const mboxLine = 'From alice@example.com Thu Dec 10 10:00:00 2026';
  const mboxHover = buildTimestampHover(mboxLine, 30, baseMs);
  assert.ok(mboxHover, 'expected MBOX timestamp hover');
});

test('buildBase64Hover previews first 100 lines of text and inline PNG/JPEG/GIF images', () => {
  // 1. Text Base64 with > 100 lines truncates at 100 lines and escapes triple backticks
  const longText = Array.from({ length: 120 }, (_, i) => `Line ${i + 1} \`\`\`safe`).join('\n');
  const b64Long = Buffer.from(longText, 'utf8').toString('base64');
  const docText = `Content-Type: text/plain; charset="utf-8"\nContent-Transfer-Encoding: base64\n\n${b64Long}`;
  const textHover = buildBase64Hover(docText, 3);
  assert.ok(textHover);
  assert.equal(textHover.kind, 'text');
  assert.match(textHover.markdown, /Line 1 /);
  assert.match(textHover.markdown, /Line 100 /);
  assert.ok(!textHover.markdown.includes('Line 101 '));
  assert.match(textHover.markdown, /20 more lines truncated/);

  // 2. Inline PNG preview from nested_multipart.eml
  const nestedRaw = fs.readFileSync(
    path.join(fixturesRoot, 'multipart', 'nested_multipart.eml'),
    'utf8'
  );
  const pngLine = nestedRaw.split(/\r?\n/).findIndex((l) => l.includes('iVBORw0KGgo'));
  const imgHover = buildBase64Hover(nestedRaw, pngLine);
  assert.ok(imgHover);
  assert.equal(imgHover.kind, 'image');
  assert.match(imgHover.markdown, /!\[Base64 image preview\]\(data:image\/png;base64,/);

  // 3. Inline GIF preview
  const gifB64 = Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff', 'binary').toString('base64');
  const gifHover = buildBase64Hover(`Content-Type: image/gif\n\n${gifB64}`, 2);
  assert.ok(gifHover);
  assert.equal(gifHover.kind, 'image');
  assert.match(gifHover.markdown, /data:image\/gif;base64,/);

  // 4. Non-image binary payload triggers binary notice
  const binB64 = Buffer.from([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f]).toString('base64');
  const binHover = buildBase64Hover(`Content-Type: application/octet-stream\n\n${binB64}`, 2);
  assert.ok(binHover);
  assert.equal(binHover.kind, 'binary');
  assert.match(binHover.markdown, /Binary Base64 Payload/);
});
