import * as vscode from 'vscode';
import {
  buildBase64Hover,
  buildEncodedWordHover,
  buildTimestampHover,
} from 'email-language-server';

/**
 * Provides hover previews for:
 * - RFC 2047 encoded-words (`=?charset?B/Q?...?=`) decoded to Unicode with charset metadata
 * - Local timestamp conversion with relative time on Date:/Received:/MBOX timestamps
 * - Decoded text (first 100 lines) and inline image previews (PNG, JPEG, GIF) on Base64 blocks
 */
export class EmailHoverProvider implements vscode.HoverProvider {
  provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): vscode.Hover | null {
    const hoverEnabled = vscode.workspace
      .getConfiguration('email.hover')
      .get<boolean>('enabled', true);
    if (!hoverEnabled) {
      return null;
    }

    const lineText = document.lineAt(position.line).text;

    const ewHover = buildEncodedWordHover(lineText, position.character);
    if (ewHover) {
      const md = new vscode.MarkdownString(ewHover.markdown);
      md.isTrusted = false;
      const range = new vscode.Range(
        position.line,
        ewHover.startCol,
        position.line,
        ewHover.endCol
      );
      return new vscode.Hover(md, range);
    }

    const tsHover = buildTimestampHover(lineText, position.character);
    if (tsHover) {
      const md = new vscode.MarkdownString(tsHover.markdown);
      md.isTrusted = false;
      const range = new vscode.Range(
        position.line,
        tsHover.startCol,
        position.line,
        tsHover.endCol
      );
      return new vscode.Hover(md, range);
    }

    const b64Hover = buildBase64Hover(document.getText(), position.line, {
      saveAttachmentAction: '**Email > Save Attachment**',
    });
    if (b64Hover) {
      const md = new vscode.MarkdownString(b64Hover.markdown);
      md.isTrusted = false;
      const range = new vscode.Range(
        b64Hover.startLine,
        0,
        b64Hover.endLine,
        document.lineAt(b64Hover.endLine).text.length
      );
      return new vscode.Hover(md, range);
    }

    return null;
  }
}
