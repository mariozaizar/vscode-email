# Features

`vscode-email` provides email language support for Visual Studio Code and Open VSX-compatible editors (VSCodium, Cursor, Windsurf, Antigravity).

## Implemented

- **Extension Scaffold & Bundling**: TypeScript + `esbuild` bundle pipeline targeting standard stable Visual Studio Code APIs (`engines.vscode: ^1.85.0`) so the exact same `.vsix` publishes to both Visual Studio Code Marketplace and Open VSX.
- **Email Language Registration**: Registers the `email` language for `.eml`, `.msg`, `.mbx`, `.mbox`, and `.mboxz` files, plus `firstLine` detection for extensionless Maildir messages and MBOX files.
- **Language Configuration**: Reply-quote line comment toggling (`> `), RFC 5322 header block comments (`( ... )`), bracket matching, and auto-closing/surrounding pairs (`< >`, `( )`, `[ ]`, `" "`).
- **Developer Tooling, CI & Release Artifacts**: `F5` Extension Development Host launch configuration, multi-editor `scripts/link_vscode.sh` helper, automated unit tests (`node --test`), GitHub Actions CI, and automated GitHub Releases publishing `email-X.Y.Z.vsix` + `SHA256SUMS.txt` (with optional Marketplace and Open VSX publishing from the exact same `.vsix`).
- **Shared Test Fixture Corpus**: 32 sanitized email test fixtures synced from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) (`tests/fixtures/emails/`) with SHA-256 verification.
