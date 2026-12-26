import * as vscode from 'vscode';
import { computeEmailFoldingRanges, parseEmailDocument } from 'email-language-server';

/**
 * Provides code folding for header blocks, MIME multipart sections, Base64
 * payloads, and individual MBOX messages.
 */
export class EmailFoldingRangeProvider implements vscode.FoldingRangeProvider {
  provideFoldingRanges(
    document: vscode.TextDocument,
    _context: vscode.FoldingContext,
    _token: vscode.CancellationToken
  ): vscode.FoldingRange[] {
    const parsed = parseEmailDocument(document.getText());
    return computeEmailFoldingRanges(parsed).map(
      (r) => new vscode.FoldingRange(r.start, r.end, vscode.FoldingRangeKind.Region)
    );
  }
}
