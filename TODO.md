# TODO

Planned features and upcoming milestones for `vscode-email`. Completed features are listed in **[FEATURES.md](FEATURES.md)**. Core parser, folding, attachment extraction, and delivery-report items are tracked upstream in [`mariozaizar/email-language-server/TODO.md`](https://github.com/mariozaizar/email-language-server/blob/main/TODO.md).

## Privacy & Navigation

- [ ] Remove `Subject` matching and exposure from cross-file Workspace Symbols (`Cmd+T` / `Ctrl+T`), limiting cross-file lookup to `Message-ID` only to avoid surfacing potentially sensitive email subjects across workspace searches.

## Syntax & Embedded Formats

- [ ] Add dedicated scoping and structured highlighting for bounce reports (`message/delivery-status`), including RFC 3464 DSN fields, `Action` keywords (`failed`, `delayed`, `delivered`, `relayed`, `expanded`), type prefixes (`dns;`, `rfc822;`, `smtp;`, `X-*;`), enhanced status codes (`5.1.1`, `4.4.1`), and SMTP reply codes (`550`, `451`, `552`).

## Bugs

- [ ] Prevent `explorer/context` right-click menu from exposing editor-only email actions (`Preview Contents`, `Save Attachment`, `See Delivery Report`, `Anonymize Email Addresses`, `Base64`, `Quoted-Printable`, `Encoded-Words`) when an email tab happens to be active in the background; limit Explorer context menu to `Email ▸ Templates ▸`.
- [ ] Fix `toggleHeaderCommentSelection` duplicating surrounding whitespace on whitespace-only selections (`'   '` → `'   ( )   '`).
