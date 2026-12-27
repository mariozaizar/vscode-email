# Contributing

Thank you for considering contributing to `vscode-email`!

## Development Setup

1. Clone the repository and create a feature branch from `main`:
   ```bash
   git clone https://github.com/mariozaizar/vscode-email.git
   cd vscode-email
   git checkout -b feat/your-change
   ```
2. Install dependencies, build, and run tests:
   ```bash
   npm install
   npm run compile
   npm test
   ```
3. Open the folder in Visual Studio Code and press `F5` to launch an **Extension Development Host** to test changes interactively against `tests/fixtures/emails/` (or run `./scripts/link_vscode.sh`).

## Syncing Test Fixtures

Raw `.eml`, `.msg`, `.mbx`, `.mbox`, and `.mboxz` test fixtures under `tests/fixtures/emails/` are synced from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) releases:

```bash
./scripts/sync_fixtures.sh
```

Do not edit synced fixtures directly in this repository — contribute new or updated fixtures upstream in `mariozaizar/emails`.

## Code of Conduct

This project adheres to the Contributor Covenant Code of Conduct. By participating, you are expected to uphold this code. Please review [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for details.

## AI Contribution Policy

AI-assisted contributions are welcome when backed by human review, local verification, and human communication; unattended automated pull requests are not permitted. See [AI_POLICY.md](AI_POLICY.md) and [AGENTS.md](AGENTS.md) for details.

## Security Vulnerabilities

If you discover a potential security vulnerability, please do not open a public issue. Refer to our [Security Policy](SECURITY.md) for instructions on confidential disclosure.

## Submitting Pull Requests

1. Create a feature branch from `main`.
2. Keep PRs focused on a single change or fix.
3. Add or update tests for any grammar or extension changes.
4. Attach **before / after screenshots** illustrating visual highlighting or UI changes.
5. Include minimal sanitized `.eml` snippets if introducing syntax rules for new email headers or constructs.
6. Follow the [Pull Request Template](.github/PULL_REQUEST_TEMPLATE.md).

## Release Process

For versioning conventions, changelog management, and Visual Studio Code Marketplace publishing, see [RELEASE.md](RELEASE.md).

## References

- [RFC 5322: Internet Message Format](https://datatracker.ietf.org/doc/html/rfc5322)
- [RFC 2045: MIME Part One](https://datatracker.ietf.org/doc/html/rfc2045)
- [RFC 2047: MIME Message Header Extensions for Non-ASCII Text](https://datatracker.ietf.org/doc/html/rfc2047)
- [Visual Studio Code Extension API Documentation](https://code.visualstudio.com/api)
