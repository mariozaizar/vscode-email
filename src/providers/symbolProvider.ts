import * as vscode from 'vscode';
import {
  extractMessageIds,
  parseEmailDocument,
  type EmailHeader,
  type EmailMessage,
  type MimePart,
} from '../emailParser.js';

const KEY_OUTLINE_HEADERS = new Set([
  'from',
  'to',
  'cc',
  'bcc',
  'subject',
  'date',
  'message-id',
  'content-type',
]);

const MAX_WORKSPACE_FILES = 500;
const MAX_SCAN_BYTES = 262_144; // 256 KB cap for non-MBOX single-message files

function lineRange(document: vscode.TextDocument, startLine: number, endLine: number): vscode.Range {
  const safeStart = Math.max(0, Math.min(startLine, document.lineCount - 1));
  const safeEnd = Math.max(safeStart, Math.min(endLine, document.lineCount - 1));
  return new vscode.Range(safeStart, 0, safeEnd, document.lineAt(safeEnd).text.length);
}

function truncateDetail(value: string, maxLen = 80): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLen - 1)}…`;
}

function buildHeaderSymbol(
  document: vscode.TextDocument,
  header: EmailHeader
): vscode.DocumentSymbol {
  const range = lineRange(document, header.startLine, header.endLine);
  const selectionRange = lineRange(document, header.startLine, header.startLine);
  const kind =
    header.normalizedName === 'message-id'
      ? vscode.SymbolKind.Key
      : header.normalizedName === 'subject'
        ? vscode.SymbolKind.String
        : vscode.SymbolKind.Field;

  return new vscode.DocumentSymbol(
    header.name,
    truncateDetail(header.value),
    kind,
    range,
    selectionRange
  );
}

function buildPartSymbol(document: vscode.TextDocument, part: MimePart): vscode.DocumentSymbol {
  const range = lineRange(document, part.startLine, part.endLine);
  const selectionRange = lineRange(document, part.startLine, part.startLine);
  const label = part.filename ? `${part.filename}` : part.contentType;
  const detail = part.filename
    ? `${part.contentType}${part.isAttachment ? ' (attachment)' : ''}`
    : part.isAttachment
      ? 'attachment'
      : '';
  const kind = part.isAttachment ? vscode.SymbolKind.File : vscode.SymbolKind.Module;

  const symbol = new vscode.DocumentSymbol(label, detail, kind, range, selectionRange);
  for (const child of part.children) {
    symbol.children.push(buildPartSymbol(document, child));
  }
  return symbol;
}

function buildMessageChildren(
  document: vscode.TextDocument,
  message: EmailMessage
): vscode.DocumentSymbol[] {
  const children: vscode.DocumentSymbol[] = [];

  if (message.headers.length > 0) {
    const headersRange = lineRange(document, message.headerStartLine, message.headerEndLine);
    const headersSel = lineRange(document, message.headerStartLine, message.headerStartLine);
    const headersSymbol = new vscode.DocumentSymbol(
      'Headers',
      `${message.headers.length} headers`,
      vscode.SymbolKind.Namespace,
      headersRange,
      headersSel
    );

    for (const h of message.headers) {
      if (KEY_OUTLINE_HEADERS.has(h.normalizedName)) {
        headersSymbol.children.push(buildHeaderSymbol(document, h));
      }
    }

    children.push(headersSymbol);
  }

  for (const part of message.parts) {
    children.push(buildPartSymbol(document, part));
  }

  return children;
}

/**
 * Provides hierarchical Document Symbols (Outline / Cmd+Shift+O) for messages,
 * key RFC 5322 headers, MIME parts, and attachments.
 */
export class EmailDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(
    document: vscode.TextDocument,
    _token: vscode.CancellationToken
  ): vscode.DocumentSymbol[] {
    const parsed = parseEmailDocument(document.getText());
    if (parsed.messages.length === 0) {
      return [];
    }

    if (!parsed.isMbox && parsed.messages.length === 1) {
      return buildMessageChildren(document, parsed.messages[0]);
    }

    return parsed.messages.map((msg) => {
      const label = msg.subject
        ? `Message ${msg.index + 1}: ${truncateDetail(msg.subject, 60)}`
        : `Message ${msg.index + 1}`;
      const detail = msg.from ? truncateDetail(msg.from, 60) : '';
      const range = lineRange(document, msg.startLine, msg.endLine);
      const sel = lineRange(document, msg.startLine, msg.startLine);
      const symbol = new vscode.DocumentSymbol(
        label,
        detail,
        vscode.SymbolKind.Class,
        range,
        sel
      );
      symbol.children = buildMessageChildren(document, msg);
      return symbol;
    });
  }
}

/**
 * Provides cross-file Message-ID lookup via Workspace Symbols (Cmd+T / Ctrl+T).
 */
export class EmailWorkspaceSymbolProvider implements vscode.WorkspaceSymbolProvider {
  async provideWorkspaceSymbols(
    query: string,
    token: vscode.CancellationToken
  ): Promise<vscode.SymbolInformation[]> {
    const normalizedQuery = query.trim().toLowerCase();
    const files = await vscode.workspace.findFiles(
      '**/*.{eml,msg,mbx,mbox,mboxz}',
      '**/node_modules/**',
      MAX_WORKSPACE_FILES,
      token
    );

    const results: vscode.SymbolInformation[] = [];

    for (const uri of files) {
      if (token.isCancellationRequested) {
        break;
      }

      let rawBytes: Uint8Array;
      try {
        rawBytes = await vscode.workspace.fs.readFile(uri);
      } catch {
        continue;
      }

      const isMboxFile = /\.(?:mbox|mbx|mboxz)$/i.test(uri.path);
      const slice =
        !isMboxFile && rawBytes.byteLength > MAX_SCAN_BYTES
          ? rawBytes.subarray(0, MAX_SCAN_BYTES)
          : rawBytes;
      const text = Buffer.from(slice).toString('utf8');
      const entries = extractMessageIds(text);

      for (const entry of entries) {
        const matchesQuery =
          normalizedQuery === '' ||
          entry.messageId.toLowerCase().includes(normalizedQuery) ||
          (entry.subject !== null && entry.subject.toLowerCase().includes(normalizedQuery));

        if (!matchesQuery) {
          continue;
        }

        const location = new vscode.Location(uri, new vscode.Position(entry.line, 0));
        results.push(
          new vscode.SymbolInformation(
            `<${entry.messageId}>`,
            vscode.SymbolKind.Key,
            entry.subject ? truncateDetail(entry.subject, 60) : 'Message-ID',
            location
          )
        );
      }
    }

    return results;
  }
}
