# Features

`vscode-email` provides email language support for Visual Studio Code and Open VSX-compatible editors (VSCodium, Cursor, Windsurf, Antigravity).

## Implemented

- **Extension Scaffold & Bundling**: TypeScript + `esbuild` bundle pipeline targeting standard stable Visual Studio Code APIs (`engines.vscode: ^1.85.0`) so the exact same `.vsix` publishes to both Visual Studio Code Marketplace and Open VSX.
- **Email Language Registration**: Registers the `email` language for `.eml`, `.msg`, `.mbx`, `.mbox`, and `.mboxz` files, plus `firstLine` detection for extensionless Maildir messages and MBOX files.
- **RFC 5322 & MIME Syntax Highlighting (`syntaxes/email.tmLanguage.json`)**:
  - Core RFC 5322 headers (`From`, `To`, `Cc`, `Bcc`, `Subject`, `Date`, `Message-ID`, `In-Reply-To`, `References`), folded multiline continuations, display names, header comments, and empty bounce paths (`<>`).
  - Authentication & security headers (`DKIM-Signature`, `ARC-*`, `Authentication-Results`, `Received-SPF`) and custom `X-*` headers.
  - RFC 5321 `Received:` delivery traces (hostnames, IPv4/IPv6, `[IPv6:...]`, TLS comments/ciphers, protocols, queue IDs, and timestamps).
  - RFC 2047 encoded-words (`=?charset[*lang]?B|Q?encoded-text?=`) across international charsets.
  - MIME multipart & nested multipart boundary tracking with embedded language highlighting (`text/html`, `text/x-amp-html`, `text/xml`, `text/calendar`, `application/json`, `text/x-diff`, `message/rfc822`, `message/delivery-status`).
  - Transfer encoding scoping (`base64`, image Base64, `quoted-printable`), quoted reply lines (`> `), and MBOX `From ` envelope separators.
- **Navigation & Editing**:
  - Document symbols / Outline (`Cmd+Shift+O` / `Ctrl+Shift+O`) with a `Header Section` anchor, separate `Message-ID: <id>` entry, single-part bodies, nested MIME parts, embedded `message/rfc822` children, and attachments.
  - Cross-file `Message-ID` lookup (`Cmd+T` / `Ctrl+T`) via `WorkspaceSymbolProvider` across workspace email files.
  - Code folding (`FoldingRangeProvider`) for header blocks, MIME multipart sections, Base64 payloads, and MBOX messages.
  - Context-aware comment toggling (`Cmd+/` / `Ctrl+/`): toggles RFC 5322 `( ... )` comments inside header blocks and `> ` reply quotes inside message bodies.
  - Email authoring commands (`Email: New Plain-Text Email`, `Email: New HTML Email`, `Email: New Multipart Email`) available from the Command Palette and the right-click `Email` context submenu (Explorer and email editors), opening a new untitled `.eml` file with prefilled filenames (`plain.eml`, `html.eml`, `multipart.eml`), live RFC 5322 `Date` / `Message-ID` headers, and interactive tabstops.
- **Commands & Nested `Email ▸` Context Menu**:
  - `Email > Base64 > Decode` (in-place with binary safeguard) and `Email > Base64 > Encode` (76-char RFC 2045 wrapping).
  - `Email > Quoted-Printable > Decode` (in-place charset-aware decoding via `TextDecoder`) and `Email > Quoted-Printable > Encode`.
  - `Email > Encoded-Words > Decode` (in-place RFC 2047 Unicode decoding across charsets).
  - `Email > Export Attachment To File` (saves Base64, Quoted-Printable, or raw text MIME attachments with sanitized filenames).
  - `Email > Generate Delivery Report` *(experimental)*: opens `email-delivery-report.md` beside the editor with an `eml` header summary block, `Sender`/`Relay`/`Recipient` table, Mermaid `pie` chart, and horizontal `flowchart LR` diagram.
  - `Email > Anonymize Emails and Names` *(experimental)*: 2-pass identity-based anonymizer consistently replacing email addresses, display names (including RFC 2047 encoded-words), and standalone body mentions with RFC-reserved identities while preserving system roles, ID headers, MIME boundaries, and Base64 blocks.
- **Language Configuration**: Reply-quote line comment toggling (`> `), RFC 5322 header block comments (`( ... )`), bracket matching, and auto-closing/surrounding pairs (`< >`, `( )`, `[ ]`, `" "`).
- **Developer Tooling, CI & Release Artifacts**: `F5` Extension Development Host launch configuration, multi-editor `scripts/link_vscode.sh` helper, automated unit tests (`node --test`), GitHub Actions CI, and automated GitHub Releases publishing `email-X.Y.Z.vsix` + `SHA256SUMS.txt` (with optional Marketplace and Open VSX publishing from the exact same `.vsix`).
- **Shared Test Fixture Corpus**: 32 sanitized email test fixtures synced from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) (`tests/fixtures/emails/`) with SHA-256 verification.
