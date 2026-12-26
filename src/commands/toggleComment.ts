import * as vscode from 'vscode';
import { isLineInHeaderBlock, parseEmailDocument } from 'email-language-server';
import { toggleHeaderCommentOnLine, toggleHeaderCommentSelection } from '../commentToggle.js';

/**
 * Context-aware comment toggling for Email documents:
 * - Inside a header block (root or MIME part headers): toggles RFC 5322 `( ... )` comments.
 * - Inside a message body: delegates to VS Code's line comment (`> `) reply-quote toggle.
 */
export async function toggleEmailComment(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'email') {
    await vscode.commands.executeCommand('editor.action.commentLine');
    return;
  }

  const parsed = parseEmailDocument(editor.document.getText());
  const allInHeaders = editor.selections.every((sel) => {
    for (let line = sel.start.line; line <= sel.end.line; line += 1) {
      if (!isLineInHeaderBlock(parsed, line)) {
        return false;
      }
    }
    return true;
  });

  if (!allInHeaders) {
    await vscode.commands.executeCommand('editor.action.commentLine');
    return;
  }

  await editor.edit((editBuilder) => {
    for (const sel of editor.selections) {
      if (!sel.isEmpty && sel.start.line === sel.end.line) {
        const text = editor.document.getText(sel);
        editBuilder.replace(sel, toggleHeaderCommentSelection(text));
        continue;
      }

      for (let line = sel.start.line; line <= sel.end.line; line += 1) {
        const lineObj = editor.document.lineAt(line);
        const updated = toggleHeaderCommentOnLine(lineObj.text);
        if (updated !== lineObj.text) {
          editBuilder.replace(lineObj.range, updated);
        }
      }
    }
  });
}
