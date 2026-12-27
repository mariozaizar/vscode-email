# AGENTS

This document provides operational context, technical constraints, verification protocols, and contribution rules for AI coding agents (such as GitHub Copilot, Claude Code, Cursor, Windsurf, Aider, Codex, and Antigravity) working in this repository.

## 1. Project Overview

`vscode-email` (**Email**, `mariozaizar.email`) is a Visual Studio Code extension providing syntax highlighting, navigation, hover previews, decoding utilities, and inspection tools for email message formats (`.eml`, `.msg`, `.mbx`, `.mbox`, `.mboxz`).

### Key Components

- **`tests/fixtures/emails/`**: Centralized raw email fixture corpus synced from the `emails/` directory of [`mariozaizar/emails`](https://github.com/mariozaizar/emails) release archives (updated via `.github/workflows/sync-fixtures.yml` or `./scripts/sync_fixtures.sh`).
- **`scripts/sync_fixtures.sh`**: Downloads and SHA-256-verifies release archives from `mariozaizar/emails`.
- **`.github/`**: Issue templates, PR template, Dependabot, CodeQL (`javascript-typescript` & `actions`), and automated fixture-sync workflow.
- **TextMate Grammar & Language Config**: `syntaxes/email.tmLanguage.json` (`scopeName: text.eml`) and `language-configuration.json`.
- **Extension Sources (`src/`)**: `src/extension.ts`, Outline/WorkspaceSymbol/Folding/Hover/Preview providers (`src/providers/`), and commands (`src/commands/`, `src/commentToggle.ts`), consuming shared RFC 5322/MIME/MBOX core logic from [`mariozaizar/email-language-server`](https://github.com/mariozaizar/email-language-server).
- **Tests (`tests/`)**: Node native test suite (`npm test`) covering manifest/packaging (`tests/manifest.test.mjs`), Oniguruma grammar scopes & ReDoS guardrails (`tests/grammar.test.mjs`), and parser/navigation/folding/comment toggling (`tests/navigation.test.mjs`).
- **GitHub Pages Site (`docs/`)**: Zero-dependency promotional landing page (`https://mariozaizar.github.io/vscode-email/`, excluded from `.vsix` packages via `.vscodeignore`).

## 2. Technical Guidelines & Constraints for Agents

### Scope Naming
- Strictly follow standard TextMate / Visual Studio Code scope naming conventions (`keyword.other.eml`, `constant.numeric.ip-address.*`, `comment.block.eml`, `markup.underline.link.*`, `entity.name.tag.header.eml`).
- Do not invent non-standard top-level scopes; Visual Studio Code color themes depend on standard hierarchical scope prefixes across light, dark, and high-contrast themes.

### Regular Expressions & ReDoS Guardrails
- Avoid unbounded quantifier nesting (`(?:a+)+`) or ambiguous overlapping regex branches that can cause catastrophic backtracking in Oniguruma (TextMate grammar) or V8 (TypeScript).
- Prefer non-capturing groups `(?:...)` unless captures are explicitly mapped to scope keys or parsed values.
- Cap header scanning on large `.eml` files so multi-MB Base64 attachments never stall the extension host.

### Security & Escaping
- Always escape untrusted email header values (`Subject`, `From`, `To`, `Received`, etc.) before rendering in Visual Studio Code `MarkdownString` hovers (`isTrusted = false` unless strictly scoped) or generated Markdown/Mermaid reports.
- Never allow raw HTML, tracking-pixel images, or code-fence breakouts (` ``` `) from untrusted email input.

### Whitespace & Formatting
- **TypeScript, JavaScript, JSON, YAML, Markdown, Shell**: 2-space indentation, UTF-8, Unix `LF` line endings (enforced by `.editorconfig` and `.gitattributes`).
- **Markdown**: Do not add horizontal rules (`---`) between sections, since GitHub renders headings with a bottom line automatically.
- **Synced `.eml` fixtures (`tests/fixtures/emails/**`)**: Preserve exact raw bytes including `CRLF` line endings (`-text` in `.gitattributes`). Never edit synced fixtures directly; contribute fixture changes upstream to [`mariozaizar/emails`](https://github.com/mariozaizar/emails).

## 3. Pull Request & Contribution Rules

- **AI Contribution Policy**: All AI-assisted contributions must follow [AI_POLICY.md](AI_POLICY.md) (human accountability, local verification, human communication, and no unattended bot submissions).
- **Branch Protection & Direct Pushes**: AI agents must **never** push commits directly to the default branch (`main`). All work must be developed on a dedicated feature or topic branch and submitted via a Pull Request.
- **No Auto-Push / No Auto-PR Edits**: Always ask for explicit maintainer confirmation before pushing to an existing PR branch or modifying an existing PR's title or description.
- **No Self-Merging**: AI agents must **never** merge Pull Requests into `main`. PR reviews, approvals, and merging are strictly reserved for human maintainers.
- **Focused Scope**: Keep changes focused on a single feature, scope fix, or enhancement.
- **Changelog & Release Preparation**:
  - Follow [Semantic Versioning](https://semver.org/) and [Keep a Changelog](https://keepachangelog.com/) conventions in `CHANGELOG.md` (with `YYYY-MM-DD` dates and comparison links at the bottom).
- **Security**: Never file public issues or PRs for security vulnerabilities or ReDoS exploits. Refer to `SECURITY.md` for private disclosure via GitHub Security Advisories.
