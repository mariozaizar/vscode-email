# Release Process

This extension follows [Semantic Versioning (SemVer)](https://semver.org/). Releases are tagged on GitHub Releases and published to the Visual Studio Code Marketplace via `@vscode/vsce`.

## External Pull Requests

1. **Merge Cleanly**: Review and merge external PRs directly into `main` without requiring contributors to edit `CHANGELOG.md` or version fields.
2. **Curate the Release**: Follow up with a release preparation PR that bumps `version` in `package.json` and updates `CHANGELOG.md` (with contributor credit).

## Pre-Release Checklist

1. **Bump version in `package.json`**: Follow SemVer (`patch` for bug fixes/docs, `minor` for new backwards-compatible features, `major` for breaking changes).
2. **Update `CHANGELOG.md`**: Move unreleased entries into a new `## [X.Y.Z] - YYYY-MM-DD` section and update the comparison links at the bottom.
3. **Verify Checks**:
   - Run all unit and grammar tests cleanly.
   - Package a local `.vsix` (`npx @vscode/vsce package`) and inspect its contents (`npx @vscode/vsce ls`) to ensure `.vscodeignore` excludes tests, fixtures, and dev files.
   - Smoke-test the packaged extension in VS Code across light, dark, and high-contrast themes.
4. **Publish**:
   - Merge the release PR into `main` to tag `vX.Y.Z` and publish the GitHub Release.
   - Publish to the Visual Studio Marketplace (`npx @vscode/vsce publish`).
