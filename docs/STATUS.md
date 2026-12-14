No code has been written yet.

- 2026-12-13: `docs/intent.md` updated after a second interview: soft delete (nothing is permanently deleted), new delete rules, optional organization on contacts and deals (a deal needs a contact or an organization), an organization timeline, a deal stage history (audit trail), reopening Won/Lost deals, duplicate warnings and owner sign-off.
- 2026-12-13: `docs/spec.md` rewritten to match the updated intent: requirements R1–R53 and the design, with 16 concerns at the top that need a decision.
- 2026-12-14: Concerns 1 and 4–8 decided. Reopening a deal now offers an optional new expected close date (intent and spec updated). Concerns 2, 3 and 9–13 decided too. The funnel gets a one-line caption saying what it counts, and the intent now allows the Won/Lost "Show all" fallback on a slow board. Concerns 14–16 decided: short money is `US$48.5K`, the run steps list the Node.js and uv installs, and the MVP supports Chrome only (Edge and Firefox later, intent updated). All spec concerns are now decided.
- 2026-12-14: Safari added with Edge and Firefox for later. The end-to-end check (criterion 9) is now done first by the agent in a real browser, then by the project owner, who signs off (intent and spec updated).
- 2026-12-14: Security added to `docs/spec.md`: requirements R54–R64 and concerns 17–19, which need a decision.
- 2026-12-14: Concerns 17 and 18 decided, and concern 19 removed: outside access is not allowed in the MVP. Security now has its own section in `docs/spec.md` (section 3, S1–S15): local-only listening, no cross-origin access, a trusted host check (localhost and 127.0.0.1), JSON-only request bodies, http/https-only website links and the database file kept out of git. `npm run seed` asks you to type `yes` first.

Note on data privacy: deleted records are soft-deleted, so they stay readable in the database file until purging is added in a later intent.
