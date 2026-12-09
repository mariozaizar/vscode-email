# Accessibility

`vscode-email` is committed to providing an accessible, inclusive experience for all users and contributors, following [GitHub's accessibility best practices](https://accessibility.github.com/) and [WCAG 2.1](https://www.w3.org/TR/WCAG21/) principles wherever applicable to a Visual Studio Code extension.

## Accessibility in Visual Studio Code

- **Color Theme & High-Contrast Independence**: All syntax rules use standard TextMate scope names rather than hardcoded foreground or background colors. Your chosen light, dark, high-contrast, or color-vision-friendly Visual Studio Code theme always controls contrast and legibility.
- **Full Keyboard Operability**: Core navigation, folding, and inspection workflows are designed to work without a pointer:
  - Navigate message structure with **Go to Symbol in Editor** (`Cmd+Shift+O` / `Ctrl+Shift+O`) and **Outline** view.
  - Fold and unfold headers, MIME parts, and Base64 blocks via Visual Studio Code's standard folding shortcuts (`Cmd+Option+[` / `Ctrl+Shift+[`).
  - Toggle reply quoting (`> `) with **Toggle Line Comment** (`Cmd+/` / `Ctrl+/`).
  - Run all decoding, export, and report commands directly from the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`).
- **No Motion or Flashing**: Highlighting is static and hover previews appear only on explicit user interaction, with no animations or auto-refreshing elements.
- **Safe, Readable Hover Content**: Hover previews use Visual Studio Code's `MarkdownString` with untrusted HTML/Markdown safely escaped so content renders cleanly across light, dark, and high-contrast themes.

## Documentation Accessibility

- Repository documentation is written in clean, semantic Markdown with logical heading hierarchies (`#`, `##`, `###`) for screen readers and keyboard navigation.
- Images and SVG assets include descriptive `alt` text.

## Feedback & Reporting Accessibility Issues

If you encounter an accessibility barrier—such as poor contrast in hover popups, missing keyboard alternatives, unclear documentation structure, or missing alt text—please let us know:

- Open an issue using our [Bug report](https://github.com/mariozaizar/vscode-email/issues/new?template=bug_report.yml) or [Feature request](https://github.com/mariozaizar/vscode-email/issues/new?template=feature_request.yml) form.
- Include your operating system, Visual Studio Code version, active color theme, and any assistive technology you use so we can reproduce and address the issue accurately.
