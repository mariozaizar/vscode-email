import * as vscode from 'vscode';
import {
  createNewEmailFromTemplate,
  EMAIL_TEMPLATE_COMMANDS,
} from './commands/createEmail.js';
import {
  anonymizeEmailCommand,
  decodeBase64Command,
  decodeEncodedWordsCommand,
  decodeQuotedPrintableCommand,
  encodeBase64Command,
  encodeQuotedPrintableCommand,
  exportAttachmentCommand,
  generateDeliveryReportCommand,
} from './commands/emailCommands.js';
import { toggleEmailComment } from './commands/toggleComment.js';
import { EmailFoldingRangeProvider } from './providers/foldingProvider.js';
import { EmailHoverProvider } from './providers/hoverProvider.js';
import { EmailPreviewPanel } from './providers/previewPanel.js';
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
    vscode.languages.registerHoverProvider(EMAIL_SELECTOR, new EmailHoverProvider()),
    vscode.commands.registerCommand('email.preview', () => EmailPreviewPanel.show()),
    vscode.commands.registerCommand('email.toggleComment', toggleEmailComment),
    ...EMAIL_TEMPLATE_COMMANDS.map((template) =>
      vscode.commands.registerCommand(template.command, (contextUri?: vscode.Uri) =>
        createNewEmailFromTemplate(template, contextUri)
      )
    ),
    vscode.commands.registerCommand('email.decodeBase64', decodeBase64Command),
    vscode.commands.registerCommand('email.encodeBase64', encodeBase64Command),
    vscode.commands.registerCommand('email.decodeQuotedPrintable', decodeQuotedPrintableCommand),
    vscode.commands.registerCommand('email.encodeQuotedPrintable', encodeQuotedPrintableCommand),
    vscode.commands.registerCommand('email.decodeEncodedWords', decodeEncodedWordsCommand),
    vscode.commands.registerCommand('email.exportAttachment', exportAttachmentCommand),
    vscode.commands.registerCommand('email.generateDeliveryReport', generateDeliveryReportCommand),
    vscode.commands.registerCommand('email.anonymize', anonymizeEmailCommand)
  );
}

/**
 * Deactivates the Email extension.
 */
export function deactivate(): void {
  // Subscriptions are disposed automatically via context.subscriptions.
}
