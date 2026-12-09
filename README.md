# vscode-email

Feature-rich email language support (`.eml`, `.msg`, `.mbx`, `.mbox`, `.mboxz`) for [Visual Studio Code](https://code.visualstudio.com/), built on open RFC standards.

![vscode-email preview](.github/social.png)

> [!NOTE]
> This repository is currently in initial setup — extension implementation coming next.

## Highlights

- **RFC 5322 & MIME Syntax Highlighting**: Headers, folded continuations, addresses, dates, `Received:` relay traces, authentication headers, RFC 2047 encoded-words, multipart boundaries, and embedded HTML/XML/JSON/ICS/Diff parts.
- **Navigation & Folding**: Outline symbols (`Cmd+Shift+O` / `Ctrl+Shift+O`), header/MIME/Base64 code folding, and `> ` reply-quote comment toggling.
- **Interactive Hover Previews**: Local + UTC timestamps, decoded RFC 2047 headers, and Base64 text/image previews.
- **Productivity Commands**: In-place Base64, Quoted-Printable, and RFC 2047 decoders, attachment export, and delivery reports.

See **[FEATURES.md](FEATURES.md)** for the full feature overview.

## Installation

During pre-Marketplace development, clone the repository locally:

```bash
git clone https://github.com/mariozaizar/vscode-email.git
cd vscode-email
```

For Marketplace, `.vsix`, and local Extension Development Host (`F5`) details, see **[INSTALL.md](INSTALL.md)**.

## FAQ

- **Which file extensions are supported?**
  `.eml`, `.msg` (raw RFC 5322 text), `.mbx`, `.mbox`, and `.mboxz`.
- **Will it support Base64 / Quoted-Printable / RFC 2047 decoding and hover previews?**
  Yes — the goal is full feature parity with [`email.sublime-syntax`](https://github.com/mariozaizar/email.sublime-syntax), including hover previews, in-place decoders, attachment export, and delivery reports.
- **Where do the test fixtures come from?**
  Raw sanitized test fixtures in `tests/fixtures/emails/` are synced automatically from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) releases and verified via SHA-256 checksums.

## References

- **Documentation**:
  - [FEATURES.md](FEATURES.md)
  - [TODO.md](TODO.md)
  - [INSTALL.md](INSTALL.md)
  - [CHANGELOG.md](CHANGELOG.md)
  - [CONTRIBUTING.md](CONTRIBUTING.md)
  - [RELEASE.md](RELEASE.md)
- **Community & Policies**:
  - [ACCESSIBILITY.md](ACCESSIBILITY.md)
  - [SECURITY.md](SECURITY.md)
  - [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
  - [LICENSE.md](LICENSE.md)
- **Sibling Packages**:
  - [email.sublime-syntax](https://github.com/mariozaizar/email.sublime-syntax) *(Sublime Text 4 & bat)*
  - [eml-tmLanguage](https://github.com/mariozaizar/eml-tmLanguage) *(Sublime Text 3 & TextMate 2)*
  - [zed-email](https://github.com/mariozaizar/zed-email) *(Zed)*
  - [language-eml](https://github.com/mariozaizar/language-eml) *(Pulsar & Atom)*
  - [emails](https://github.com/mariozaizar/emails) *(Shared test fixture corpus)*
- **Created by**: [@mariozaizar](https://about.me/mariozaizar)
