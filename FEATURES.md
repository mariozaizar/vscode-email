# Features

`vscode-email` brings full email support to Visual Studio Code and Open VSX editors (VSCodium, Grok Build, Windsurf, Antigravity), built on open RFC standards.

## Syntax Highlighting

- Highlights core email headers (`From`, `To`, `Cc`, `Bcc`, `Subject`, `Date`, `Message-ID`) and multi-line folded continuations.
- Recognizes authentication and security headers (`DKIM-Signature`, `ARC-*`, `Authentication-Results`, `Received-SPF`) along with custom `X-*` headers.
- Illuminates `Received:` delivery traces including hostnames, IPv4/IPv6 addresses, TLS details, protocols, queue IDs, and timestamps.
- Highlights internationalized `=?charset?...?=` encoded-words across languages and charsets.
- Tracks MIME multipart and nested boundaries with rich embedded highlighting for HTML, AMP HTML, XML, JSON, iCalendar invites, diffs/patches, bounce reports, and attached emails.
- Scopes Base64 blocks, Quoted-Printable sequences, `> ` reply quotes, and MBOX `From ` separators.
- Automatically detects `.eml`, `.msg`, `.mbx`, `.mbox`, `.mboxz`, and extensionless Maildir/MBOX files.

## Navigation & Editing

- **Document Outline (`Cmd+Shift+O` / `Ctrl+Shift+O`)**: Jump straight to headers, `Message-ID`, single-part bodies, nested MIME parts, attached emails, attachments, and individual MBOX messages.
- **Cross-File `Message-ID` Lookup (`Cmd+T` / `Ctrl+T`)**: Find any email across your workspace by `Message-ID` without exposing email subjects in workspace search results.
- **Smart Code Folding**: Collapse long header blocks, MIME sections, Base64 payloads, and individual MBOX messages.
- **Context-Aware Comment Toggling (`Cmd+/` / `Ctrl+/`)**: Toggles RFC `( ... )` comments inside headers and `> ` reply quotes inside message bodies.
- **One-Click Email Templates**: Create ready-to-test Plain-Text (`plain.eml`), HTML (`html.eml`), or Multipart with attachment (`multipart.eml`) emails from the Command Palette or right-click **`Email ▸ Templates ▸`** menu, prefilled with live timestamps and interactive tabstops.

## Previews

- **Live HTML Email Preview Pane**: Open a side-by-side preview of any `.eml` file from the editor title bar (`Preview Contents` icon), Command Palette, or right-click **`Email ▸ Preview Contents`** menu — updates live as you edit, renders HTML or plain-text bodies with inline `cid:` images, lists attachments, blocks scripts and external tracking pixels by default, and lets you opt in to external images via the `email.preview.allowRemoteImages` setting.
- **Encoded-Word Hover**: Hover over `=?charset?B/Q?...?=` RFC 2047 encoded-word runs to preview the decoded Unicode text along with charset and encoding metadata.
- **Timestamp Hover**: Hover over `Date:`, `Received:`, or MBOX timestamps to see the local time and relative time (e.g., *2 hours ago*).
- **Base64 Block Hover**: Hover over Base64 payloads to preview decoded text (first 100 lines) or inline images (PNG, JPEG, GIF) with pixel dimensions and byte size directly in place. Hover previews can be toggled via `email.hover.enabled` (enabled by default).

## Commands

Access all email actions from the Command Palette or the right-click **`Email ▸`** menu:

- **`Email > Base64 > Decode`** & **`Encode`**: Decode Base64 text in place (with automatic protection against corrupting binary files) or encode text into 76-character MIME-wrapped Base64.
- **`Email > Quoted-Printable > Decode`** & **`Encode`**: Charset-aware in-place decoding (UTF-8, Windows-1251, ISO-8859-1, and more) and clean soft-wrapped encoding.
- **`Email > Encoded-Words > Decode`**: Turn `=?UTF-8?...?=` header sequences into readable Unicode in place.
- **`Email > Save Attachment`**: Extract Base64, Quoted-Printable, or text attachments directly to disk with clean, prefilled filenames.
- **`Email > See Delivery Report`** *(experimental)*: Turn `Received:` headers into a visual Markdown report (`email-delivery-report.md`) complete with an EML header summary, relay delay table, Mermaid pie chart, and horizontal delivery flowchart.
- **`Email > Anonymize Email Addresses`** *(experimental)*: Consistently replace real email addresses, display names, and body mentions with realistic fake identities while keeping system roles (`noreply`, `postmaster`), headers, MIME boundaries, and Base64 payloads intact.

## Packaging & Releases

- Works identically across Visual Studio Code, VSCodium, Grok Build, Windsurf, and Antigravity from a single `.vsix` package with dark and light theme support.
- Pre-built `.vsix` packages and SHA-256 checksums published automatically on every GitHub Release.
