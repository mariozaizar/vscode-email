# GitHub Copilot Instructions

These instructions guide GitHub Copilot (Workspace, IDE chat, code completion, and PR reviews) for `vscode-email`.

For complete operational details, test commands, and architectural constraints, refer to [AGENTS.md](../AGENTS.md).

## Key Conventions

1. **TextMate Scope Naming**:
   - Follow standard TextMate / Visual Studio Code scope naming conventions (`keyword.other.eml`, `constant.numeric.*`, `markup.underline.link.*`, `comment.block.eml`).
   - Never invent arbitrary top-level scope names; themes rely on standard hierarchical prefixes.

2. **Regex Safety**:
   - Prevent ReDoS by avoiding nested repetition operators (`(a+)+`) or unbounded overlapping alternatives in both TextMate grammars and TypeScript extension code.
   - Prefer non-capturing groups `(?:...)` unless captures are explicitly mapped to scope keys or parsed values.

3. **Code Style & Formatting**:
   - TypeScript, JavaScript, JSON, YAML, and Markdown: 2-space indentation, UTF-8, Unix `LF` line endings.
   - Preserve raw `CRLF`/`LF` bytes inside `tests/fixtures/emails/` (`-text` in `.gitattributes`).

4. **PR & Versioning Guidelines**:
   - Never push commits directly to `main` or merge PRs into `main`; all work must be submitted through a feature branch PR and merged by a human maintainer.
   - Never push to an existing PR branch or edit a PR title/description without explicit maintainer confirmation.
   - Stage SemVer bumps in `package.json` and `CHANGELOG.md` when preparing a release PR.
