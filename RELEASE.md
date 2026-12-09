# Release Process

This extension follows [Semantic Versioning (SemVer)](https://semver.org/). Releases are tagged on GitHub Releases and published from the exact same `.vsix` package to both the Visual Studio Code Marketplace (`@vscode/vsce`) and the [Open VSX Registry](https://open-vsx.org/) (`ovsx`) so Visual Studio Code forks (VSCodium, Cursor, Windsurf, Antigravity) receive identical builds.

## External Pull Requests

1. **Merge Cleanly**: Review and merge external PRs directly into `main` without requiring contributors to edit `CHANGELOG.md` or version fields.
2. **Curate the Release**: Follow up with a release preparation PR that bumps `version` in `package.json` and updates `CHANGELOG.md` (with contributor credit).

## Pre-Release Checklist

1. **Bump version in `package.json`**: Follow SemVer (`patch` for bug fixes/docs, `minor` for new backwards-compatible features, `major` for breaking changes).
2. **Update `CHANGELOG.md`**: Move unreleased entries into a new `## [X.Y.Z] - YYYY-MM-DD` section and update the comparison links at the bottom.
3. **Verify Checks**:
   - Run `npm run check-types`, `npm run package`, and `npm test` cleanly.
   - Package a local `.vsix` (`npm run vsix`) and inspect its contents (`npm run vsix:ls`) to ensure `.vscodeignore` excludes tests, fixtures, `node_modules`, and dev files.
   - Smoke-test the packaged `.vsix` in Visual Studio Code (and an Open VSX-based fork if available) across light, dark, and high-contrast themes.
4. **Publish**:
   - Merge the release PR into `main` to tag `vX.Y.Z` and publish the GitHub Release.
   - Package the release `.vsix` once (`npm run vsix`) and publish that exact `.vsix` to both registries:
     - Visual Studio Code Marketplace: `npx @vscode/vsce publish --packagePath email-X.Y.Z.vsix`
     - Open VSX Registry: `npx ovsx publish email-X.Y.Z.vsix`
