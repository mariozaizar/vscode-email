# Installation

## Visual Studio Code Marketplace & Open VSX

`vscode-email` targets both the Visual Studio Code Marketplace and the [Open VSX Registry](https://open-vsx.org/) (for VSCodium, Cursor, Windsurf, Antigravity, and other Visual Studio Code forks) using the exact same `.vsix` package:

1. Open your editor and go to the Extensions view (`Cmd+Shift+X` on macOS / `Ctrl+Shift+X` on Windows & Linux).
2. Search for **Email** (`mariozaizar.email`) and click **Install**.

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

## Installing from a `.vsix` Package

Build the `.vsix` locally and install it into Visual Studio Code or any compatible fork:

```bash
npm run vsix
code --install-extension email-*.vsix
```
