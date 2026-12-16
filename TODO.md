# TODO

Planned features and upcoming milestones for `vscode-email`. Completed features are listed in **[FEATURES.md](FEATURES.md)**.

## Privacy & Navigation

- [ ] Remove `Subject` matching and exposure from cross-file Workspace Symbols (`Cmd+T` / `Ctrl+T`), limiting cross-file lookup to `Message-ID` only to avoid surfacing potentially sensitive email subjects across workspace searches.
- [ ] Remove full header-block folding, keeping code folding focused on MIME sections, Base64 payloads, and individual MBOX messages.

## Syntax & Embedded Formats

- [ ] Add dedicated scoping and structured highlighting for bounce reports (`message/delivery-status`), including RFC 3464 DSN fields, `Action` keywords (`failed`, `delayed`, `delivered`, `relayed`, `expanded`), type prefixes (`dns;`, `rfc822;`, `smtp;`, `X-*;`), enhanced status codes (`5.1.1`, `4.4.1`), and SMTP reply codes (`550`, `451`, `552`).

## Bugs

- [ ] Prevent `explorer/context` right-click menu from exposing editor-only email actions (`Preview Contents`, `Save Attachment`, `See Delivery Report`, `Anonymize Email Addresses`, `Base64`, `Quoted-Printable`, `Encoded-Words`) when an email tab happens to be active in the background; limit Explorer context menu to `Email ▸ Templates ▸`.
- [ ] Strip the RFC 2231 `charset'lang'` prefix (e.g. `UTF-8''`) from `filename*=` parameters in `Save Attachment`.
- [ ] Fix `toggleHeaderCommentSelection` duplicating surrounding whitespace on whitespace-only selections (`'   '` → `'   ( )   '`).
- [ ] Strip RFC 5322 `(...)` comments before matching `from`/`by`/`with` clauses when parsing `Received:` headers for delivery reports.
