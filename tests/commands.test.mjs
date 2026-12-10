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
  const fn = vm.runInThisContext(`(function(exports, require, module) { ${result.outputFiles[0].text}\n })`, {
    filename: relPath,
  });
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
  decodeBase64Text,
  encodeBase64Text,
  decodeQuotedPrintableText,
  encodeQuotedPrintableText,
  decodeEncodedWords,
  extractAttachmentFromDocument,
  getCharsetAtLine,
} = loadTsModule('src/emailTransforms.ts');

const { parseReceivedHops, generateDeliveryReportMarkdown } = loadTsModule('src/deliveryReport.ts');
const { anonymizeEmailDocument } = loadTsModule('src/anonymizer.ts');

test('Base64 encode/decode round-trip and binary safeguard', () => {
  const original = 'Hello from vscode-email!\nLine 2 with UTF-8: café 🚀';
  const encoded = encodeBase64Text(original, 76);
  const decoded = decodeBase64Text(encoded);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.text, original);

  // 1x1 PNG binary payload must be rejected by binary safeguard
  const pngB64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const binResult = decodeBase64Text(pngB64);
  assert.equal(binResult.ok, false);
  assert.equal(binResult.reason, 'binary');
});

test('Quoted-Printable encode/decode with soft line breaks and charsets', () => {
  const original = 'Caf\u00e9 = 100% ready for testing with a long line that should soft-wrap cleanly at seventy-six characters.';
  const encoded = encodeQuotedPrintableText(original, 76);
  assert.match(encoded, /=\n/);
  const decoded = decodeQuotedPrintableText(encoded, 'utf-8');
  assert.equal(decoded.ok, true);
  assert.equal(decoded.text, original);

  // Windows-1251 Cyrillic fixture bytes ("Привет")
  const win1251 = decodeQuotedPrintableText('=CF=F0=E8=E2=E5=F2', 'windows-1251');
  assert.equal(win1251.ok, true);
  assert.equal(win1251.text, 'Привет');

  // Charset detection from real windows_1251.eml fixture
  const winFixture = fs.readFileSync(
    path.join(fixturesRoot, 'encodings', 'windows_1251.eml'),
    'utf8'
  );
  const lines = winFixture.split(/\r?\n/);
  const charset = getCharsetAtLine(winFixture, lines.length - 1);
  assert.match(charset.toLowerCase(), /1251|utf-8/);
});

test('RFC 2047 Encoded-Words decoding across Base64, Q-encoding, and adjacent words', () => {
  assert.equal(
    decodeEncodedWords('=?UTF-8?B?SGVsbG8=?= =?UTF-8?B?V29ybGQ=?='),
    'HelloWorld'
  );
  assert.equal(
    decodeEncodedWords('Subject: =?ISO-8859-1?Q?Caf=E9_au_lait?='),
    'Subject: Café au lait'
  );
  assert.equal(
    decodeEncodedWords('=?UTF-8*en?Q?Hello_World?='),
    'Hello World'
  );
  // Real CJK fixture
  const cjkRaw = fs.readFileSync(
    path.join(fixturesRoot, 'encodings', 'encoded_words_cjk.eml'),
    'utf8'
  );
  const subjectLine = cjkRaw.split(/\r?\n/).find((l) => /^Subject:/i.test(l));
  assert.ok(subjectLine);
  const decodedSubject = decodeEncodedWords(subjectLine);
  assert.notEqual(decodedSubject, subjectLine);
  assert.ok(!decodedSubject.includes('=?'));
});

test('extractAttachmentFromDocument extracts binary PNG and text attachments with sanitized filenames', () => {
  const raw = fs.readFileSync(
    path.join(fixturesRoot, 'attachments', 'base64_attachment.eml'),
    'utf8'
  );
  const lines = raw.split(/\r?\n/);
  const attachLine = lines.findIndex((l) => /Content-Disposition:\s*attachment/i.test(l));
  assert.ok(attachLine >= 0);

  const extracted = extractAttachmentFromDocument(raw, attachLine);
  assert.ok(extracted, 'expected extracted attachment');
  assert.ok(extracted.bytes.byteLength > 0);
  assert.ok(!extracted.filename.includes('/'));
  assert.ok(!extracted.filename.includes('..'));

  // Nested PNG inside nested_multipart.eml
  const nestedRaw = fs.readFileSync(
    path.join(fixturesRoot, 'multipart', 'nested_multipart.eml'),
    'utf8'
  );
  const nestedLines = nestedRaw.split(/\r?\n/);
  const pngLine = nestedLines.findIndex((l) => l.includes('iVBORw0KGgo'));
  const pngExtracted = extractAttachmentFromDocument(nestedRaw, pngLine);
  assert.ok(pngExtracted);
  assert.equal(pngExtracted.filename, 'logo.png');
  assert.deepEqual([...pngExtracted.bytes.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
});

test('generateDeliveryReportMarkdown builds eml header block, relay table, pie chart, horizontal flowchart LR, and escapes untrusted input', () => {
  const raw = fs.readFileSync(
    path.join(fixturesRoot, 'headers', 'received_headers.eml'),
    'utf8'
  );
  const hops = parseReceivedHops(raw);
  assert.ok(hops.length >= 2, `expected >= 2 Received hops, got ${hops.length}`);

  const report = generateDeliveryReportMarkdown(raw);
  assert.match(report, /# Email Delivery Report/);
  assert.match(report, /```eml\n/);
  assert.match(report, /\| Relay \| Host \| Timestamp \| Delay \|/);
  assert.match(report, /```mermaid\nflowchart LR/);
  assert.match(report, /classDef origin/);
  assert.match(report, /classDef dest/);

  // Returns empty string when no Received headers exist
  assert.equal(generateDeliveryReportMarkdown('From: a@example.com\n\nBody'), '');

  // Security & delay pie chart: verify untrusted HTML / code-fence injection in Subject is escaped
  const hostile = [
    'From: "Evil\\|Sender" <evil@example.com>',
    'To: <victim@example.org>',
    'Date: Tue, 15 Nov 2024 09:59:55 +0000',
    'Subject: ```<script>alert(1)</script>',
    'Received: from evil["x"] by mx.example.org with ESMTPS; Tue, 15 Nov 2024 10:00:10 +0000',
    'Received: from origin.example.com by evil["x"] with ESMTP; Tue, 15 Nov 2024 10:00:00 +0000',
    '',
    'Body',
  ].join('\n');
  const safeReport = generateDeliveryReportMarkdown(hostile);
  assert.ok(!safeReport.includes('````'), 'code fence breakout must be escaped');
  assert.ok(safeReport.includes('Evil\\\\\\|Sender'), 'backslash + pipe must be escaped in Markdown table cells');
  assert.match(safeReport, /```mermaid\npie\n/, 'expected Mermaid delay pie chart');
  assert.match(safeReport, /\| Sender \|/, 'expected Sender origin row');
  assert.match(safeReport, /\| Recipient \|/, 'expected Recipient row with total transit time');
});

test('anonymizeEmailDocument consistently anonymizes emails, system roles, and body name mentions while preserving IDs and Base64', () => {
  const sample = [
    'From: "Alice Johnson" <alice.johnson@acme.corp>',
    'To: Bob Smith <bob@partner.io>, noreply@alerts.acme.corp',
    'Message-ID: <keep-id-123@acme.corp>',
    'Content-Type: multipart/mixed; boundary="b1"',
    '',
    '--b1',
    'Content-Type: text/plain; charset="utf-8"',
    '',
    'Hi Bob Smith, please reply to Alice Johnson (alice.johnson@acme.corp).',
    '--b1',
    'Content-Type: text/plain; name="data.txt"',
    'Content-Transfer-Encoding: base64',
    '',
    'YWxpY2Uuam9obnNvbkBhY21lLmNvcnA=',
    '--b1--',
  ].join('\n');

  const { text, stats } = anonymizeEmailDocument(sample, { rng: () => 0 });

  assert.ok(!text.includes('alice.johnson@acme.corp'));
  assert.ok(!text.includes('bob@partner.io'));
  assert.ok(!text.includes('Alice Johnson'));
  assert.ok(!text.includes('Bob Smith'));

  // Preserves Message-ID, MIME boundaries, Base64 block, and system role
  assert.ok(text.includes('<keep-id-123@acme.corp>'));
  assert.ok(text.includes('YWxpY2Uuam9obnNvbkBhY21lLmNvcnA='));
  assert.ok(text.includes('noreply@example.com'));

  // Pass 2 replaced standalone mentions in the body consistently with From/To
  assert.equal(stats.addresses, 3);
  assert.equal(stats.names, 2);
});
