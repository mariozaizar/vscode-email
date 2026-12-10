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
  const code = result.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = vm.runInThisContext(`(function(exports, require, module) { ${code}\n })`, {
    filename: relPath,
  });
  fn(mod.exports, () => {
    throw new Error('unexpected require in pure module');
  }, mod);
  return mod.exports;
}

const {
  parseEmailDocument,
  extractMessageIds,
  computeEmailFoldingRanges,
  isLineInHeaderBlock,
} = loadTsModule('src/emailParser.ts');

const {
  toggleHeaderCommentOnLine,
  toggleHeaderCommentSelection,
} = loadTsModule('src/commentToggle.ts');

test('parseEmailDocument parses nested multipart messages and attachments', () => {
  const raw = fs.readFileSync(path.join(fixturesRoot, 'multipart', 'nested_multipart.eml'), 'utf8');
  const doc = parseEmailDocument(raw);

  assert.equal(doc.isMbox, false);
  assert.equal(doc.messages.length, 1);

  const msg = doc.messages[0];
  assert.ok(msg.headers.length >= 4, 'expected root headers');
  assert.ok(msg.parts.length >= 2, 'expected top-level MIME parts');

  const nestedRelated = msg.parts.find((p) => p.contentType === 'multipart/related');
  assert.ok(nestedRelated, 'expected nested multipart/related container');
  const nestedAlt = nestedRelated.children.find((c) => c.contentType === 'multipart/alternative');
  assert.ok(nestedAlt, 'expected deeply nested multipart/alternative container');
  assert.ok(
    nestedAlt.children.some((c) => c.contentType === 'text/html'),
    'expected nested text/html part'
  );
  assert.ok(
    msg.parts.some((p) => p.filename === 'summary.txt' && p.isAttachment),
    'expected summary.txt attachment'
  );
});

test('parseEmailDocument identifies Base64 payloads and attachments', () => {
  const raw = fs.readFileSync(
    path.join(fixturesRoot, 'attachments', 'base64_attachment.eml'),
    'utf8'
  );
  const doc = parseEmailDocument(raw);
  const msg = doc.messages[0];

  const attachment = msg.parts.find((p) => p.isAttachment);
  assert.ok(attachment, 'expected attachment part');
  assert.ok(attachment.filename, 'expected attachment filename');
  assert.ok(attachment.base64Blocks.length >= 1, 'expected Base64 payload block in attachment');

  const folds = computeEmailFoldingRanges(doc);
  assert.ok(
    folds.some(
      (f) =>
        f.start === attachment.base64Blocks[0].startLine &&
        f.end === attachment.base64Blocks[0].endLine
    ),
    'expected Base64 payload folding range'
  );
});

test('parseEmailDocument and extractMessageIds handle multi-message MBOX files', () => {
  const raw = fs.readFileSync(path.join(fixturesRoot, 'formats', 'unix_mailbox.mbox'), 'utf8');
  const doc = parseEmailDocument(raw);

  assert.equal(doc.isMbox, true);
  assert.ok(doc.messages.length >= 2, `expected >= 2 MBOX messages, got ${doc.messages.length}`);

  const folds = computeEmailFoldingRanges(doc);
  for (const msg of doc.messages) {
    assert.ok(
      folds.some((f) => f.start === msg.startLine && f.end === msg.endLine),
      `expected message-level folding range for MBOX message ${msg.index + 1}`
    );
  }

  const ids = extractMessageIds(raw);
  assert.ok(ids.length >= 2, `expected >= 2 Message-IDs in unix_mailbox.mbox, got ${ids.length}`);
  assert.ok(ids.every((entry) => entry.messageId.includes('@')));
});

test('extractMessageIds handles folded Message-ID and Subject headers', () => {
  const sample = [
    'From: alice@example.com',
    'Subject: Quarterly',
    '  Status Update',
    'Message-ID:',
    '  <folded-id-42@mail.example.com>',
    '',
    'Body text with fake Message-ID: <ignored@example.com>',
  ].join('\n');

  const ids = extractMessageIds(sample);
  assert.equal(ids.length, 1);
  assert.equal(ids[0].messageId, 'folded-id-42@mail.example.com');
  assert.equal(ids[0].line, 3);
  assert.equal(ids[0].subject, 'Quarterly Status Update');
});

test('isLineInHeaderBlock distinguishes root headers, MIME part headers, and body lines', () => {
  const sample = [
    'From: alice@example.com',
    'Content-Type: multipart/mixed; boundary="b1"',
    '',
    '--b1',
    'Content-Type: text/plain',
    '',
    'Hello body',
    '--b1--',
  ].join('\n');

  const doc = parseEmailDocument(sample);

  assert.equal(isLineInHeaderBlock(doc, 0), true);
  assert.equal(isLineInHeaderBlock(doc, 1), true);
  assert.equal(isLineInHeaderBlock(doc, 2), false);
  assert.equal(isLineInHeaderBlock(doc, 3), false);
  assert.equal(isLineInHeaderBlock(doc, 4), true);
  assert.equal(isLineInHeaderBlock(doc, 5), false);
  assert.equal(isLineInHeaderBlock(doc, 6), false);
});

test('toggleHeaderCommentOnLine and toggleHeaderCommentSelection wrap and unwrap RFC 5322 comments', () => {
  assert.equal(
    toggleHeaderCommentOnLine('X-Note: internal review'),
    'X-Note: ( internal review )'
  );
  assert.equal(
    toggleHeaderCommentOnLine('X-Note: ( internal review )'),
    'X-Note: internal review'
  );
  assert.equal(
    toggleHeaderCommentOnLine('X-Note: (tight)'),
    'X-Note: tight'
  );
  assert.equal(
    toggleHeaderCommentOnLine('  folded continuation'),
    '  ( folded continuation )'
  );
  assert.equal(
    toggleHeaderCommentOnLine('  ( folded continuation )'),
    '  folded continuation'
  );
  assert.equal(
    toggleHeaderCommentSelection('  draft note  '),
    '  ( draft note )  '
  );
  assert.equal(
    toggleHeaderCommentSelection('  ( draft note )  '),
    '  draft note  '
  );
});

test('parseEmailDocument and computeEmailFoldingRanges process all 32 corpus fixtures cleanly', () => {
  const files = [];
  for (const category of fs.readdirSync(fixturesRoot).sort()) {
    const catPath = path.join(fixturesRoot, category);
    if (!fs.statSync(catPath).isDirectory()) {
      continue;
    }
    for (const file of fs.readdirSync(catPath).sort()) {
      files.push(path.join(catPath, file));
    }
  }

  assert.ok(files.length >= 30, `expected >= 30 fixtures, found ${files.length}`);

  const start = performance.now();
  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const doc = parseEmailDocument(raw);
    assert.ok(doc.messages.length >= 1, `expected >= 1 message in ${filePath}`);
    const folds = computeEmailFoldingRanges(doc);
    for (const fold of folds) {
      assert.ok(fold.end > fold.start, `invalid fold range in ${filePath}: ${JSON.stringify(fold)}`);
    }
  }
  const elapsedMs = performance.now() - start;
  assert.ok(elapsedMs < 200, `parsing all ${files.length} fixtures took ${elapsedMs.toFixed(1)}ms`);
});
