import * as path from 'node:path';
import * as vscode from 'vscode';

export interface EmailTemplateDefinition {
  command: string;
  defaultFileName: string;
  buildBody: (dateHeader: string, messageId: string) => string[];
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Format a Date as an RFC 5322 UTC timestamp (e.g. "Thu, 10 Dec 2026 05:52:02 +0000").
 */
export function formatRfc5322Date(date: Date = new Date()): string {
  const dayName = DAYS[date.getUTCDay()];
  const day = pad2(date.getUTCDate());
  const month = MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  return `${dayName}, ${day} ${month} ${year} ${hours}:${minutes}:${seconds} +0000`;
}

export const EMAIL_TEMPLATE_COMMANDS: readonly EmailTemplateDefinition[] = [
  {
    command: 'email.newPlainText',
    defaultFileName: 'plain.eml',
    buildBody: (dateHeader, messageId) => [
      'From: Sender <${1:sender@example.com}>',
      'To: Recipient <${2:recipient@example.com}>',
      `Date: ${dateHeader}`,
      'Subject: ${3:Hello from vscode-email}',
      `Message-ID: <${messageId}@example.com>`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      '${0:Hello, this is a plain-text test email.}',
    ],
  },
  {
    command: 'email.newHtml',
    defaultFileName: 'html.eml',
    buildBody: (dateHeader, messageId) => [
      'From: Sender <${1:sender@example.com}>',
      'To: Recipient <${2:recipient@example.com}>',
      `Date: ${dateHeader}`,
      'Subject: ${3:Hello from vscode-email}',
      `Message-ID: <${messageId}@example.com>`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      '<!DOCTYPE html>',
      '<html>',
      '<body>',
      '  <p>${0:Hello, this is an <strong>HTML</strong> test email.}</p>',
      '</body>',
      '</html>',
    ],
  },
  {
    command: 'email.newMultipart',
    defaultFileName: 'multipart.eml',
    buildBody: (dateHeader, messageId) => [
      'From: Sender <${1:sender@example.com}>',
      'To: Recipient <${2:recipient@example.com}>',
      `Date: ${dateHeader}`,
      'Subject: ${3:Hello from vscode-email}',
      `Message-ID: <${messageId}@example.com>`,
      'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="mixed-boundary"',
      '',
      '--mixed-boundary',
      'Content-Type: multipart/alternative; boundary="alt-boundary"',
      '',
      '--alt-boundary',
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      '${4:Hello, this is a multipart test email.}',
      '',
      '--alt-boundary',
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      '<!DOCTYPE html>',
      '<html>',
      '<body>',
      '  <p>${0:Hello, this is a <strong>multipart</strong> test email.}</p>',
      '</body>',
      '</html>',
      '',
      '--alt-boundary--',
      '--mixed-boundary',
      'Content-Type: text/plain; charset="UTF-8"; name="note.txt"',
      'Content-Disposition: attachment; filename="note.txt"',
      'Content-Transfer-Encoding: base64',
      '',
      'SGVsbG8gZnJvbSBhdHRhY2htZW50IQ==',
      '--mixed-boundary--',
    ],
  },
];

async function resolveTargetDirectory(contextUri?: vscode.Uri): Promise<vscode.Uri | null> {
  if (contextUri && contextUri.scheme === 'file') {
    try {
      const stat = await vscode.workspace.fs.stat(contextUri);
      if ((stat.type & vscode.FileType.Directory) !== 0) {
        return contextUri;
      }
      return vscode.Uri.file(path.dirname(contextUri.fsPath));
    } catch {
      return null;
    }
  }
  return vscode.workspace.workspaceFolders?.[0]?.uri ?? null;
}

function buildUniqueUntitledUri(baseDir: vscode.Uri | null, defaultFileName: string): vscode.Uri {
  const openUris = new Set(
    (vscode.workspace.textDocuments ?? []).map((doc) => doc.uri.toString())
  );
  const ext = path.extname(defaultFileName);
  const stem = path.basename(defaultFileName, ext);

  for (let suffix = 1; suffix <= 99; suffix += 1) {
    const fileName = suffix === 1 ? defaultFileName : `${stem}-${suffix}${ext}`;
    const candidate = baseDir
      ? vscode.Uri.joinPath(baseDir, fileName).with({ scheme: 'untitled' })
      : vscode.Uri.from({ scheme: 'untitled', path: fileName });

    if (!openUris.has(candidate.toString())) {
      return candidate;
    }
  }

  return vscode.Uri.from({ scheme: 'untitled', path: defaultFileName });
}

/**
 * Opens a new untitled `.eml` document with a prefilled filename and inserts
 * the requested email template with active tabstops.
 */
export async function createNewEmailFromTemplate(
  template: EmailTemplateDefinition,
  contextUri?: vscode.Uri
): Promise<void> {
  const baseDir = await resolveTargetDirectory(contextUri);
  const uri = buildUniqueUntitledUri(baseDir, template.defaultFileName);
  const doc = await vscode.workspace.openTextDocument(uri);
  const editor = await vscode.window.showTextDocument(doc);
  const now = new Date();
  const body = template.buildBody(formatRfc5322Date(now), `msg-${now.getTime()}`);
  await editor.insertSnippet(new vscode.SnippetString(body.join('\n')));
}
