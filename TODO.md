# TODO

Planned features and milestones for `vscode-email`, targeting parity with [`email.sublime-syntax`](https://github.com/mariozaizar/email.sublime-syntax). Completed items are tracked in **[FEATURES.md](FEATURES.md)**.

## Syntax Highlighting (TextMate Grammar)

- [x] RFC 5322 core headers (`From`, `To`, `Cc`, `Bcc`, `Subject`, `Date`, `Message-ID`) and folded multiline continuations
- [x] Authentication & security headers (`DKIM-Signature`, `ARC-*`, `Authentication-Results`, `Received-SPF`) and custom `X-*` headers
- [x] RFC 5321 `Received:` delivery trace highlighting (hostnames, IPv4/IPv6, `[IPv6:...]`, TLS comments, protocols, queue IDs, timestamps)
- [x] RFC 2047 encoded-words (`=?charset[*lang]?B|Q?encoded-text?=`) across international charsets
- [x] MIME multipart boundary tracking and embedded language highlighting (`text/html`, `text/x-amp-html`, `text/xml`, `text/calendar`, `application/json`, `text/x-diff`, `message/rfc822`, `message/delivery-status`)
- [x] Transfer encoding scoping (`base64`, `quoted-printable`), quoted reply lines (`> `), and MBOX `From ` envelope separators
- [x] Grammar scope tests against `tests/fixtures/emails/`

## Navigation & Editing

- [x] Document symbols / Outline (`Cmd+Shift+O` / `Ctrl+Shift+O`) for messages, key headers, MIME parts, and attachments
- [x] Cross-file `Message-ID` lookup (`WorkspaceSymbolProvider` / `Cmd+T`)
- [x] Folding range provider for header blocks, MIME multipart sections, and Base64 payloads
- [x] Context-aware header comment (`( ... )`) toggling via `Cmd+/` / `Ctrl+/`
- [x] Email authoring commands (plain-text, HTML, and multipart with attachment `.eml` templates)

## Previews

- [ ] Live HTML email preview pane (Webview Panel)
- [ ] Hover: Local + UTC timestamp conversion with relative time on `Date:` and `Received:` timestamps
- [ ] Hover: Decoded Unicode preview on RFC 2047 encoded-words
- [ ] Hover: Decoded text preview (first 50 lines) and inline image preview (PNG, JPEG, GIF) on Base64 blocks

## Commands

- [ ] `Email: Decode Base64` (in-place with binary safeguard)
- [ ] `Email: Encode Base64` (in-place)
- [ ] `Email: Decode Encoded-Words` (in-place Unicode decoding)
- [ ] `Email: Decode Quoted-Printable` (in-place charset-aware decoding)
- [ ] `Email: Encode Quoted-Printable` (in-place)
- [ ] `Email: Export Attachment to File`
- [ ] `Email: Generate Delivery Report` (Mermaid flowchart, relay table, and delay pie chart)
- [ ] `Email: Anonymize Emails and Names` *(experimental)*

## Packaging & Marketplace Release

- [x] Dark and light theme screenshots
- [ ] Package & smoke-test `.vsix` via `@vscode/vsce`
- [ ] Publish to Visual Studio Code Marketplace
- [ ] Publish identical `.vsix` to Open VSX Registry via `ovsx publish` (VSCodium, Cursor, Windsurf, Antigravity)
