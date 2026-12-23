# Installation

## Visual Studio Code Marketplace & Open VSX

**Email Toolkit** (`mariozaizar.email`) is published from the exact same `.vsix` package to both registries:

- **[Visual Studio Code Marketplace](https://marketplace.visualstudio.com/items?itemName=mariozaizar.email)** (Visual Studio Code)
- **[Open VSX Registry](https://open-vsx.org/extension/mariozaizar/email)** (VSCodium, Grok Build, Windsurf, Antigravity, and other Visual Studio Code forks)

1. Open your editor and go to the Extensions view (`Cmd+Shift+X` on macOS / `Ctrl+Shift+X` on Windows & Linux).
2. Search for **Email Toolkit** (`mariozaizar.email`) and click **Install**.

Or install via CLI:

```bash
code --install-extension mariozaizar.email
```

## Installing from a `.vsix` Package (GitHub Releases)

Pre-built `email-X.Y.Z.vsix` packages and `SHA256SUMS.txt` checksums are attached to every release on **[GitHub Releases](https://github.com/mariozaizar/vscode-email/releases/latest)**:

1. Download `email-X.Y.Z.vsix` (and optionally verify it with `shasum -a 256 -c SHA256SUMS.txt` or `sha256sum -c SHA256SUMS.txt`).
2. Install it via CLI or the Extensions view (`...` → **Install from VSIX...**):
   ```bash
   code --install-extension email-*.vsix
   ```

Or build the `.vsix` locally from source:

```bash
npm run vsix
code --install-extension email-*.vsix
```

## Local Development Installation

1. Clone this repository and install dependencies:
   ```bash
   git clone https://github.com/mariozaizar/vscode-email.git
   cd vscode-email
   npm install
   npm run compile
   ```
2. Press **`F5`** inside Visual Studio Code (or a compatible fork) to launch an Extension Development Host window pre-opened to `tests/fixtures/emails/`.
3. Alternatively, symlink the local repository directly into your editor's extensions folder:
   ```bash
   ./scripts/link_vscode.sh            # Visual Studio Code (~/.vscode/extensions)
   ./scripts/link_vscode.sh cursor     # Or pass a fork: codium, cursor, windsurf, antigravity
   ```
