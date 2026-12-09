# Installation

> [!NOTE]
> `vscode-email` is currently in initial development and has not yet been published to the Visual Studio Code Marketplace.

## Visual Studio Code Marketplace *(Coming Soon)*

1. Open Visual Studio Code.
2. Open the Extensions view (`Cmd+Shift+X` on macOS / `Ctrl+Shift+X` on Windows & Linux).
3. Search for **Email Language Support** (`mariozaizar.vscode-email`) and click **Install**.

## Local Development Installation

1. Clone this repository:
   ```bash
   git clone https://github.com/mariozaizar/vscode-email.git
   cd vscode-email
   ```
2. Open the folder in Visual Studio Code and press **`F5`** to launch an Extension Development Host window once the extension scaffold is in place.

## Installing from a `.vsix` Package

Once built with `vsce package`:

```bash
code --install-extension vscode-email-*.vsix
```
