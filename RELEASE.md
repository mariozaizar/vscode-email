# Release Process

This extension follows [Semantic Versioning (SemVer)](https://semver.org/). Releases are built once in GitHub Actions (`.github/workflows/release.yml`), attached as `email-X.Y.Z.vsix` + `SHA256SUMS.txt` on GitHub Releases, and published from that exact same `.vsix` package to both the Visual Studio Code Marketplace (`@vscode/vsce`) and the [Open VSX Registry](https://open-vsx.org/) (`ovsx`) so Visual Studio Code forks (VSCodium, Grok Build, Windsurf, Antigravity) receive identical builds.

## External Pull Requests

1. **Merge Cleanly**: Review and merge external PRs directly into `main` without requiring contributors to edit `CHANGELOG.md` or version fields.
2. **Curate the Release**: Follow up with a release preparation PR that bumps `version` in `package.json` and updates `CHANGELOG.md` (with contributor credit).

## Pre-Release Checklist

1. **Bump version in `package.json`** (and sync `package-lock.json`): Follow SemVer (`patch` for bug fixes/docs, `minor` for new backwards-compatible features, `major` for breaking changes).
2. **Update `CHANGELOG.md`**: Move unreleased entries into a new `## [X.Y.Z] - YYYY-MM-DD` section and update the comparison links at the bottom.
3. **Verify Checks**:
   - Run `npm run check-types`, `npm run package`, and `npm test` cleanly.
   - Package a local `.vsix` (`npm run vsix`) and inspect its contents (`npm run vsix:ls`) to ensure `.vscodeignore` excludes tests, fixtures, `node_modules`, and dev files.
   - Smoke-test the packaged `.vsix` in Visual Studio Code (and an Open VSX-based fork if available) across light, dark, and high-contrast themes.
4. **Publish**:
   - Merge the release PR into `main`. `.github/workflows/release.yml` automatically:
     - Verifies `package.json` matches the newest version in `CHANGELOG.md`, builds, and runs tests.
     - Packages `email-X.Y.Z.vsix` and generates `SHA256SUMS.txt`.
     - Tags `vX.Y.Z` and attaches `email-X.Y.Z.vsix` + `SHA256SUMS.txt` to the GitHub Release.
     - Publishes that exact `.vsix` to the Visual Studio Code Marketplace (when the `VSCE_PAT` repository secret is configured) and to the Open VSX Registry (when the `OVSX_PAT` repository secret is configured).
   - For manual publishing from the downloaded or locally built `.vsix`:
     - Visual Studio Code Marketplace: `npx @vscode/vsce publish --packagePath email-X.Y.Z.vsix`
     - Open VSX Registry: `npx ovsx publish email-X.Y.Z.vsix`
