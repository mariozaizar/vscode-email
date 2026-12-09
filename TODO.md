# TODO

Planned features and milestones for `vscode-email`, targeting parity with [`email.sublime-syntax`](https://github.com/mariozaizar/email.sublime-syntax).

## 1. Extension Scaffold & Language Registration

- [ ] Initialize `package.json`, `tsconfig.json`, and TypeScript build/test setup
- [ ] Add `.vscode/launch.json` for `F5` Extension Development Host debugging (`--extensionDevelopmentPath`)
- [ ] Add `scripts/link_vscode.sh` helper to symlink the local extension into `~/.vscode/extensions/`
- [ ] Register `email` language for `.eml`, `.msg`, `.mbx`, `.mbox`, and `.mboxz` (plus `firstLine` extensionless Maildir detection)
- [ ] Add `language-configuration.json` (comment toggling `> `, brackets, auto-closing pairs)
- [ ] Add CI test workflow (`.github/workflows/ci.yml`)

## 2. Syntax Highlighting (TextMate Grammar)

- [ ] RFC 5322 core headers (`From`, `To`, `Cc`, `Bcc`, `Subject`, `Date`, `Message-ID`) and folded multiline continuations
- [ ] Authentication & security headers (`DKIM-Signature`, `ARC-*`, `Authentication-Results`, `Received-SPF`) and custom `X-*` headers
- [ ] RFC 5321 `Received:` delivery trace highlighting (hostnames, IPv4/IPv6, `[IPv6:...]`, TLS comments, protocols, queue IDs, timestamps)
- [ ] RFC 2047 encoded-words (`=?charset[*lang]?B|Q?encoded-text?=`) across international charsets
- [ ] MIME multipart boundary tracking and embedded language highlighting (`text/html`, `text/x-amp-html`, `text/xml`, `text/calendar`, `application/json`, `text/x-diff`, `message/rfc822`, `message/delivery-status`)
- [ ] Transfer encoding scoping (`base64`, `quoted-printable`), quoted reply lines (`> `), and MBOX `From ` envelope separators
- [ ] Grammar scope tests against `tests/fixtures/emails/`

## 3. Navigation & Editing

- [ ] Document symbols / Outline (`Cmd+Shift+O` / `Ctrl+Shift+O`) for messages, key headers, MIME parts, and attachments
- [ ] Cross-file `Message-ID` lookup (`WorkspaceSymbolProvider` / `Cmd+T`)
- [ ] Folding range provider for header blocks, MIME multipart sections, and Base64 payloads
- [ ] Reply quote (`> `) and header comment (`( ... )`) toggling via `Cmd+/` / `Ctrl+/`
- [ ] Email authoring snippets (plain-text, HTML, multipart, and attachments `.eml` templates)

## 4. Previews

- [ ] Live HTML email preview pane (Webview Panel)
- [ ] Hover: Local + UTC timestamp conversion with relative time on `Date:` and `Received:` timestamps
- [ ] Hover: Decoded Unicode preview on RFC 2047 encoded-words
- [ ] Hover: Decoded text preview (first 50 lines) and inline image preview (PNG, JPEG, GIF) on Base64 blocks

## 5. Commands

- [ ] `Email: Decode Base64` (in-place with binary safeguard)
- [ ] `Email: Encode Base64` (in-place)
- [ ] `Email: Decode Encoded-Words` (in-place Unicode decoding)
- [ ] `Email: Decode Quoted-Printable` (in-place charset-aware decoding)
- [ ] `Email: Encode Quoted-Printable` (in-place)
- [ ] `Email: Export Attachment to File`
- [ ] `Email: Generate Delivery Report` (Mermaid flowchart, relay table, and delay pie chart)
- [ ] `Email: Anonymize Emails and Names` *(experimental)*

## 6. Packaging & Marketplace Release

- [x] Add `.github/social.png` social preview banner
- [ ] Extension icon and dark/light screenshots
- [ ] Package & smoke-test `.vsix` via `@vscode/vsce`
- [ ] Publish to Visual Studio Code Marketplace
