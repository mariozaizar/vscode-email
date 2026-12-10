# vscode-email

Feature-rich email support for [Visual Studio Code](https://code.visualstudio.com/) and [Open VSX](https://open-vsx.org/) (VSCodium, Cursor, Windsurf, Antigravity), built on open RFC standards.

![vscode-email preview](.github/social.png)

## Highlights

- **RFC 5322 & MIME Syntax Highlighting**: Headers, folded continuations, addresses, dates, `Received:` relay traces, authentication headers, RFC 2047 encoded-words, multipart boundaries, and embedded HTML/XML/JSON/ICS/Diff parts.
- **Navigation & Folding**: Outline symbols (`Cmd+Shift+O` / `Ctrl+Shift+O`), header/MIME/Base64 code folding, and `> ` reply-quote comment toggling.
- **Interactive Hover Previews**: Local + UTC timestamps, decoded RFC 2047 headers, and Base64 text/image previews.
- **Productivity Commands**: In-place Base64, Quoted-Printable, and RFC 2047 decoders, attachment export, and delivery reports.

See **[FEATURES.md](FEATURES.md)** for the full feature overview.

## Screenshots

![Visual Studio Code in dark mode](./images/vscode-dark.png)

![Visual Studio Code in light mode](./images/vscode-light.png)

## Installation

Clone the repository locally to build or run in an Extension Development Host:

```bash
git clone https://github.com/mariozaizar/vscode-email.git
cd vscode-email
npm install
npm run compile
```

For Visual Studio Marketplace, Open VSX Registry, `.vsix`, and local Extension Development Host (`F5`) details, see **[INSTALL.md](INSTALL.md)**.

## FAQ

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
