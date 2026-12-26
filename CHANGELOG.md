# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.1] - 2026-12-26

### Added
- **Automated `email-language-server` Sync Workflow (`.github/workflows/sync-email-language-server.yml`)**: Checks weekly (and via manual dispatch) for new releases of [`mariozaizar/email-language-server`](https://github.com/mariozaizar/email-language-server), verifies the release tarball SHA-256 checksum, updates `package.json` and `package-lock.json`, runs tests and packaging, and opens or updates a Pull Request.

### Changed
- **Shared Core Engine (`email-language-server@0.4.1`)**: Bumped bundled `email-language-server` from `v0.2.0` to `v0.4.1`, bringing extended Base64 image format notices (`WebP`, `BMP`, `ICO`, `SVG`) and configurable inline image hover options.

## [1.2.0] - 2026-12-25

### Added
- **Bounce Report (`message/delivery-status`) Syntax Highlighting**: Added dedicated RFC 3464 Delivery Status Notification (DSN) scoping in `syntaxes/email.tmLanguage.json` for DSN fields (`Reporting-MTA`, `Final-Recipient`, `Action`, `Status`, `Diagnostic-Code`, `Remote-MTA`, `Arrival-Date`, `Last-Attempt-Date`, `Will-Retry-Until`, and `X-*` fields), `Action` keywords (`failed`, `delayed`, `delivered`, `relayed`, `expanded`), type prefixes (`dns;`, `rfc822;`, `smtp;`, `X-*;`), enhanced status codes (`5.1.1`, `4.4.1`, `2.0.0`), and SMTP reply codes (`550`, `451`, `552`, `250`).

### Changed
- **Workspace Symbols Privacy**: Restricted cross-file Workspace Symbols (`Cmd+T` / `Ctrl+T`) to match and display `Message-ID` only, removing `Subject` matching and exposure.

### Removed
- **Removed `TODO.md`**: Retired `TODO.md` in favor of GitHub Issues (shared core engine items moved to `mariozaizar/email-language-server`).

### Fixed
- **Explorer Context Menu Scope**: Dedicated `email.explorerSubmenu` for `explorer/context` so right-clicking in Explorer only shows `Email ▸ Templates ▸` instead of exposing editor-only actions when an email tab is active in the background.
- **Header Comment Selection Bug**: Fixed `toggleHeaderCommentSelection` duplicating surrounding whitespace on whitespace-only selections (`'   '` now produces `'   ( )'` instead of `'   ( )   '`).

## [1.1.0] - 2026-12-25

### Added
- **RFC 2047 Encoded-Word Hover Previews**: Hovering over `=?charset?B/Q?...?=` encoded-word runs now displays the decoded Unicode text along with charset and encoding metadata (`email.hover.enabled`).
- **Base64 Image Dimensions & Size Formatting**: Base64 image hovers now display PNG, JPEG, and GIF pixel dimensions (`width×height px`) and human-readable byte sizes (`KB`/`MB`).

### Changed
- **Shared Core Engine (`email-language-server@0.2.0`)**: Replaced the duplicated TypeScript core modules (`emailParser.ts`, `emailTransforms.ts`, `anonymizer.ts`, `deliveryReport.ts`, `hoverHelpers.ts`, and `previewHtml.ts`, plus `formatRfc5322Date`) with the bundled ESM library from [`mariozaizar/email-language-server`](https://github.com/mariozaizar/email-language-server), keeping zero runtime dependencies in the packaged `.vsix` while preserving native VS Code Webview, Save dialog, untitled report buffer, and multi-cursor UX.
- Inherited stricter linear-time ReDoS-safe email address and forwarded-header regular expressions from `email-language-server`.

## [1.0.3] - 2026-12-23

### Added
- Added a single-page GitHub Pages promotional website in `docs/` (`index.html`, `styles.css`, `theme.js`, `.nojekyll`, and `docs/images/`) featuring a top navigation bar, hero install CTAs and copyable CLI snippet with theme-switching editor screenshots, `app.png` badge overlay, and a full-resolution lightbox modal, an 8-card feature highlight grid linking to `FEATURES.md`, Visual Studio Code brand accent tokens, and footer links ([#18](https://github.com/mariozaizar/vscode-email/pull/18), [#20](https://github.com/mariozaizar/vscode-email/pull/20), [#21](https://github.com/mariozaizar/vscode-email/pull/21), [#22](https://github.com/mariozaizar/vscode-email/pull/22)).

### Changed
- Consolidated all image assets under `docs/images/` (removing the duplicate top-level `images/` directory), updated `package.json` (`icon` and `homepage`), `.vscodeignore`, `tests/manifest.test.mjs`, `README.md`, and `AGENTS.md` ([#22](https://github.com/mariozaizar/vscode-email/pull/22)).
- Removed Marketplace/Open VSX badges and author attribution suffix from `README.md`, updated `docs/images/social.png` to say "for VS Code and Open VSX" with brand colors, replaced `docs/images/{light,dark}.png` with the raw editor screenshots, updated the site top-nav brand name to `vscode-email`, and replaced `Cursor` with `Grok Build` across docs and site assets ([#19](https://github.com/mariozaizar/vscode-email/pull/19), [#22](https://github.com/mariozaizar/vscode-email/pull/22)).

## [1.0.2] - 2026-12-10

### Changed
- Updated `README.md` and `INSTALL.md` with live Visual Studio Code Marketplace and Open VSX Registry badges, links, and `code --install-extension mariozaizar.email` install instructions.

## [1.0.1] - 2026-12-10

### Changed
- Updated Marketplace `displayName` to `Email Toolkit` to avoid a name collision with an existing Visual Studio Code Marketplace extension.

## [1.0.0] - 2026-12-10

### Changed
- First stable release (`v1.0.0`) published to GitHub Releases, Visual Studio Code Marketplace, and Open VSX Registry (`email-1.0.0.vsix`) ([#12](https://github.com/mariozaizar/vscode-email/pull/12)).
- Cleared completed launch items from `TODO.md` ([#12](https://github.com/mariozaizar/vscode-email/pull/12)).

## [0.5.0] - 2026-12-10

### Added
- Added live HTML email preview pane (`Email > Preview Contents` / editor title preview button) rendering sanitized HTML or plain-text bodies with inline `cid:` images, attachment badges, strict CSP blocking scripts and external images by default, and an opt-in `email.preview.allowRemoteImages` setting (`src/previewHtml.ts`, `src/providers/previewPanel.ts`) ([#11](https://github.com/mariozaizar/vscode-email/pull/11)).
- Added hover provider (`src/providers/hoverProvider.ts`, `src/hoverHelpers.ts`) showing local time + relative time on `Date:`, `Received:`, and MBOX timestamps, plus decoded text previews (first 100 lines) and inline PNG/JPEG/GIF image previews on Base64 blocks, controlled by the `email.hover.enabled` setting (default `true`) ([#11](https://github.com/mariozaizar/vscode-email/pull/11)).
- Added unit tests (`tests/previews.test.mjs`) covering HTML sanitization, `cid:` image resolution, CSP enforcement, timestamp hovers, and Base64 text/image hovers ([#11](https://github.com/mariozaizar/vscode-email/pull/11)).

### Changed
- Reorganized the right-click **`Email ▸`** menu into `Preview Contents`, primary actions (`Save Attachment`, `See Delivery Report`, `Anonymize Email Addresses`), transform submenus (`Base64`, `Quoted-Printable`, `Encoded-Words`), and `Templates` (`New Plain-Text Email`, `New HTML Email`, `New Multipart Email`) ([#11](https://github.com/mariozaizar/vscode-email/pull/11)).
- Renamed `images/vscode-dark.png` and `images/vscode-light.png` to `images/dark.png` and `images/light.png`, updated `README.md` to reference raw GitHub URLs (`raw.githubusercontent.com`) so images render reliably in VS Code / Marketplace / Open VSX, and excluded `images/social.png`, `images/dark.png`, and `images/light.png` from `.vsix` packages via `.vscodeignore` ([#11](https://github.com/mariozaizar/vscode-email/pull/11)).

## [0.4.0] - 2026-12-10

### Added
- Added Base64, Quoted-Printable, and RFC 2047 Encoded-Words in-place transform commands (`Email > Base64 > Decode`, `Email > Base64 > Encode`, `Email > Quoted-Printable > Decode`, `Email > Quoted-Printable > Encode`, `Email > Encoded-Words > Decode`) with binary payload safeguards and charset-aware decoding (`src/emailTransforms.ts`, `src/commands/emailCommands.ts`) ([#10](https://github.com/mariozaizar/vscode-email/pull/10)).
- Added `Email > Export Attachment To File` supporting Base64, Quoted-Printable, and raw text MIME attachments with sanitized filenames ([#10](https://github.com/mariozaizar/vscode-email/pull/10)).
- Added `Email > Generate Delivery Report` *(experimental)* opening `email-delivery-report.md` beside the editor with an `eml` header block, `Sender`/`Relay`/`Recipient` table, Mermaid `pie` chart, and horizontal `flowchart LR` diagram (`src/deliveryReport.ts`) ([#10](https://github.com/mariozaizar/vscode-email/pull/10)).
- Added `Email > Anonymize Emails and Names` *(experimental)* with 2-pass identity-based anonymization across headers and body mentions, preserving system roles, ID headers, MIME boundaries, and Base64 blocks (`src/anonymizer.ts`) ([#10](https://github.com/mariozaizar/vscode-email/pull/10)).
- Organized editor context actions into nested `Email ▸` submenus (`Base64`, `Quoted-Printable`, `Encoded-Words`) and gated editor-only commands in `commandPalette` to `editorLangId == email` ([#10](https://github.com/mariozaizar/vscode-email/pull/10)).
- Added unit tests (`tests/commands.test.mjs`) covering all 8 commands, binary safeguards, multi-charset decoding, attachment extraction, Mermaid/Markdown escaping, and 2-pass anonymization ([#10](https://github.com/mariozaizar/vscode-email/pull/10)).

## [0.3.0] - 2026-12-09

### Added
- Added linear-time email structure parser (`src/emailParser.ts`) supporting RFC 5322 headers, folded continuations, nested MIME multipart trees, embedded `message/rfc822` messages, Base64 payload blocks, and multi-message MBOX files ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).
- Added Document Symbols / Outline (`Cmd+Shift+O` / `Ctrl+Shift+O`) with a `Header Section` anchor, separate `Message-ID: <id>` entry, single-part bodies, nested MIME parts, embedded `message/rfc822` children, and attachments (`src/providers/symbolProvider.ts`) ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).
- Added cross-file `Message-ID` lookup (`Cmd+T` / `Ctrl+T`) via `WorkspaceSymbolProvider` with bounded header-only scanning (`src/providers/symbolProvider.ts`) ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).
- Added Folding Range Provider (`src/providers/foldingProvider.ts`) for header blocks, MIME multipart sections, Base64 payloads, and MBOX messages ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).
- Added context-aware comment toggling on `Cmd+/` / `Ctrl+/` (silent editor behavior): toggles RFC 5322 `( ... )` comments in header blocks and `> ` reply quotes in message bodies (`src/commentToggle.ts`, `src/commands/toggleComment.ts`) ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).
- Added email authoring Command Palette and right-click `Email` context submenu commands (`Email: New Plain-Text Email`, `Email: New HTML Email`, `Email: New Multipart Email` with proper `multipart/mixed` → `multipart/alternative` + attachment structure) opening untitled `.eml` tabs with prefilled filenames (`plain.eml`, `html.eml`, `multipart.eml`), live RFC 5322 `Date` / `Message-ID` headers, and interactive tabstops ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).
- Added unit tests (`tests/navigation.test.mjs`) and manifest checks covering parsing, outline symbols, folding, `Message-ID` extraction, comment toggling, authoring commands, and provider registration ([#8](https://github.com/mariozaizar/vscode-email/pull/8)).

## [0.2.0] - 2026-12-09

### Added
- Added complete TextMate grammar (`syntaxes/email.tmLanguage.json`, scope `text.eml`) registered in `package.json` with embedded language mappings (`html`, `xml`, `json`, `diff`) ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Highlighted RFC 5322 core headers (`From`, `To`, `Cc`, `Bcc`, `Subject`, `Date`, `Message-ID`, `In-Reply-To`, `References`), folded multiline continuations, display names, nested header comments, and null sender bounce paths (`<>`) ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Highlighted authentication & security headers (`DKIM-Signature`, `ARC-*`, `Authentication-Results`, `Received-SPF`) and custom `X-*` headers ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Highlighted RFC 5321 `Received:` delivery traces (hostnames, IPv4/IPv6, `[IPv6:...]`, TLS comments and cipher suites, protocols, queue IDs, and timestamps) ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Highlighted RFC 2047 encoded-words (`=?charset[*lang]?B|Q?encoded-text?=`) across international charsets, including invalid unclosed/whitespace flagging ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Added MIME multipart and nested multipart boundary tracking with embedded language routing for `text/html`, `text/x-amp-html`, `text/xml`, `text/calendar` (iCalendar), `application/json`, `text/x-diff`, `message/rfc822`, and `message/delivery-status` ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Added transfer encoding scoping (`base64`, image Base64, `quoted-printable`), quoted reply lines (`> `), and MBOX `From ` envelope separators ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Added `vscode-textmate` + `vscode-oniguruma` grammar test suite (`tests/grammar.test.mjs`) validating scopes, all 32 fixtures in `tests/fixtures/emails/`, and linear-time ReDoS performance guardrails ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).
- Added dark and light Visual Studio Code theme screenshots (`images/vscode-dark.png`, `images/vscode-light.png`) to `README.md` ([#7](https://github.com/mariozaizar/vscode-email/pull/7)).

## [0.1.3] - 2026-12-09

### Added
- Updated `.github/workflows/release.yml` to validate version parity, build and test, package `email-X.Y.Z.vsix` + `SHA256SUMS.txt`, attach them to each GitHub Release, and publish that exact `.vsix` to Visual Studio Code Marketplace / Open VSX when `VSCE_PAT` / `OVSX_PAT` secrets are configured.

### Changed
- Updated `INSTALL.md`, `RELEASE.md`, and `FEATURES.md` to document installing pre-built `.vsix` releases directly from GitHub Releases.

## [0.1.2] - 2026-12-09

### Security
- Overrode transitive `minimatch` to `^11.0.12` in `package.json` (`overrides`), resolving Dependabot alerts #1 (`GHSA-g3hv-75wg-m249`) and #3 (`GHSA-c859-jr93-m5j4`) ([#5](https://github.com/mariozaizar/vscode-email/pull/5)).

## [0.1.1] - 2026-12-09

### Security
- Upgraded `@vscode/vsce` to `^4.1.1` and `ovsx` to `^1.4.0` (updating CI Node matrix to `22` / `24`), eliminating the transitive `glob@13.0.7` dependency flagged by Dependabot alerts #2 (`GHSA-qxr8-q827-836c`) and #4 (`GHSA-c6wh-w8c3-cv3g`) ([#4](https://github.com/mariozaizar/vscode-email/pull/4)).

## [0.1.0] - 2026-12-09

### Added
- Initialized Visual Studio Code extension scaffold (`package.json`, `tsconfig.json`, `esbuild.mjs`, `src/extension.ts`) configured for identical `.vsix` publishing to both Visual Studio Code Marketplace (`@vscode/vsce`) and Open VSX (`ovsx`) ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).
- Registered the `email` language for `.eml`, `.msg`, `.mbx`, `.mbox`, and `.mboxz`, including `firstLine` Maildir/MBOX header detection ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).
- Added `language-configuration.json` with reply-quote line comment toggling (`>`), RFC 5322 header block comments (`( ... )`), bracket matching, and auto-closing/surrounding pairs ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).
- Added `.vscode/launch.json`, `.vscode/tasks.json`, and `scripts/link_vscode.sh` (defaulting to Visual Studio Code, with optional target selection for VSCodium, Cursor, Windsurf, or Antigravity) for local Extension Development Host debugging ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).
- Added `images/icon.png` (`256×256` transparent rounded PNG extension icon) and Marketplace `galleryBanner` configuration ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).
- Added Node native test suite (`tests/manifest.test.mjs`) and `.github/workflows/ci.yml` covering type-checking, production bundling, unit tests, and `.vsix` package verification ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).

### Changed
- Updated `.github/social.png` with matching rounded cyan-to-amber border styling ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).
- Standardized references to `Visual Studio Code` and updated `.vscodeignore`, `TODO.md`, `FEATURES.md`, `INSTALL.md`, `RELEASE.md`, and `README.md` for Milestone 1 and Open VSX publishing ([#3](https://github.com/mariozaizar/vscode-email/pull/3)).

## [0.0.2] - 2026-12-09

### Added
- Added `.github/social.png` (`1280×640` GitHub social preview banner) and embedded it in `README.md` ([#2](https://github.com/mariozaizar/vscode-email/pull/2)).

### Changed
- Updated `TODO.md` with `firstLine` extensionless Maildir detection, cross-file `Message-ID` lookup, header comment toggling, and experimental command tracking ([#2](https://github.com/mariozaizar/vscode-email/pull/2)).

## [0.0.1] - 2026-12-09

### Added
- Initial repository scaffolding: `.editorconfig`, `.gitattributes`, `.gitignore`, and `.vscodeignore`.
- GitHub configuration: `CODEOWNERS`, `FUNDING.yml`, Dependabot (`github-actions` and `npm`), issue templates, PR template, Copilot instructions, CodeQL workflow, automated fixture sync workflow, and automated release workflow.
- Documentation and community policies: `README.md`, `FEATURES.md`, `TODO.md`, `INSTALL.md`, `CONTRIBUTING.md`, `RELEASE.md`, `AGENTS.md`, `ACCESSIBILITY.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, and `LICENSE.md`.
- Synced 32 verified email test fixtures from `mariozaizar/emails@v1.2.0` into `tests/fixtures/emails/` via `scripts/sync_fixtures.sh`.

[Unreleased]: https://github.com/mariozaizar/vscode-email/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/mariozaizar/vscode-email/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/mariozaizar/vscode-email/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/mariozaizar/vscode-email/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/mariozaizar/vscode-email/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/mariozaizar/vscode-email/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/mariozaizar/vscode-email/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/mariozaizar/vscode-email/compare/v0.5.0...v1.0.0
[0.5.0]: https://github.com/mariozaizar/vscode-email/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mariozaizar/vscode-email/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/mariozaizar/vscode-email/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/mariozaizar/vscode-email/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/mariozaizar/vscode-email/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/mariozaizar/vscode-email/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/mariozaizar/vscode-email/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/mariozaizar/vscode-email/compare/v0.0.2...v0.1.0
[0.0.2]: https://github.com/mariozaizar/vscode-email/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/mariozaizar/vscode-email/releases/tag/v0.0.1
