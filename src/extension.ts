import * as vscode from 'vscode';
import {
  createNewEmailFromTemplate,
  EMAIL_TEMPLATE_COMMANDS,
} from './commands/createEmail.js';
import { toggleEmailComment } from './commands/toggleComment.js';
import { EmailFoldingRangeProvider } from './providers/foldingProvider.js';
import {
  EmailDocumentSymbolProvider,
  EmailWorkspaceSymbolProvider,
} from './providers/symbolProvider.js';

const EMAIL_SELECTOR: vscode.DocumentSelector = [{ language: 'email' }];

/**
 * Activates the Email extension.
 */
export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerDocumentSymbolProvider(
      EMAIL_SELECTOR,
      new EmailDocumentSymbolProvider()
    ),
    vscode.languages.registerWorkspaceSymbolProvider(new EmailWorkspaceSymbolProvider()),
    vscode.languages.registerFoldingRangeProvider(
      EMAIL_SELECTOR,
      new EmailFoldingRangeProvider()
    ),
    vscode.commands.registerCommand('email.toggleComment', toggleEmailComment),
    ...EMAIL_TEMPLATE_COMMANDS.map((template) =>
      vscode.commands.registerCommand(template.command, (contextUri?: vscode.Uri) =>
        createNewEmailFromTemplate(template, contextUri)
      )
    )
  );
}

/**
 * Deactivates the Email extension.
 */
export function deactivate(): void {
  // Subscriptions are disposed automatically via context.subscriptions.
}
