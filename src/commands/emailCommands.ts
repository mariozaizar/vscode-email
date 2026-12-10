import * as path from 'node:path';
import * as vscode from 'vscode';
import { anonymizeEmailDocument, AnonymizerState } from '../anonymizer.js';
import { generateDeliveryReportMarkdown } from '../deliveryReport.js';
import {
  decodeBase64Text,
  decodeEncodedWords,
  decodeQuotedPrintableText,
  encodeBase64Text,
  encodeQuotedPrintableText,
  extractAttachmentFromDocument,
  getCharsetAtLine,
} from '../emailTransforms.js';

const BASE64_LINE_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function getActiveEmailEditor(): vscode.TextEditor | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    void vscode.window.showWarningMessage('No active editor found.');
    return undefined;
  }
  return editor;
}

function expandBase64Range(document: vscode.TextDocument, selection: vscode.Selection): vscode.Range {
  if (!selection.isEmpty) {
    return selection;
  }
  const line = selection.active.line;
  const isB64 = (idx: number): boolean => {
    const txt = document.lineAt(idx).text.trim();
    return txt.length >= 4 && BASE64_LINE_RE.test(txt);
  };

  if (!isB64(line)) {
    return document.lineAt(line).range;
  }

  let startLine = line;
  while (startLine > 0 && isB64(startLine - 1)) {
    startLine -= 1;
  }
  let endLine = line;
  while (endLine + 1 < document.lineCount && isB64(endLine + 1)) {
    endLine += 1;
  }

  return new vscode.Range(startLine, 0, endLine, document.lineAt(endLine).text.length);
}

function expandQuotedPrintableRange(
  document: vscode.TextDocument,
  selection: vscode.Selection
): vscode.Range {
  if (!selection.isEmpty) {
    return selection;
  }
  let startLine = selection.active.line;
  while (startLine > 0 && document.lineAt(startLine - 1).text.trimEnd().endsWith('=')) {
    startLine -= 1;
  }
  let endLine = selection.active.line;
  while (
    endLine + 1 < document.lineCount &&
    document.lineAt(endLine).text.trimEnd().endsWith('=')
  ) {
    endLine += 1;
  }
  return new vscode.Range(startLine, 0, endLine, document.lineAt(endLine).text.length);
}

export async function decodeBase64Command(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const fullText = editor.document.getText();
  const edits: Array<{ range: vscode.Range; replacement: string }> = [];
  let binarySkipped = false;

  for (const sel of editor.selections) {
    const range = expandBase64Range(editor.document, sel);
    const raw = editor.document.getText(range);
    const charset = getCharsetAtLine(fullText, range.start.line);
    const result = decodeBase64Text(raw, charset);
    if (result.ok) {
      edits.push({ range, replacement: result.text });
    } else if (result.reason === 'binary') {
      binarySkipped = true;
    }
  }

  if (edits.length > 0) {
    await editor.edit((builder) => {
      for (const e of edits) {
        builder.replace(e.range, e.replacement);
      }
    });
  } else if (binarySkipped) {
    void vscode.window.showWarningMessage(
      'Base64 payload appears to be binary data. Use "Email: Export Attachment To File" instead.'
    );
  } else {
    void vscode.window.showInformationMessage('No valid Base64 text found at cursor or selection.');
  }
}

export async function encodeBase64Command(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const edits: Array<{ range: vscode.Range; replacement: string }> = [];
  for (const sel of editor.selections) {
    const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : sel;
    const raw = editor.document.getText(range);
    if (raw.length > 0) {
      edits.push({ range, replacement: encodeBase64Text(raw) });
    }
  }

  if (edits.length > 0) {
    await editor.edit((builder) => {
      for (const e of edits) {
        builder.replace(e.range, e.replacement);
      }
    });
  }
}

export async function decodeQuotedPrintableCommand(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const fullText = editor.document.getText();
  const edits: Array<{ range: vscode.Range; replacement: string }> = [];
  let binarySkipped = false;

  for (const sel of editor.selections) {
    const range = expandQuotedPrintableRange(editor.document, sel);
    const raw = editor.document.getText(range);
    const charset = getCharsetAtLine(fullText, range.start.line);
    const result = decodeQuotedPrintableText(raw, charset);
    if (result.ok) {
      edits.push({ range, replacement: result.text });
    } else if (result.reason === 'binary') {
      binarySkipped = true;
    }
  }

  if (edits.length > 0) {
    await editor.edit((builder) => {
      for (const e of edits) {
        builder.replace(e.range, e.replacement);
      }
    });
  } else if (binarySkipped) {
    void vscode.window.showWarningMessage(
      'Quoted-Printable payload appears to contain binary data.'
    );
  } else {
    void vscode.window.showInformationMessage(
      'No Quoted-Printable sequences found at cursor or selection.'
    );
  }
}

export async function encodeQuotedPrintableCommand(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const edits: Array<{ range: vscode.Range; replacement: string }> = [];
  for (const sel of editor.selections) {
    const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : sel;
    const raw = editor.document.getText(range);
    if (raw.length > 0) {
      edits.push({ range, replacement: encodeQuotedPrintableText(raw) });
    }
  }

  if (edits.length > 0) {
    await editor.edit((builder) => {
      for (const e of edits) {
        builder.replace(e.range, e.replacement);
      }
    });
  }
}

export async function decodeEncodedWordsCommand(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const edits: Array<{ range: vscode.Range; replacement: string }> = [];
  for (const sel of editor.selections) {
    const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : sel;
    const raw = editor.document.getText(range);
    const decoded = decodeEncodedWords(raw);
    if (decoded !== raw) {
      edits.push({ range, replacement: decoded });
    }
  }

  if (edits.length > 0) {
    await editor.edit((builder) => {
      for (const e of edits) {
        builder.replace(e.range, e.replacement);
      }
    });
  } else {
    void vscode.window.showInformationMessage(
      'No RFC 2047 encoded-words found at cursor or selection.'
    );
  }
}

export async function exportAttachmentCommand(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const sel = editor.selection;
  const selectedText = sel.isEmpty ? undefined : editor.document.getText(sel);
  const extracted = extractAttachmentFromDocument(
    editor.document.getText(),
    sel.active.line,
    selectedText
  );

  if (!extracted) {
    void vscode.window.showWarningMessage(
      'No attachment payload found at cursor or selection.'
    );
    return;
  }

  const docUri = editor.document.uri;
  let defaultUri: vscode.Uri;
  if (docUri.scheme === 'file') {
    defaultUri = vscode.Uri.file(path.join(path.dirname(docUri.fsPath), extracted.filename));
  } else if (vscode.workspace.workspaceFolders?.[0]) {
    defaultUri = vscode.Uri.joinPath(
      vscode.workspace.workspaceFolders[0].uri,
      extracted.filename
    );
  } else {
    defaultUri = vscode.Uri.file(extracted.filename);
  }

  const targetUri = await vscode.window.showSaveDialog({
    defaultUri,
    saveLabel: 'Export Attachment',
  });
  if (!targetUri) {
    return;
  }

  await vscode.workspace.fs.writeFile(targetUri, extracted.bytes);
  void vscode.window.showInformationMessage(
    `Exported ${extracted.filename} (${extracted.bytes.byteLength} bytes).`
  );
}

function buildUniqueReportUri(documentUri: vscode.Uri): vscode.Uri {
  const baseDir =
    documentUri.scheme === 'file'
      ? vscode.Uri.file(path.dirname(documentUri.fsPath))
      : (vscode.workspace.workspaceFolders?.[0]?.uri ?? null);
  const openUris = new Set(
    (vscode.workspace.textDocuments ?? []).map((doc) => doc.uri.toString())
  );

  for (let suffix = 1; suffix <= 99; suffix += 1) {
    const fileName =
      suffix === 1 ? 'email-delivery-report.md' : `email-delivery-report-${suffix}.md`;
    const candidate = baseDir
      ? vscode.Uri.joinPath(baseDir, fileName).with({ scheme: 'untitled' })
      : vscode.Uri.from({ scheme: 'untitled', path: fileName });

    if (!openUris.has(candidate.toString())) {
      return candidate;
    }
  }

  return vscode.Uri.from({ scheme: 'untitled', path: 'email-delivery-report.md' });
}

export async function generateDeliveryReportCommand(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const report = generateDeliveryReportMarkdown(editor.document.getText());
  if (!report) {
    void vscode.window.showInformationMessage('No Received headers found.');
    return;
  }

  const reportUri = buildUniqueReportUri(editor.document.uri);
  const doc = await vscode.workspace.openTextDocument(reportUri);
  const reportEditor = await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside);
  await reportEditor.edit((builder) => {
    const fullRange = new vscode.Range(
      0,
      0,
      doc.lineCount - 1,
      doc.lineAt(doc.lineCount - 1).text.length
    );
    builder.replace(fullRange, report);
  });
}

export async function anonymizeEmailCommand(): Promise<void> {
  const editor = getActiveEmailEditor();
  if (!editor) {
    return;
  }

  const doc = editor.document;
  const nonEmpty = editor.selections.filter((sel) => !sel.isEmpty);
  const ranges: vscode.Range[] =
    nonEmpty.length > 0
      ? nonEmpty
      : [new vscode.Range(0, 0, doc.lineCount - 1, doc.lineAt(doc.lineCount - 1).text.length)];

  const state = new AnonymizerState();
  const edits: Array<{ range: vscode.Range; replacement: string }> = [];

  for (const range of ranges) {
    const original = doc.getText(range);
    const { text } = anonymizeEmailDocument(original, { state });
    if (text !== original) {
      edits.push({ range, replacement: text });
    }
  }

  if (edits.length === 0) {
    void vscode.window.showInformationMessage('No email addresses found to anonymize.');
    return;
  }

  await editor.edit((builder) => {
    for (const e of edits) {
      builder.replace(e.range, e.replacement);
    }
  });

  void vscode.window.showInformationMessage(
    `Anonymized ${state.addrMap.size} address(es) and ${state.nameMap.size} name(s).`
  );
}
