import * as vscode from 'vscode';
import {
  extractMessageIds,
  parseEmailDocument,
  type EmailMessage,
  type MimePart,
} from 'email-language-server';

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

function buildPartSymbol(document: vscode.TextDocument, part: MimePart): vscode.DocumentSymbol {
  const range = lineRange(document, part.startLine, part.endLine);
  const selectionRange = lineRange(document, part.startLine, part.startLine);
  const isMultipart = part.contentType.startsWith('multipart/');
  const label = part.isAttachment
    ? part.filename
      ? `Attachment: ${part.filename}`
      : `Attachment: ${part.contentType}`
    : isMultipart
      ? `Multipart: ${part.contentType}`
      : `Part: ${part.contentType}`;
  const detail = part.isAttachment && part.filename ? part.contentType : '';
  const kind = part.isAttachment ? vscode.SymbolKind.File : vscode.SymbolKind.Module;

  const symbol = new vscode.DocumentSymbol(label, detail, kind, range, selectionRange);
  for (const child of part.children) {
    symbol.children.push(buildPartSymbol(document, child));
  }
  if (part.embeddedMessage) {
    symbol.children.push(...buildMessageChildren(document, part.embeddedMessage));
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
    children.push(
      new vscode.DocumentSymbol(
        'Header Section',
        `${message.headers.length} headers`,
        vscode.SymbolKind.Namespace,
        headersRange,
        headersSel
      )
    );
  }

  if (message.messageId && message.messageIdLine !== null) {
    const msgIdRange = lineRange(document, message.messageIdLine, message.messageIdLine);
    children.push(
      new vscode.DocumentSymbol(
        `Message-ID: <${message.messageId}>`,
        '',
        vscode.SymbolKind.Key,
        msgIdRange,
        msgIdRange
      )
    );
  }

  if (message.parts.length > 0) {
    for (const part of message.parts) {
      children.push(buildPartSymbol(document, part));
    }
  } else if (message.bodyStartLine !== null && message.bodyStartLine <= message.endLine) {
    const bodyRange = lineRange(document, message.bodyStartLine, message.endLine);
    const bodySel = lineRange(document, message.bodyStartLine, message.bodyStartLine);
    const label = message.isAttachment
      ? message.filename
        ? `Attachment: ${message.filename}`
        : `Attachment: ${message.contentType}`
      : `Part: ${message.contentType}`;
    const detail = message.isAttachment && message.filename ? message.contentType : '';
    const kind = message.isAttachment ? vscode.SymbolKind.File : vscode.SymbolKind.Module;
    children.push(new vscode.DocumentSymbol(label, detail, kind, bodyRange, bodySel));
  }

  return children;
}

/**
 * Provides hierarchical Document Symbols (Outline / Cmd+Shift+O) for messages,
 * Header Section anchor, Message-ID, MIME parts (including single-part bodies
 * and embedded message/rfc822), and attachments.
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
