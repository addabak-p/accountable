# Status

## How to run

1. Install Node.js 24 or later (nodejs.org) and uv (docs.astral.sh/uv).
2. In this folder, run `npm install` once.
3. Run `npm run dev`, then open http://127.0.0.1:5173 in Chrome.

The app keeps its data in `data/accountable.db`. On first start it fills a new database with the sample data.

To start again from the sample data, run `npm run seed` and type `yes` when asked. It replaces every record. `npm run seed -- --yes` skips the question, and `npm run seed:large` loads 5,000 contacts and 2,000 deals for speed testing.

`npm test` runs every test (backend, frontend and end to end) on a database of its own.

## Progress

- 2026-12-13: `docs/intent.md` updated after a second interview: soft delete (nothing is permanently deleted), new delete rules, optional organization on contacts and deals (a deal needs a contact or an organization), an organization timeline, a deal stage history (audit trail), reopening Won/Lost deals, duplicate warnings and owner sign-off.
- 2026-12-13: `docs/spec.md` rewritten to match the updated intent: requirements R1–R53 and the design, with 16 concerns at the top that need a decision.
- 2026-12-14: Concerns 1 and 4–8 decided. Reopening a deal now offers an optional new expected close date (intent and spec updated). Concerns 2, 3 and 9–13 decided too. The funnel gets a one-line caption saying what it counts, and the intent now allows the Won/Lost "Show all" fallback on a slow board. Concerns 14–16 decided: short money is `US$48.5K`, the run steps list the Node.js and uv installs, and the MVP supports Chrome only (Edge and Firefox later, intent updated). All spec concerns are now decided.
- 2026-12-14: Safari added with Edge and Firefox for later. The end-to-end check (criterion 9) is now done first by the agent in a real browser, then by the project owner, who signs off (intent and spec updated).
- 2026-12-14: Security added to `docs/spec.md`: requirements R54–R64 and concerns 17–19, which need a decision.
- 2026-12-14: Concerns 17 and 18 decided, and concern 19 removed: outside access is not allowed in the MVP. Security now has its own section in `docs/spec.md` (section 3, S1–S15): local-only listening, no cross-origin access, a trusted host check (localhost and 127.0.0.1), JSON-only request bodies, http/https-only website links and the database file kept out of git. `npm run seed` asks you to type `yes` first.
- 2026-12-14: Three mockups of the dashboard and pipeline in `docs/mockups/`, each with a Playwright screenshot beside it (1440px wide): A, classic white sidebar (follows spec 2.5); B, dark Midnight rail with a revenue hero and tinted board columns; C, top navigation bar, a stage-flow strip on the dashboard and all six board columns on screen. They share `common.js` (sample data and charts). The pages load the brand fonts from Google Fonts; the app itself will bundle them.
- 2026-12-14: Mockup D chosen as the design (`docs/mockups/d-*`): the rail from B, the dashboard from A plus a search box, and the board from B with A's search and A's Open pipeline and Expected revenue figures. There's one Add deal button at the top of the board. Drag and drop works in mockup D (A–C were static), and it was checked with Playwright: a move between columns, a reopen with its dialog, the Move to… menu and board search, with no console errors. Spec updated (R34, R36, R37, new R54 and R55, sections 2.5 and 2.5a, tests) and intent updated (dashboard search, board search, Add deal at the top of the board).
- 2026-12-14: The project owner approved mockup D as the final design. The greeting line was removed from its dashboard, leaving only the date under the title.
- 2026-12-14: `docs/plan.md` written: the files that will change, nine phases of work (skeleton, data and security, backend API, frontend foundation, tables and pages, pipeline, dashboard, hardening, sign-off), the risks and the tests that prove each requirement. No code yet.
- 2026-12-14: `docs/traceability.md` added: every R, S, concern and success criterion mapped to its phase and proof, with a status column. It showed tests missing from the plan for R26, R34 (rollback), R38, R48, R50, R51, S6, S7, S12 and concern 4, now added to `docs/plan.md`.
- 2026-12-14: Phase 0 (skeleton) done. `npm run dev` starts FastAPI on 127.0.0.1:8000 and Vite on 127.0.0.1:5173 (with the `/api` proxy and the CSP header); the page shows "backend OK". `npm test` runs pytest, Vitest and Playwright (Chrome, own ports 8765/5199 and a temp database).
- 2026-12-15: Phase 1 (data, security, seed) done. `backend/app/db.py` has the five tables with their CHECKs (including R9 on live deals and one link per activity), partial indexes, foreign keys and the live-rows helpers. `security.py` adds the trusted host check (S3) and the origin and JSON-body check (S2, S4). Unexpected errors return a plain 500 and log only the error type and the code location (S9, S12). The access log drops query strings (S12). `seed.py` loads the mockup D sample data relative to today (R52), asks for `yes` (R3), auto-seeds a new database and has `--large` (R53). `e2e/fixtures.ts` resets the test database and fails any spec on a console error or an outside request. 59 pytest tests pass.
- 2026-12-16: Phase 2 (backend services and API) done: every endpoint in spec 2.4, with the rules in `backend/app/services/` and thin routers. One function owns every stage change, so the edit form, board moves, keyboard and Move to… all apply R11 and R13–R16 and write the history row. An unconfirmed reopen gets `409 {"needs_confirmation": "reopen"}`. Board moves take `before_id` (the card above) and `after_id` (the card below), use midpoints and renumber the column when a gap gets too small. Deletes follow R18–R21 in one transaction. API notes for the frontend: money is `value_cents`; on a deal `PUT`, `probability: null` means "follow the stage" (the usual probability on a stage change, otherwise keep it). 203 pytest tests pass, including one that forces a failure mid-delete and checks nothing changed.

## Security notes

- The app listens on 127.0.0.1 only, so other computers can't reach it. Anyone who can use this computer can use the app: there's no sign-in yet (S1).
- Deleted records are soft-deleted, so they stay readable in the database file until purging is added in a later intent (S14).
