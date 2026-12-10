# TODO

Planned features and upcoming milestones for `vscode-email`, targeting parity with [`email.sublime-syntax`](https://github.com/mariozaizar/email.sublime-syntax). Completed features are listed in **[FEATURES.md](FEATURES.md)**.

## Previews

- [ ] Live HTML email preview pane (Webview Panel)
- [ ] Hover: Local + UTC timestamp conversion with relative time on `Date:` and `Received:` timestamps
- [ ] Hover: Decoded Unicode preview on RFC 2047 encoded-words
- [ ] Hover: Decoded text preview (first 50 lines) and inline image preview (PNG, JPEG, GIF) on Base64 blocks

## Packaging & Marketplace Release

- [ ] Package & smoke-test `.vsix` via `@vscode/vsce`
- [ ] Publish to Visual Studio Code Marketplace
- [ ] Publish identical `.vsix` to Open VSX Registry via `ovsx publish` (VSCodium, Cursor, Windsurf, Antigravity)
