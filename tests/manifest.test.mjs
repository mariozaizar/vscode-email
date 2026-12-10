import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
const langConfig = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'language-configuration.json'), 'utf8')
);

test('package.json contains required Marketplace and Open VSX metadata', () => {
  assert.equal(pkg.name, 'email');
  assert.equal(pkg.displayName, 'Email');
  assert.equal(pkg.publisher, 'mariozaizar');
  assert.equal(pkg.license, 'MIT');
  assert.ok(pkg.displayName && pkg.displayName.length > 0);
  assert.ok(pkg.description && pkg.description.length > 0);
  assert.match(pkg.version, /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
  assert.ok(pkg.engines?.vscode, 'engines.vscode must be set');
  assert.equal(pkg.main, './dist/extension.js');
  assert.ok(pkg.repository?.url, 'repository.url is required for Marketplace/Open VSX');
  assert.ok(Array.isArray(pkg.categories) && pkg.categories.includes('Programming Languages'));
  assert.equal(pkg.icon, 'images/icon.png');

  const iconPath = path.join(repoRoot, pkg.icon);
  assert.ok(fs.existsSync(iconPath), 'icon file must exist');
  const iconHeader = fs.readFileSync(iconPath).subarray(0, 8);
  assert.deepEqual(
    [...iconHeader],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    'extension icon must be a valid PNG file'
  );
});

test('contributes.languages registers email extensions and firstLine detection', () => {
  const emailLang = pkg.contributes?.languages?.find((lang) => lang.id === 'email');
  assert.ok(emailLang, 'email language contribution must exist');

  for (const ext of ['.eml', '.msg', '.mbx', '.mbox', '.mboxz']) {
    assert.ok(
      emailLang.extensions.includes(ext),
      `expected email language extensions to include ${ext}`
    );
  }

  assert.equal(emailLang.configuration, './language-configuration.json');
  assert.ok(
    fs.existsSync(path.join(repoRoot, emailLang.configuration)),
    'language-configuration.json must exist'
  );

  const firstLineRegex = new RegExp(emailLang.firstLine);

  // Positive cases: RFC 5322 headers & MBOX envelopes (including extensionless Maildir files)
  const positiveSamples = [
    'From: Alice <alice@example.com>',
    'To: Bob <bob@example.com>',
    'Subject: Hello world',
    'Date: Tue, 15 Nov 2024 10:00:00 +0000',
    'Message-ID: <abc123@example.com>',
    'Message-Id: <abc123@example.com>',
    'MIME-Version: 1.0',
    'Mime-Version: 1.0',
    'Return-Path: <bounce@example.com>',
    'Delivered-To: user@example.com',
    'Received: from mail.example.com by mx.example.org',
    'From sender@example.com Tue Nov 15 10:00:00 2024',
  ];

  for (const line of positiveSamples) {
    assert.match(line, firstLineRegex, `firstLine should match: ${line}`);
  }

  // Negative cases: non-email files must not trigger email detection
  const negativeSamples = [
    '{',
    '# Markdown heading',
    '#!/usr/bin/env bash',
    'import fs from "node:fs";',
    'Fromage: cheddar',
    'To-Do: buy milk',
  ];

  for (const line of negativeSamples) {
    assert.doesNotMatch(line, firstLineRegex, `firstLine should not match: ${line}`);
  }
});

test('firstLine matches real email fixtures in tests/fixtures/emails/', () => {
  const emailLang = pkg.contributes.languages.find((lang) => lang.id === 'email');
  const firstLineRegex = new RegExp(emailLang.firstLine);
  const fixturesRoot = path.join(repoRoot, 'tests', 'fixtures', 'emails');

  const files = [];
  for (const category of fs.readdirSync(fixturesRoot)) {
    const catPath = path.join(fixturesRoot, category);
    if (!fs.statSync(catPath).isDirectory()) {
      continue;
    }
    for (const file of fs.readdirSync(catPath)) {
      files.push(path.join(catPath, file));
    }
  }

  assert.ok(files.length >= 20, `expected fixtures corpus to be populated, found ${files.length}`);

  let matchedCount = 0;
  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const firstLine = raw.split(/\r?\n/, 1)[0] ?? '';
    if (firstLineRegex.test(firstLine)) {
      matchedCount += 1;
    }
  }

  // Most fixtures start with standard RFC 5322 headers or MBOX From_ lines
  assert.ok(
    matchedCount >= Math.floor(files.length * 0.8),
    `expected at least 80% of fixtures to match firstLine, matched ${matchedCount}/${files.length}`
  );
});

test('contributes.grammars registers text.eml grammar and embedded languages', () => {
  const emailGrammar = pkg.contributes?.grammars?.find((g) => g.language === 'email');
  assert.ok(emailGrammar, 'email grammar contribution must exist');
  assert.equal(emailGrammar.scopeName, 'text.eml');
  assert.equal(emailGrammar.path, './syntaxes/email.tmLanguage.json');

  const grammarFile = path.join(repoRoot, emailGrammar.path);
  assert.ok(fs.existsSync(grammarFile), 'syntaxes/email.tmLanguage.json must exist');

  const parsed = JSON.parse(fs.readFileSync(grammarFile, 'utf8'));
  assert.equal(parsed.scopeName, 'text.eml');
  assert.ok(Array.isArray(parsed.patterns) && parsed.patterns.length > 0);
  assert.ok(parsed.repository && Object.keys(parsed.repository).length > 0);

  assert.equal(emailGrammar.embeddedLanguages?.['text.html.basic'], 'html');
  assert.equal(emailGrammar.embeddedLanguages?.['text.xml'], 'xml');
  assert.equal(emailGrammar.embeddedLanguages?.['source.json'], 'json');
  assert.equal(emailGrammar.embeddedLanguages?.['source.diff'], 'diff');
});

test('language-configuration.json defines comments and bracket pairs', () => {
  assert.equal(langConfig.comments?.lineComment, '>');
  assert.deepEqual(langConfig.comments?.blockComment, ['(', ')']);
  assert.ok(Array.isArray(langConfig.brackets) && langConfig.brackets.length >= 3);
  assert.ok(Array.isArray(langConfig.autoClosingPairs) && langConfig.autoClosingPairs.length >= 4);
  assert.ok(Array.isArray(langConfig.surroundingPairs) && langConfig.surroundingPairs.length >= 4);
});

test('contributes.snippets, commands, and keybindings are properly configured', () => {
  const snippet = pkg.contributes?.snippets?.find((s) => s.language === 'email');
  assert.ok(snippet, 'email snippets contribution must exist');
  assert.equal(snippet.path, './snippets/email.json');

  const snippetFile = path.join(repoRoot, snippet.path);
  assert.ok(fs.existsSync(snippetFile), 'snippets/email.json must exist');
  const snippets = JSON.parse(fs.readFileSync(snippetFile, 'utf8'));
  const prefixes = Object.values(snippets).map((s) => s.prefix);
  for (const expected of ['eml-plain', 'eml-html', 'eml-multipart', 'eml-attachment', 'eml-reply']) {
    assert.ok(prefixes.includes(expected), `expected snippet prefix "${expected}"`);
  }

  const toggleCmd = pkg.contributes?.commands?.find((c) => c.command === 'email.toggleComment');
  assert.ok(toggleCmd, 'email.toggleComment command must be registered');

  const keybinding = pkg.contributes?.keybindings?.find((k) => k.command === 'email.toggleComment');
  assert.ok(keybinding, 'email.toggleComment keybinding must be registered');
  assert.equal(keybinding.key, 'ctrl+/');
  assert.equal(keybinding.mac, 'cmd+/');
  assert.match(keybinding.when, /editorLangId == email/);
});

test('compiled bundle exports activate and deactivate and registers providers', () => {
  const bundlePath = path.join(repoRoot, pkg.main);
  assert.ok(fs.existsSync(bundlePath), `compiled bundle missing at ${pkg.main}`);

  const registrations = [];
  const vscodeStub = {
    languages: {
      registerDocumentSymbolProvider: (sel, provider) => {
        registrations.push(['documentSymbol', sel, provider]);
        return { dispose() {} };
      },
      registerWorkspaceSymbolProvider: (provider) => {
        registrations.push(['workspaceSymbol', provider]);
        return { dispose() {} };
      },
      registerFoldingRangeProvider: (sel, provider) => {
        registrations.push(['foldingRange', sel, provider]);
        return { dispose() {} };
      },
    },
    commands: {
      registerCommand: (id, handler) => {
        registrations.push(['command', id, handler]);
        return { dispose() {} };
      },
    },
  };

  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'vscode') {
      return vscodeStub;
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    delete require.cache[bundlePath];
    const ext = require(bundlePath);
    assert.equal(typeof ext.activate, 'function');
    assert.equal(typeof ext.deactivate, 'function');

    const context = { subscriptions: [] };
    ext.activate(context);
    assert.equal(context.subscriptions.length, 4);
    assert.deepEqual(
      registrations.map((r) => r[0]),
      ['documentSymbol', 'workspaceSymbol', 'foldingRange', 'command']
    );
    ext.deactivate();
  } finally {
    Module._load = originalLoad;
  }
});
