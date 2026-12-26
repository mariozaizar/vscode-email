import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import oniguruma from 'vscode-oniguruma';
import vsctm from 'vscode-textmate';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const grammarPath = path.join(repoRoot, 'syntaxes', 'email.tmLanguage.json');
const fixturesRoot = path.join(repoRoot, 'tests', 'fixtures', 'emails');

const wasmPath = require.resolve('vscode-oniguruma/release/onig.wasm');
const wasmBin = fs.readFileSync(wasmPath).buffer;
await oniguruma.loadWASM(wasmBin);

const emailGrammarRaw = fs.readFileSync(grammarPath, 'utf8');

// Lightweight stub grammars for built-in VS Code embedded languages so tests can
// verify that MIME parts hand off cleanly to the right embedded scope.
const STUB_GRAMMARS = {
  'text.html.basic': {
    scopeName: 'text.html.basic',
    patterns: [
      { match: '</?[a-zA-Z0-9-]+[^>]*>', name: 'meta.tag.html' },
    ],
  },
  'text.xml': {
    scopeName: 'text.xml',
    patterns: [
      { match: '</?[a-zA-Z0-9:_-]+[^>]*>', name: 'meta.tag.xml' },
    ],
  },
  'source.json': {
    scopeName: 'source.json',
    patterns: [
      { match: '"[^"]*"(?=\\s*:)', name: 'support.type.property-name.json' },
    ],
  },
  'source.diff': {
    scopeName: 'source.diff',
    patterns: [
      { match: '^@@.*@@', name: 'meta.diff.range.unified' },
      { match: '^\\+.*$', name: 'markup.inserted.diff' },
      { match: '^-.*$', name: 'markup.deleted.diff' },
    ],
  },
};

const registry = new vsctm.Registry({
  onigLib: Promise.resolve({
    createOnigScanner(patterns) {
      return new oniguruma.OnigScanner(patterns);
    },
    createOnigString(str) {
      return new oniguruma.OnigString(str);
    },
  }),
  loadGrammar(scopeName) {
    if (scopeName === 'text.eml') {
      return Promise.resolve(vsctm.parseRawGrammar(emailGrammarRaw, grammarPath));
    }
    const stub = STUB_GRAMMARS[scopeName];
    if (stub) {
      return Promise.resolve(vsctm.parseRawGrammar(JSON.stringify(stub), `${scopeName}.json`));
    }
    return Promise.resolve(null);
  },
});

const grammar = await registry.loadGrammar('text.eml');
assert.ok(grammar, 'failed to load text.eml grammar');

/**
 * Tokenize a multi-line string (LF or CRLF) line-by-line just as VS Code does.
 */
function tokenize(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let ruleStack = vsctm.INITIAL;
  return lines.map((line, index) => {
    const result = grammar.tokenizeLine(line, ruleStack);
    ruleStack = result.ruleStack;
    const tokens = result.tokens.map((tok) => ({
      text: line.slice(tok.startIndex, tok.endIndex),
      startIndex: tok.startIndex,
      endIndex: tok.endIndex,
      scopes: tok.scopes,
    }));
    return { lineNumber: index + 1, line, tokens };
  });
}

/**
 * Find the first token on a tokenized line whose text contains `needle` (or matches regex).
 */
function findToken(tokenizedLine, needle, { exact = false } = {}) {
  return tokenizedLine.tokens.find((tok) => {
    if (needle instanceof RegExp) {
      return needle.test(tok.text);
    }
    return exact ? tok.text === needle : tok.text.includes(needle);
  });
}

function assertTokenScope(tokenizedLine, needle, expectedScope, options = {}) {
  const { exact = false, message } = options;
  const tok = findToken(tokenizedLine, needle, { exact });
  assert.ok(
    tok,
    `${message ?? 'token not found'}: could not find "${needle}" on line ${tokenizedLine.lineNumber}: ${tokenizedLine.line}`
  );
  assert.ok(
    tok.scopes.some((s) => s === expectedScope || s.startsWith(`${expectedScope}.`)),
    `${message ?? 'scope mismatch'} for "${tok.text}" on line ${tokenizedLine.lineNumber}: expected "${expectedScope}", got [${tok.scopes.join(', ')}]`
  );
}

test('RFC 5322 core headers, folded continuations, display names, and Message-ID', () => {
  const sample = [
    'From: Jane Doe <jane@example.com>',
    'To: "Bob Smith" <bob@example.org>,',
    '  Alice <alice@example.net>',
    'Cc: team@example.com',
    'Bcc: archive@example.com',
    'Return-Path: <>',
    'Date: Tue, 15 Nov 2024 10:00:00 +0000 (UTC)',
    'Subject: Quarterly Report',
    '  Continued on next line',
    'Message-ID: <msg-12345@mail.example.com>',
    'In-Reply-To: <prev-001@mail.example.com>',
    'References: <root-000@mail.example.com> <prev-001@mail.example.com>',
    '',
    'Hello world!',
  ].join('\n');

  const lines = tokenize(sample);

  assertTokenScope(lines[0], 'From', 'entity.name.tag.header.eml');
  assertTokenScope(lines[0], ':', 'punctuation.separator.mapping.key-value.eml');
  assertTokenScope(lines[0], 'Jane Doe', 'string.unquoted.display-name.eml');
  assertTokenScope(lines[0], 'jane@example.com', 'markup.underline.link.email.eml');

  assertTokenScope(lines[1], 'To', 'entity.name.tag.header.eml');
  assertTokenScope(lines[1], 'Bob Smith', 'string.quoted.double.eml');
  assertTokenScope(lines[1], 'bob@example.org', 'markup.underline.link.email.eml');
  // Folded continuation line remains inside header value
  assertTokenScope(lines[2], 'Alice', 'meta.mapping.value.header.eml');
  assertTokenScope(lines[2], 'alice@example.net', 'markup.underline.link.email.eml');

  assertTokenScope(lines[3], 'Cc', 'entity.name.tag.header.eml');
  assertTokenScope(lines[4], 'Bcc', 'entity.name.tag.header.eml');
  assertTokenScope(lines[5], '<', 'constant.language.null-sender.eml');

  assertTokenScope(lines[6], 'Date', 'entity.name.tag.header.eml');
  assertTokenScope(lines[6], 'Tue', 'constant.numeric.date-time.eml');
  assertTokenScope(lines[6], 'UTC', 'comment.block.eml');

  assertTokenScope(lines[7], 'Subject', 'entity.name.tag.header.eml');
  assertTokenScope(lines[7], 'Quarterly Report', 'markup.heading.eml');
  assertTokenScope(lines[8], 'Continued on next line', 'markup.heading.eml');

  assertTokenScope(lines[9], 'Message-ID', 'entity.name.tag.header.eml');
  assertTokenScope(lines[9], 'msg-12345@mail.example.com', 'entity.name.label.eml');
  assertTokenScope(lines[9], 'msg-12345@mail.example.com', 'meta.symbol.message-id.eml');

  assertTokenScope(lines[10], 'In-Reply-To', 'entity.name.tag.header.eml');
  assertTokenScope(lines[10], 'prev-001@mail.example.com', 'entity.name.label.eml');

  assertTokenScope(lines[11], 'References', 'entity.name.tag.header.eml');
  assertTokenScope(lines[11], 'root-000@mail.example.com', 'entity.name.label.eml');

  assertTokenScope(lines[13], 'Hello world!', 'meta.region.body.email');
});

test('Authentication, security, and custom X-* headers', () => {
  const sample = [
    'DKIM-Signature: v=1; a=rsa-sha256; d=example.com; s=selector1;',
    'ARC-Seal: i=1; a=rsa-sha256; cv=none; d=example.org;',
    'ARC-Message-Signature: i=1; a=rsa-sha256; d=example.org;',
    'ARC-Authentication-Results: i=1; mx.example.org; spf=pass',
    'Authentication-Results: mx.example.org; dkim=pass header.d=example.com',
    'Received-SPF: pass (example.org: domain of sender@example.com designates 192.0.2.10 as permitted sender)',
    'X-Mailer: CustomMailer 2.0',
    'X-Custom-Trace-Id: abc-123',
    '',
    'Body',
  ].join('\n');

  const lines = tokenize(sample);

  assertTokenScope(lines[0], 'DKIM-Signature', 'support.type.header.eml');
  assertTokenScope(lines[0], 'v', 'variable.other.readwrite.eml');
  assertTokenScope(lines[0], '=', 'keyword.operator.assignment.eml');
  assertTokenScope(lines[0], '1', 'constant.numeric.integer.eml');

  assertTokenScope(lines[1], 'ARC-Seal', 'support.type.header.eml');
  assertTokenScope(lines[2], 'ARC-Message-Signature', 'support.type.header.eml');
  assertTokenScope(lines[3], 'ARC-Authentication-Results', 'support.type.header.eml');
  assertTokenScope(lines[4], 'Authentication-Results', 'support.type.header.eml');
  assertTokenScope(lines[5], 'Received-SPF', 'support.type.header.eml');
  assertTokenScope(lines[5], '192.0.2.10', 'comment.block.eml');

  assertTokenScope(lines[6], 'X-Mailer', 'entity.other.attribute-name.header.eml');
  assertTokenScope(lines[7], 'X-Custom-Trace-Id', 'entity.other.attribute-name.header.eml');
});

test('RFC 5321 Received: delivery trace highlighting', () => {
  const sample = [
    'Received: from mail-out.example.com (mail-out.example.com [192.0.2.42])',
    '  by mx.example.org (Postfix) with ESMTPS id 4X9k2Z1a3b',
    '  (version=TLSv1.3 cipher=TLS_AES_256_GCM_SHA384 bits=256/256)',
    '  for <alice@example.org>; Tue, 15 Nov 2024 10:05:12 +0000',
    'Received: from [IPv6:2001:db8::1] by relay.example.org with UTF8SMTPSA id 192.0.2.99.abc;',
    '  Tue, 15 Nov 2024 10:05:10 +0000',
    '',
    'Body',
  ].join('\n');

  const lines = tokenize(sample);

  assertTokenScope(lines[0], 'Received', 'keyword.other.eml');
  assertTokenScope(lines[0], 'from', 'keyword.other.clause.received.eml');
  assertTokenScope(lines[0], 'mail-out.example.com', 'entity.name.domain.eml');
  assertTokenScope(lines[0], '192.0.2.42', 'constant.numeric.ip-address.v4.eml');

  assertTokenScope(lines[1], 'by', 'keyword.other.clause.received.eml');
  assertTokenScope(lines[1], 'mx.example.org', 'entity.name.domain.eml');
  assertTokenScope(lines[1], 'Postfix', 'comment.block.eml');
  assertTokenScope(lines[1], 'with', 'keyword.other.clause.received.eml');
  assertTokenScope(lines[1], 'ESMTPS', 'constant.language.protocol.eml');
  assertTokenScope(lines[1], 'id', 'keyword.other.clause.received.eml');
  assertTokenScope(lines[1], '4X9k2Z1a3b', 'constant.other.id.eml');

  assertTokenScope(lines[2], 'version', 'variable.other.readwrite.eml');
  assertTokenScope(lines[2], 'TLSv1.3', 'constant.language.tls.eml');
  assertTokenScope(lines[2], 'TLS_AES_256_GCM_SHA384', 'constant.language.tls.eml');
  assertTokenScope(lines[2], '256', 'constant.numeric.integer.eml', { exact: true });

  assertTokenScope(lines[3], 'for', 'keyword.other.clause.received.eml');
  assertTokenScope(lines[3], 'alice@example.org', 'markup.underline.link.email.eml');
  assertTokenScope(lines[3], 'Tue', 'constant.numeric.date-time.eml');

  assertTokenScope(lines[4], 'IPv6', 'constant.language.eml');
  assertTokenScope(lines[4], '2001:db8::1', 'constant.numeric.ip-address.v6.eml');
  assertTokenScope(lines[4], 'UTF8SMTPSA', 'constant.language.protocol.eml');
  assertTokenScope(lines[4], '192.0.2.99.abc', 'constant.other.id.eml');
});

test('RFC 2047 encoded-words across charsets and encodings', () => {
  const sample = [
    'Subject: =?UTF-8?B?SGVsbG8gV29ybGQ=?= =?ISO-8859-1?Q?Caf=E9?= =?UTF-8*en?Q?Hello_World?=',
    'From: =?windows-1251?B?0J/RgNC40LLQtdGC?= <user@example.com>',
    'X-Bad: =?UTF-8?Q?illegal space?=',
    '',
    'Body',
  ].join('\n');

  const lines = tokenize(sample);

  assertTokenScope(lines[0], '=?', 'punctuation.definition.string.begin.eml');
  assertTokenScope(lines[0], 'UTF-8', 'entity.name.enum.eml');
  assertTokenScope(lines[0], 'B', 'constant.language.eml');
  assertTokenScope(lines[0], 'SGVsbG8gV29ybGQ=', 'meta.block.base64.eml');
  assertTokenScope(lines[0], 'ISO-8859-1', 'entity.name.enum.eml');
  assertTokenScope(lines[0], '=E9', 'constant.character.escape.eml');
  assertTokenScope(lines[0], 'UTF-8*en', 'entity.name.enum.eml');

  assertTokenScope(lines[1], 'windows-1251', 'entity.name.enum.eml');
  assertTokenScope(lines[1], '0J/RgNC40LLQtdGC', 'meta.block.base64.eml');

  const illegalSpace = lines[2].tokens.find(
    (tok) => tok.text === ' ' && tok.scopes.includes('meta.encoded-word.eml')
  );
  assert.ok(illegalSpace, 'expected space token inside encoded-word');
  assert.ok(
    illegalSpace.scopes.includes('invalid.illegal.eml'),
    `expected invalid.illegal.eml on space inside encoded-word, got [${illegalSpace.scopes.join(', ')}]`
  );
});

test('MIME multipart boundaries and embedded languages', () => {
  const sample = [
    'From: sender@example.com',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="outer-bound"',
    '',
    '--outer-bound',
    'Content-Type: text/html; charset="utf-8"',
    '',
    '<html><body>Hello</body></html>',
    '--outer-bound',
    'Content-Type: text/x-amp-html; charset="utf-8"',
    '',
    '<html amp4email><body>AMP</body></html>',
    '--outer-bound',
    'Content-Type: application/json; name="data.json"',
    '',
    '{"status": "ok"}',
    '--outer-bound',
    'Content-Type: text/xml',
    '',
    '<root><item>1</item></root>',
    '--outer-bound',
    'Content-Type: text/calendar; method=REQUEST',
    '',
    'BEGIN:VCALENDAR',
    'SUMMARY:Team Sync',
    'END:VCALENDAR',
    '--outer-bound',
    'Content-Type: text/x-diff',
    '',
    '@@ -1,2 +1,2 @@',
    '-old line',
    '+new line',
    '--outer-bound',
    'Content-Type: message/delivery-status',
    '',
    'Reporting-MTA: dns; mx.example.org',
    'Action: failed',
    '--outer-bound',
    'Content-Type: message/rfc822',
    '',
    'From: inner@example.com',
    'Subject: Attached message',
    '',
    'Inner body',
    '--outer-bound--',
    'Epilogue text',
  ].join('\n');

  const lines = tokenize(sample);

  assertTokenScope(lines[2], 'multipart/mixed', 'entity.name.enum.eml');
  assertTokenScope(lines[4], 'outer-bound', 'meta.boundary.eml');
  assertTokenScope(lines[4], 'outer-bound', 'variable.language.eml');

  // HTML
  assertTokenScope(lines[7], '<html>', 'text.html.basic');
  assertTokenScope(lines[7], '<html>', 'meta.tag.html');

  // AMP HTML
  assertTokenScope(lines[11], '<html amp4email>', 'text.html.basic');

  // JSON
  assertTokenScope(lines[15], '"status"', 'source.json');
  assertTokenScope(lines[15], '"status"', 'support.type.property-name.json');

  // XML
  assertTokenScope(lines[19], '<root>', 'text.xml');
  assertTokenScope(lines[19], '<root>', 'meta.tag.xml');

  // iCalendar
  assertTokenScope(lines[23], 'VCALENDAR', 'entity.name.section.ics');
  assertTokenScope(lines[24], 'SUMMARY', 'keyword.other.property.ics');
  assertTokenScope(lines[25], 'END:', 'keyword.control.component.end.ics');

  // Diff
  assertTokenScope(lines[29], '@@ -1,2 +1,2 @@', 'source.diff');
  assertTokenScope(lines[30], '-old line', 'markup.deleted.diff');
  assertTokenScope(lines[31], '+new line', 'markup.inserted.diff');

  // Delivery status
  assertTokenScope(lines[35], 'Reporting-MTA', 'keyword.other.dsn.eml');
  assertTokenScope(lines[35], 'dns', 'storage.type.dsn.eml');
  assertTokenScope(lines[36], 'Action', 'keyword.other.dsn.eml');
  assertTokenScope(lines[36], 'failed', 'constant.language.dsn.action.eml');

  // Embedded message/rfc822
  assertTokenScope(lines[40], 'From', 'entity.name.tag.header.eml');
  assertTokenScope(lines[41], 'Attached message', 'markup.heading.eml');

  // Closing boundary
  assertTokenScope(lines[44], 'outer-bound', 'punctuation.terminator.eml');
});

test('Transfer encodings (base64, quoted-printable), quoted replies, and MBOX envelopes', () => {
  const sample = [
    'From alice@example.com Tue Nov 15 10:00:00 2024',
    'From: alice@example.com',
    'Content-Type: text/plain; charset="utf-8"',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    '> Quoted reply with https://example.com',
    'Soft line break =',
    'Caf=C3=A9',
    'From bob@example.com Tue Nov 15 11:00:00 2024',
    'From: bob@example.com',
    'Content-Type: image/png; name="pixel.png"',
    'Content-Transfer-Encoding: base64',
    '',
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42Y=',
  ].join('\n');

  const lines = tokenize(sample);

  // First MBOX envelope
  assertTokenScope(lines[0], 'From', 'keyword.other.envelope.eml');
  assertTokenScope(lines[0], 'alice@example.com', 'markup.underline.link.email.eml');
  assertTokenScope(lines[0], 'Tue Nov 15 10:00:00 2024', 'constant.numeric.date-time.eml');

  // Quoted-printable + reply quote
  assertTokenScope(lines[3], 'quoted-printable', 'constant.language.eml');
  assertTokenScope(lines[5], '>', 'punctuation.definition.comment.eml');
  assertTokenScope(lines[5], 'https://example.com', 'markup.underline.link.url.eml');
  assertTokenScope(lines[6], '=', 'punctuation.separator.continuation.eml');
  assertTokenScope(lines[7], '=C3', 'constant.character.escape.eml');

  // Second MBOX envelope resets message context cleanly
  assertTokenScope(lines[8], 'From', 'keyword.other.envelope.eml');
  assertTokenScope(lines[8], 'bob@example.com', 'markup.underline.link.email.eml');
  assertTokenScope(lines[11], 'base64', 'constant.language.eml');
  assertTokenScope(lines[13], 'iVBORw0KGgo', 'meta.block.base64.image.eml');
});

test('Tokenizes all fixtures in tests/fixtures/emails/ without errors and within performance budget', () => {
  const fixtureFiles = [];
  for (const category of fs.readdirSync(fixturesRoot).sort()) {
    const catPath = path.join(fixturesRoot, category);
    if (!fs.statSync(catPath).isDirectory()) {
      continue;
    }
    for (const file of fs.readdirSync(catPath).sort()) {
      fixtureFiles.push(path.join(catPath, file));
    }
  }

  assert.ok(fixtureFiles.length >= 30, `expected >= 30 fixtures, found ${fixtureFiles.length}`);

  const totalStart = performance.now();
  for (const filePath of fixtureFiles) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const start = performance.now();
    const lines = tokenize(raw);
    const elapsedMs = performance.now() - start;

    assert.ok(lines.length > 0, `expected tokenized lines for ${filePath}`);
    assert.ok(
      elapsedMs < 500,
      `fixture ${path.relative(repoRoot, filePath)} took ${elapsedMs.toFixed(1)}ms (budget: 500ms)`
    );

    const hasHeaderScope = lines.some((l) =>
      l.tokens.some((t) => t.scopes.includes('meta.mapping.key.header.eml'))
    );
    assert.ok(
      hasHeaderScope,
      `expected at least one header key scope in ${path.relative(repoRoot, filePath)}`
    );
  }

  const totalElapsedMs = performance.now() - totalStart;
  assert.ok(
    totalElapsedMs < 3000,
    `tokenizing all ${fixtureFiles.length} fixtures took ${totalElapsedMs.toFixed(1)}ms (budget: 3000ms)`
  );
});

test('Key corpus fixtures produce expected domain-specific scopes', () => {
  // 1. Received headers fixture
  const receivedLines = tokenize(
    fs.readFileSync(path.join(fixturesRoot, 'headers', 'received_headers.eml'), 'utf8')
  );
  assert.ok(
    receivedLines.some((l) =>
      l.tokens.some((t) => t.scopes.includes('keyword.other.clause.received.eml'))
    ),
    'received_headers.eml should highlight Received clauses'
  );
  assert.ok(
    receivedLines.some((l) =>
      l.tokens.some((t) => t.scopes.includes('constant.numeric.ip-address.v6.eml'))
    ),
    'received_headers.eml should highlight IPv6 addresses'
  );

  // 2. Delivery status bounce report (RFC 3464)
  const bounceLines = tokenize(
    fs.readFileSync(path.join(fixturesRoot, 'reports', 'delivery_status_bounce.eml'), 'utf8')
  );
  assert.ok(
    bounceLines.some((l) =>
      l.tokens.some(
        (t) =>
          t.text === 'Reporting-MTA' &&
          t.scopes.includes('meta.delivery-status.eml') &&
          t.scopes.includes('keyword.other.dsn.eml')
      )
    ),
    'delivery_status_bounce.eml should highlight Reporting-MTA with DSN scopes'
  );
  assert.ok(
    bounceLines.some((l) =>
      l.tokens.some((t) => t.text === 'failed' && t.scopes.includes('constant.language.dsn.action.eml'))
    ),
    'delivery_status_bounce.eml should highlight Action keyword failed'
  );
  assert.ok(
    bounceLines.some((l) =>
      l.tokens.some((t) => t.text === 'dns' && t.scopes.includes('storage.type.dsn.eml'))
    ),
    'delivery_status_bounce.eml should highlight dns; type prefix'
  );
  assert.ok(
    bounceLines.some((l) =>
      l.tokens.some((t) => t.text === 'rfc822' && t.scopes.includes('storage.type.dsn.eml'))
    ),
    'delivery_status_bounce.eml should highlight rfc822; type prefix'
  );
  assert.ok(
    bounceLines.some((l) =>
      l.tokens.some((t) => t.text === '5.1.1' && t.scopes.includes('constant.numeric.status-code.dsn.eml'))
    ),
    'delivery_status_bounce.eml should highlight enhanced status code 5.1.1'
  );
  assert.ok(
    bounceLines.some((l) =>
      l.tokens.some((t) => t.text === '550' && t.scopes.includes('constant.numeric.smtp-code.dsn.eml'))
    ),
    'delivery_status_bounce.eml should highlight SMTP reply code 550'
  );

  const multiBounceLines = tokenize(
    fs.readFileSync(path.join(fixturesRoot, 'reports', 'delivery_status_multi_recipient.eml'), 'utf8')
  );
  for (const action of ['failed', 'delayed', 'relayed']) {
    assert.ok(
      multiBounceLines.some((l) =>
        l.tokens.some((t) => t.text === action && t.scopes.includes('constant.language.dsn.action.eml'))
      ),
      `delivery_status_multi_recipient.eml should highlight Action keyword ${action}`
    );
  }
  assert.ok(
    multiBounceLines.some((l) =>
      l.tokens.some((t) => t.text === 'X-Postfix' && t.scopes.includes('storage.type.dsn.eml'))
    ),
    'delivery_status_multi_recipient.eml should highlight X-Postfix; type prefix'
  );
  assert.ok(
    multiBounceLines.some((l) =>
      l.tokens.some((t) => t.text === '4.4.1' && t.scopes.includes('constant.numeric.status-code.dsn.eml'))
    ),
    'delivery_status_multi_recipient.eml should highlight enhanced status code 4.4.1'
  );

  // 3. Nested multipart
  const nestedLines = tokenize(
    fs.readFileSync(path.join(fixturesRoot, 'multipart', 'nested_multipart.eml'), 'utf8')
  );
  assert.ok(
    nestedLines.some((l) => l.tokens.some((t) => t.scopes.includes('text.html.basic'))),
    'nested_multipart.eml should embed text.html.basic'
  );
  assert.ok(
    nestedLines.some((l) => l.tokens.some((t) => t.scopes.includes('meta.boundary.eml'))),
    'nested_multipart.eml should highlight MIME boundaries'
  );

  // 4. AMP HTML
  const ampLines = tokenize(
    fs.readFileSync(path.join(fixturesRoot, 'multipart', 'amp_html.eml'), 'utf8')
  );
  assert.ok(
    ampLines.some((l) => l.tokens.some((t) => t.scopes.includes('text.html.basic'))),
    'amp_html.eml should embed text.html.basic for text/x-amp-html'
  );

  // 5. Unix MBOX
  const mboxLines = tokenize(
    fs.readFileSync(path.join(fixturesRoot, 'formats', 'unix_mailbox.mbox'), 'utf8')
  );
  const envelopeLines = mboxLines.filter((l) =>
    l.tokens.some((t) => t.scopes.includes('meta.envelope.mbox.eml'))
  );
  assert.ok(
    envelopeLines.length >= 2,
    `unix_mailbox.mbox should match multiple MBOX envelopes, found ${envelopeLines.length}`
  );
});

test('ReDoS guardrails: pathological inputs tokenize in linear time', () => {
  const pathological = [
    `From: ${'a '.repeat(2000)}<user@example.com>`,
    `Subject: ${'('.repeat(500)}unclosed comment`,
    `Received: from ${'a.'.repeat(300)}example.com by ${'b.'.repeat(300)}example.org`,
    `X-Long: ${'key=val; '.repeat(300)}`,
    'Content-Type: multipart/mixed; boundary="b"',
    '',
    `--${'='.repeat(5000)}`,
    `${'A'.repeat(4000)}==`,
    `=?UTF-8?B?${'A'.repeat(2000)}`,
  ].join('\n');

  const start = performance.now();
  const lines = tokenize(pathological);
  const elapsedMs = performance.now() - start;

  assert.equal(lines.length, 9);
  assert.ok(elapsedMs < 200, `pathological input took ${elapsedMs.toFixed(1)}ms (budget: 200ms)`);
});
