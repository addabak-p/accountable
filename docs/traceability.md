# Traceability: spec to plan to proof

Every ID in `docs/spec.md` and every success criterion in `docs/intent.md`, with the phase in `docs/plan.md` that builds it and the test that proves it. Phases: P0 skeleton, P1 data/security/seed, P2 backend API, P3 frontend foundation, P4 tables/forms/pages, P5 pipeline, P6 dashboard, P7 hardening, P8 sign-off.

Test locations: backend `backend/tests/`, frontend Vitest next to the source, e2e `e2e/`. "Checklist" means the criterion 9 checklist in `docs/STATUS.md`, run in P8.

When a requirement is built or its test passes, update the Status column (`planned` → `built` → `proven`).

## Requirements (R)

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| R1 | `npm run dev` on Mac/Linux/Windows, opens on dashboard, offline | P0 | `c1-start.spec.ts`; checklist | proven |
| R2 | One SQLite file, changes survive refresh and restart | P1, P2 | `c2-crud.spec.ts` (refresh + restart) | proven |
| R3 | `npm run seed` with `yes` prompt, `--yes`, auto-seed new DB | P1 | `test_seed.py`; `c2-crud.spec.ts` (reset) | proven |
| R4 | Tests use their own DB | P0 | `conftest.py`, `e2e/fixtures.ts` use temp `ACCOUNTABLE_DB`; `test_seed.py` asserts `data/` untouched | proven |
| R5 | Light mode, 1280px+, works at 1024px | P3 | checklist (screenshots at 1440 and 1024) | proven |
| R6 | Current desktop Chrome | P0 | all e2e run with Chrome channel (`playwright.config.ts`) | proven |
| R7 | Search/sort < 100 ms, board < 1 s, smooth drag at 5k/2k | P5, P7 | `c8-speed.spec.ts` | proven |
| R8 | Required fields checked in form and API, message by field | P2, P4 | `test_validation.py`; form tests | proven |
| R9 | Deal needs organization or main contact | P1, P2, P4 | `test_deals.py`; `DealForm.test.tsx` | proven |
| R10 | Duplicate email / org name warns, can still save | P2, P4 | `test_organizations.py`, `test_contacts.py`; `c2-crud.spec.ts` | proven |
| R11 | Stage probabilities, reset on stage change, manual kept | P2, P5 | `test_deals.py`; `c4-pipeline-drag.spec.ts` | proven |
| R12 | Late rule | P3 | `late.test.ts`; `c4-pipeline-drag.spec.ts` | proven |
| R13 | Won/Lost sets close date to today | P2 | `test_deals.py`; `c4-pipeline-drag.spec.ts` | proven |
| R14 | Stage history on every change, create row, no edit/delete | P2, P4 | `test_deals.py`, `test_board_move.py` | proven |
| R15 | Reopen dialog, optional new date, `409` if unconfirmed | P2, P4, P5 | `test_deals.py`; `ReopenDialog.test.tsx`; `c4-pipeline-keyboard.spec.ts`, `c4-pipeline-drag.spec.ts` | proven |
| R16 | Won ↔ Lost is not a reopen | P2 | `test_deals.py` | proven |
| R17 | Every delete asks first | P4 | `c2-deletes.spec.ts` | proven |
| R18 | Organization delete rules | P2, P4 | `test_deletes.py`; `c2-deletes.spec.ts` | proven |
| R19 | Contact delete rules | P2, P4 | `test_deletes.py`; `c2-deletes.spec.ts` | proven |
| R20 | Deal delete rules | P2, P4 | `test_deletes.py`; `c2-deletes.spec.ts` | proven |
| R21 | Activity delete with short confirm | P2, P4 | `test_deletes.py`; `c5-timeline.spec.ts` | proven |
| R22 | Deletes in one transaction | P2 | `test_deletes.py` (forced failure mid-delete) | proven |
| R23 | Table search, sort, Add, Edit, Delete | P3, P4 | `c2-crud.spec.ts` | proven |
| R24 | Row click opens record page | P4 | `c3-links.spec.ts` | proven |
| R25 | Contacts status filter | P2, P4 | `test_contacts.py`; `c3-links.spec.ts` | proven |
| R26 | Late badge in Deals table | P4 | `c2-crud.spec.ts` | proven |
| R27 | Table columns, "None" for empty links | P4 | `c2-crud.spec.ts`; checklist | proven |
| R28 | Organization page and timeline | P2, P4 | `test_timelines.py`; `c3-links.spec.ts` | proven |
| R29 | Contact page and timeline | P2, P4 | `test_timelines.py`; `c3-links.spec.ts` | proven |
| R30 | Deal page, stage control, history table | P4 | `test_timelines.py`; `c5-timeline.spec.ts` | proven |
| R31 | Log, edit, delete, mark done activities | P2, P4 | `c5-timeline.spec.ts` | proven |
| R32 | Six columns in order | P5 | `c4-pipeline-drag.spec.ts` | proven |
| R33 | Card content | P5 | `c4-pipeline-drag.spec.ts`; checklist | proven |
| R34 | Real-mouse drag, kept position, optimistic with rollback | P5 | `c4-pipeline-drag.spec.ts` (incl. failed save rolls back) | proven |
| R35 | Keyboard move and Move to… menu | P5 | `c4-pipeline-keyboard.spec.ts` | proven |
| R36 | Board and column totals update on move | P5 | `boardTotals.test.ts`; `c4-pipeline-drag.spec.ts` | proven |
| R37 | One Add deal button, stage chosen, card at top | P5 | `c4-pipeline-drag.spec.ts` | proven |
| R38 | Card click opens deal page | P5 | `c4-pipeline-drag.spec.ts` | proven |
| R39 | KPI tiles | P2, P6 | `test_dashboard.py`; `c6-dashboard.spec.ts` | proven |
| R40 | Revenue line chart, 12 months | P2, P6 | `test_dashboard.py`; `c6-dashboard.spec.ts` | proven |
| R41 | Deals-won bar chart, 12 months | P2, P6 | `test_dashboard.py`; `c6-dashboard.spec.ts` | proven |
| R42 | Funnel from stage history, with caption | P2, P6 | `test_dashboard.py`; `c6-dashboard.spec.ts` | proven |
| R43 | Stacked pipeline bar linking to board | P6 | `c6-dashboard.spec.ts` | proven |
| R44 | Overdue and upcoming follow-ups, Mark done | P2, P6 | `test_dashboard.py`; `followups.test.ts`; `c5-timeline.spec.ts`; `c6-dashboard.spec.ts` | proven |
| R45 | Recent activity, latest 10 | P2, P6 | `test_dashboard.py`; `c6-dashboard.spec.ts` | proven |
| R46 | Figures from current, non-deleted data | P2, P6 | `test_soft_delete_reads.py`; `c6-dashboard.spec.ts` | proven |
| R47 | Full keyboard use, visible focus | P3, P7 | `c4-pipeline-keyboard.spec.ts`; `keyboard.spec.ts` (P7 walk-through); checklist | proven |
| R48 | Visible labels, errors linked to fields | P3, P4 | form tests (label and `aria-describedby`) | proven |
| R49 | Contrast 4.5:1 / 3:1 | P3, P7 | `contrast.test.ts` (every text, fill, mark and ring pairing); recorded in `STATUS.md` | proven |
| R50 | Dialog focus trap, Escape, focus return | P3 | `Dialog.test.tsx`; `ReopenDialog.test.tsx` | proven |
| R51 | Chart summaries and "Show as table" | P6 | `dashboard.test.ts`; `c6-dashboard.spec.ts` | proven |
| R52 | Sample data contents, relative dates | P1 | `test_seed.py` | proven |
| R53 | `npm run seed:large` | P1 | `test_seed.py`; used by `c8-speed.spec.ts` | proven |
| R54 | Dashboard search | P6 | `dashboard.test.ts`; `c6-dashboard.spec.ts` | proven |
| R55 | Board search with "n of m" | P5 | `boardTotals.test.ts`; `c4-board-search.spec.ts` | proven |

## Security (S)

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| S1 | Listen on `127.0.0.1` only | P0 | P8 check from another computer; `STATUS.md` note | built |
| S2 | No CORS, foreign `Origin` → `403` | P1 | `test_security.py` | proven |
| S3 | Trusted host → `400` | P1 | `test_security.py` | proven |
| S4 | JSON bodies only → `415` | P1 | `test_security.py` | proven |
| S5 | Website http/https only | P2, P3, P4 | `test_validation.py`; `safeHref.test.ts`; `security.spec.ts` | proven |
| S6 | No unsafe HTML, CSP header | P0, P3, P7 | `security.spec.ts` (CSP, and no `dangerouslySetInnerHTML`/`innerHTML` in `frontend/src`) | proven |
| S7 | SQLAlchemy Core with bound parameters, no raw SQL | P1, P2 | `test_security.py` scans `backend/app` for `text(` and `exec_driver_sql` | proven |
| S8 | Pydantic lengths, ranges, unknown fields | P2 | `test_validation.py` | proven |
| S9 | Errors don't leak details | P1 | `test_security.py` | proven |
| S10 | DB file git-ignored | P0 | P8 `git check-ignore data/accountable.db` | proven |
| S11 | No internet traffic | P3, P7 | outside-request watcher in `e2e/fixtures.ts` (every spec) | proven |
| S12 | Logs hold no record contents | P2 | `test_security.py` (captured logs after CRUD contain no names, emails or notes) | proven |
| S13 | No secrets, `.env` ignored | P0 | P8 `git check-ignore .env` | proven |
| S14 | Deleted data on disk noted | P8 | note in `STATUS.md` (already present) | proven |
| S15 | Pinned versions, audits clean or noted | P0, P7 | `npm audit`, `uvx pip-audit` results in `STATUS.md` | proven |

## Concerns (decisions)

| # | Decision | Carried by | Phase | Proof |
|---|---|---|---|---|
| 1 | Reopen asks for optional new close date; "No close date" label | R15, R33 | P2, P4, P5 | `test_deals.py`; `c4-pipeline-keyboard.spec.ts` |
| 2 | Organization timeline contents | R28 | P2 | `test_timelines.py` |
| 3 | Deleted contact's kept activities in dashboard and org timeline | R19, R44 | P2, P6 | `test_timelines.py`, `test_dashboard.py` |
| 4 | Contact picker lists the organization's contacts first | R9 | P4 | `DealForm.test.tsx` |
| 5 | Creating a deal writes a history row | R14 | P2 | `test_deals.py` |
| 6 | Duplicate matching rules | R10 | P2 | `test_organizations.py`, `test_contacts.py` |
| 7 | One live-rows helper per table, partial indexes | R46 | P1, P2 | `test_soft_delete_reads.py` |
| 8 | Stage colors | — | P3 | checklist (compare with mockup D) |
| 9 | Fonts bundled with `@fontsource` | S11 | P3 | outside-request watcher |
| 10 | Darker Sea Green and Marigold text shades | R49 | P3, P7 | P7 contrast check |
| 11 | Virtualized columns, Won/Lost fallback | R7 | P5 | `c8-speed.spec.ts` |
| 12 | Funnel counts from stage history | R42 | P2 | `test_dashboard.py` |
| 13 | Deal activities follow the current main contact | R29 | P2 | `test_timelines.py` |
| 14 | `US$48,500`, short `US$48.5K` | — | P3 | `format.test.ts` |
| 15 | Install steps in `STATUS.md` | C1 | P8 | checklist |
| 16 | Chrome only | R6 | P0 | `playwright.config.ts` |
| 17 | Deleted data on disk accepted | S14 | P8 | `STATUS.md` note |
| 18 | Seed asks for `yes` | R3 | P1 | `test_seed.py` |

## Success criteria (intent)

| # | Criterion | Phase | Proof |
|---|---|---|---|
| C1 | Non-technical start, lands on dashboard with sample data | P0, P1, P8 | `c1-start.spec.ts`; checklist |
| C2 | CRUD, search, sort, persistence, required fields, duplicates, deletes, reset | P2, P4 | `c2-crud.spec.ts`, `c2-deletes.spec.ts` |
| C3 | Status filter, linked records on pages | P4 | `c3-links.spec.ts` |
| C4 | Pipeline drag/keyboard, probability, close date, reopen, history, position, totals, late | P5 | `c4-pipeline-drag.spec.ts`, `c4-pipeline-keyboard.spec.ts`, `c4-board-search.spec.ts` |
| C5 | Timelines newest first, follow-ups until done | P4, P6 | `c5-timeline.spec.ts` |
| C6 | Dashboard figures match and update | P6 | `c6-dashboard.spec.ts` |
| C7 | Sharp, on brand, stunning dashboard | P3, P6, P8 | checklist (compare with mockup D) |
| C8 | Instant at 5k contacts / 2k deals | P5, P7 | `c8-speed.spec.ts` |
| C9 | Used end to end in Chrome, by agent then owner | P8 | checklist results in `STATUS.md`; owner sign-off |
