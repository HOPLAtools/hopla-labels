# Changelog

## 1.1.0 — 2026-08-18

`getEsnText` — the single token printed on a physical label — treats `blacklistStatus` and
`financed` as the caller's two SOURCES rather than two different questions.

- **A blacklist or block word now disqualifies from EITHER field.** `isStolen` already read both;
  `isBlacked` read only `blacklistStatus`, so a handset carrying `clean` + `Blacklisted` printed
  **CLN** — a clean sticker on a device the vendor reports stolen. Found on a live device.
- Exported as a MINOR: 1.0.1 shipped a new public export and changed output cells as a patch,
  which is how a consumer could inherit a sticker change without review. This one says so.

## 1.0.1 — 2026-08-18

First tests for `getEsnText` (it had none, which is how all three of these survived a release):

- `'unknown'` printed **BLK**, because `isBlacked` was "anything that is not the word clean". An
  ambiguous vendor answer was rendered as a theft accusation. Now a positive match.
- The **FIN** branch tested `fin === "true"` against a producer that emits `'financed'`, so it had
  never once rendered.
- A financed handset that happened to be network-unlocked printed **CLN**: the unlocked-and-clean
  shortcut sat above the debt check and hid it.
- `getEsnText` is now exported so consumers can test their own token contract.

## 1.0.0

Initial release — CODE128 barcode + pdf-lib label generator.
