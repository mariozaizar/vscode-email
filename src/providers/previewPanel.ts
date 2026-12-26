import * as path from 'node:path';
import * as vscode from 'vscode';
import { buildEmailPreviewWebviewHtml } from 'email-language-server';

/**
 * Manages a live-updating side-by-side Webview panel that safely renders
 * HTML and plain-text emails with scripts and external images blocked.
 */
export class EmailPreviewPanel {
  private static current: EmailPreviewPanel | undefined;

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private activeDocument: vscode.TextDocument;
  private updateTimer: NodeJS.Timeout | undefined;

  private constructor(panel: vscode.WebviewPanel, document: vscode.TextDocument) {
    this.panel = panel;
    this.activeDocument = document;

    this.render();

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    vscode.workspace.onDidChangeTextDocument(
      (event) => {
        if (event.document.uri.toString() === this.activeDocument.uri.toString()) {
          this.scheduleRender();
        }
      },
      null,
      this.disposables
    );

    vscode.window.onDidChangeActiveTextEditor(
      (editor) => {
        if (editor && editor.document.languageId === 'email') {
          this.activeDocument = editor.document;
          this.render();
        }
      },
      null,
      this.disposables
    );

    vscode.workspace.onDidChangeConfiguration(
      (event) => {
        if (event.affectsConfiguration('email.preview.allowRemoteImages')) {
          this.render();
        }
      },
      null,
      this.disposables
    );
  }

  public static show(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'email') {
      void vscode.window.showWarningMessage('Open an email file to preview it.');
      return;
    }

    if (EmailPreviewPanel.current) {
      EmailPreviewPanel.current.activeDocument = editor.document;
      EmailPreviewPanel.current.panel.reveal(vscode.ViewColumn.Beside, true);
      EmailPreviewPanel.current.render();
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'emailPreview',
      'Email Preview',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      {
        enableScripts: false,
        localResourceRoots: [],
      }
    );

    EmailPreviewPanel.current = new EmailPreviewPanel(panel, editor.document);
  }

  private scheduleRender(): void {
    if (this.updateTimer) {
      clearTimeout(this.updateTimer);
    }
    this.updateTimer = setTimeout(() => {
      this.render();
    }, 200);
  }

  private render(): void {
    const fileName = path.basename(this.activeDocument.fileName || 'Email');
    const allowRemoteImages = vscode.workspace
      .getConfiguration('email.preview')
      .get<boolean>('allowRemoteImages', false);
    this.panel.title = `Preview: ${fileName}`;
    this.panel.webview.html = buildEmailPreviewWebviewHtml(this.activeDocument.getText(), {
      allowRemoteImages,
      title: fileName,
      settingName: 'email.preview.allowRemoteImages',
      constrainWidth: false,
      codeFontFamily: 'var(--vscode-editor-font-family, monospace)',
    });
  }

  private dispose(): void {
    EmailPreviewPanel.current = undefined;
    if (this.updateTimer) {
      clearTimeout(this.updateTimer);
    }
    this.panel.dispose();
    while (this.disposables.length > 0) {
      this.disposables.pop()?.dispose();
    }
  }
}
