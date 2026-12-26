import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
  computeEmailFoldingRanges,
  extractMessageIds,
  isLineInHeaderBlock,
  parseEmailDocument,
} from 'email-language-server';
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

test('parseEmailDocument parses single-part implicit bodies and embedded message/rfc822', () => {
  const plainRaw = fs.readFileSync(
    path.join(fixturesRoot, 'basic', 'non_multipart_plain.eml'),
    'utf8'
  );
  const plainDoc = parseEmailDocument(plainRaw);
  assert.equal(plainDoc.messages.length, 1);
  assert.equal(plainDoc.messages[0].contentType, 'text/plain');
  assert.ok(plainDoc.messages[0].bodyStartLine !== null);

  const htmlRaw = fs.readFileSync(
    path.join(fixturesRoot, 'basic', 'non_multipart_html.eml'),
    'utf8'
  );
  const htmlDoc = parseEmailDocument(htmlRaw);
  assert.equal(htmlDoc.messages[0].contentType, 'text/html');
  assert.ok(htmlDoc.messages[0].bodyStartLine !== null);

  const embeddedSample = [
    'From: outer@example.com',
    'Message-ID: <outer-1@example.com>',
    'Content-Type: multipart/mixed; boundary="outer"',
    '',
    '--outer',
    'Content-Type: message/rfc822',
    '',
    'From: inner@example.com',
    'Subject: Attached original',
    'Message-ID: <inner-2@example.com>',
    '',
    'Inner message body',
    '--outer--',
  ].join('\n');

  const embeddedDoc = parseEmailDocument(embeddedSample);
  const rfc822Part = embeddedDoc.messages[0].parts[0];
  assert.equal(rfc822Part.contentType, 'message/rfc822');
  assert.ok(rfc822Part.embeddedMessage, 'expected recursive embeddedMessage');
  assert.equal(rfc822Part.embeddedMessage.messageId, 'inner-2@example.com');
  assert.equal(rfc822Part.embeddedMessage.contentType, 'text/plain');
  assert.equal(isLineInHeaderBlock(embeddedDoc, 7), true);
  assert.equal(isLineInHeaderBlock(embeddedDoc, 11), false);
});

test('EmailDocumentSymbolProvider emits Header Section, separate Message-ID, single-part body, and embedded message/rfc822 children', () => {
  class Range {
    constructor(sl, sc, el, ec) {
      this.start = { line: sl, character: sc };
      this.end = { line: el, character: ec };
    }
  }
  class DocumentSymbol {
    constructor(name, detail, kind, range, selectionRange) {
      this.name = name;
      this.detail = detail;
      this.kind = kind;
      this.range = range;
      this.selectionRange = selectionRange;
      this.children = [];
    }
  }
  const vscodeStub = {
    Range,
    DocumentSymbol,
    SymbolKind: { Namespace: 2, Key: 19, Module: 1, File: 16, Class: 4 },
  };

  const result = esbuild.buildSync({
    entryPoints: [path.join(repoRoot, 'src/providers/symbolProvider.ts')],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    external: ['vscode'],
  });
  const mod = { exports: {} };
  const fn = vm.runInThisContext(`(function(exports, require, module) { ${result.outputFiles[0].text}\n })`);
  fn(mod.exports, (id) => (id === 'vscode' ? vscodeStub : {}), mod);

  const provider = new mod.exports.EmailDocumentSymbolProvider();
  const makeDoc = (text) => {
    const lines = text.split('\n');
    return {
      lineCount: lines.length,
      getText: () => text,
      lineAt: (i) => ({ text: lines[i] }),
    };
  };

  // Single-part plain email
  const plainText = [
    'From: alice@example.com',
    'Subject: Hello',
    'Message-ID: <single-1@example.com>',
    '',
    'Plain body line',
  ].join('\n');
  const plainSymbols = provider.provideDocumentSymbols(makeDoc(plainText), {});
  assert.deepEqual(
    plainSymbols.map((s) => s.name),
    ['Header Section', 'Message-ID: <single-1@example.com>', 'Part: text/plain']
  );
  assert.equal(plainSymbols[0].children.length, 0);

  // Embedded message/rfc822
  const rfc822Text = [
    'From: outer@example.com',
    'Message-ID: <outer-1@example.com>',
    'Content-Type: multipart/mixed; boundary="b"',
    '',
    '--b',
    'Content-Type: message/rfc822',
    '',
    'From: inner@example.com',
    'Message-ID: <inner-2@example.com>',
    '',
    'Inner body',
    '--b--',
  ].join('\n');
  const rfcSymbols = provider.provideDocumentSymbols(makeDoc(rfc822Text), {});
  assert.deepEqual(
    rfcSymbols.map((s) => s.name),
    ['Header Section', 'Message-ID: <outer-1@example.com>', 'Part: message/rfc822']
  );
  assert.deepEqual(
    rfcSymbols[2].children.map((s) => s.name),
    ['Header Section', 'Message-ID: <inner-2@example.com>', 'Part: text/plain']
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
  assert.equal(
    toggleHeaderCommentSelection('   '),
    '   ( )'
  );
  assert.equal(
    toggleHeaderCommentSelection(''),
    '( )'
  );
});

test('EmailWorkspaceSymbolProvider matches Message-ID only and does not expose Subject', async () => {
  const result = esbuild.buildSync({
    entryPoints: [path.join(repoRoot, 'src', 'providers', 'symbolProvider.ts')],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    external: ['vscode'],
  });

  const sampleEml = [
    'From: Alice <alice@example.com>',
    'Subject: Confidential Board Compensation',
    'Message-ID: <secret-id-42@example.com>',
    '',
    'Body text.',
  ].join('\n');

  const fakeUri = { scheme: 'file', path: '/workspace/secret.eml', toString: () => 'file:///workspace/secret.eml' };
  const vscodeMock = {
    SymbolKind: { Key: 19, File: 0, Module: 1, Namespace: 2, Class: 4 },
    Position: class {
      constructor(line, character) {
        this.line = line;
        this.character = character;
      }
    },
    Location: class {
      constructor(uri, position) {
        this.uri = uri;
        this.position = position;
      }
    },
    SymbolInformation: class {
      constructor(name, kind, containerName, location) {
        this.name = name;
        this.kind = kind;
        this.containerName = containerName;
        this.location = location;
      }
    },
    workspace: {
      findFiles: async () => [fakeUri],
      fs: {
        readFile: async () => Buffer.from(sampleEml, 'utf8'),
      },
    },
  };

  const mod = { exports: {} };
  const fn = vm.runInThisContext(`(function(exports, require, module) { ${result.outputFiles[0].text}\n })`, {
    filename: 'symbolProvider.ts',
  });
  fn(mod.exports, (id) => (id === 'vscode' ? vscodeMock : undefined), mod);

  const provider = new mod.exports.EmailWorkspaceSymbolProvider();
  const token = { isCancellationRequested: false };

  const bySubject = await provider.provideWorkspaceSymbols('Confidential', token);
  assert.equal(bySubject.length, 0, 'Subject text must not match Workspace Symbols');

  const byMsgId = await provider.provideWorkspaceSymbols('secret-id-42', token);
  assert.equal(byMsgId.length, 1);
  assert.equal(byMsgId[0].name, '<secret-id-42@example.com>');
  assert.equal(byMsgId[0].containerName, 'Message-ID');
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
