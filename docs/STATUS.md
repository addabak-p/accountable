# Status

## How to run

1. Install Node.js 24 or later (nodejs.org) and uv (docs.astral.sh/uv).
2. In this folder, run `npm install` once.
3. Run `npm run dev`, then open http://127.0.0.1:5173 in Chrome.

The app keeps its data in `data/accountable.db`. On first start it fills a new database with the sample data.

To start again from the sample data, run `npm run seed` and type `yes` when asked. It replaces every record. `npm run seed -- --yes` skips the question, and `npm run seed:large` loads 5,000 contacts and 2,000 deals for speed testing.

`npm test` runs every test (backend pytest, frontend Vitest and end-to-end Playwright) on a database of its own. It runs all three suites even when one fails, prints a PASS/FAIL summary and exits non-zero if any failed.

`npm run check` runs every code check and then `npm test`. It needs gitleaks installed: `scoop install gitleaks` or `winget install gitleaks` on Windows, `brew install gitleaks` on a Mac. It takes about four minutes; keep the computer awake, because an end-to-end test fails if it sleeps. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting.

## Criterion 9 checklist

Use the app end to end in Chrome, the way a salesperson would. Keep the browser's console open (F12, Console tab): nothing red or yellow should appear. Start from the sample data (`npm run seed`, type `yes`). In the Agent and Owner columns, write ✓ when an item behaves as described, or a note when it doesn't.

| # | Check | Agent (2026-12-17) | Owner |
|---|---|---|---|
| 1 | `npm run dev` starts; http://127.0.0.1:5173 opens on the dashboard, with sample data on every screen | ✓ | ✓ |
| 2 | Every screen looks like mockup D (`docs/mockups/d-*.png`): Midnight rail, brand colors and fonts, nothing cut off or overlapping | ✓ | ✓ |
| 3 | Organizations: add one with a bare website (it gets `https://`); an empty name says "Required"; "northwind traders" warns, with a link, and can still be saved | ✓ |✓ |
| 4 | Organizations: search, sort by each column, edit, delete; the delete dialog says what happens to its contacts and deals | ✓ | ✓|
| 5 | Contacts: add one with an organization and a status; a duplicate email warns; the All, Lead, Qualified and Customer filter | ✓ |✓ |
| 6 | Deals: adding with no organization and no contact says "Choose an organization or a main contact"; the organization's contacts are listed first; a past close date shows Late | ✓ |✓ |
| 7 | Record pages: an organization shows its contacts, deals and timeline; a contact shows its organization, deals and timeline; a deal shows details, the stage buttons, the timeline and the stage history | ✓ | ✓|
| 8 | Log activity on a contact and on a deal, with a follow-up; Mark done, Edit, Delete; the timeline is newest first and includes stage changes | ✓ | ✓|
| 9 | Deal page: Won sets today's close date; going back to an open stage asks first, with an optional new date, and Cancel changes nothing | ✓ |✓ |
| 10 | Pipeline: drag a card with the mouse to another column and within a column; it stays put after a refresh; the column and header totals change at once | ✓ |✓ |
| 11 | Pipeline, keyboard: open the page and press an arrow key; the first card gets a blue ring, and the arrows go from card to card. Space picks the card up (a dark bar says so), the arrows move it, Space drops it, Escape cancels. The ⋯ button on a card opens Move to…. Moving a Won or Lost card to an open column asks first | ✓ (again on 2026-12-23) | cannot use keyboard - works|
| 12 | Pipeline: search shows "n of m" counts and "No matching deals"; Add deal puts the card at the top of the chosen stage; Late cards stand out; clicking a card opens the deal | ✓ |✓ |
| 13 | Move a card on the Pipeline, then open Deals: that deal's row shows the stage you moved it to, and that stage's probability | ✓ | deals table shows the current state and its probability - works|
| 14 | Dashboard: winning a deal changes the KPIs and charts (the big figure is this month; the line under it is labelled "Last month"); a new follow-up shows under Upcoming or Overdue until it's marked done | ✓ | winning a deal changes kpi, but even if the deal closes today in december, the month still shows november in Revenue won this month.  - works now|
| 15 | Dashboard search: press the `/` key and the search box at the top right is ready to type in. Type "hal": results appear under Deals, Organizations and Contacts, with "hal" highlighted. The up and down arrows choose one, Enter opens it, Escape closes the list. Charts: "Show as table" at the top right of a chart swaps it for its numbers | ✓ (again on 2026-12-23) | not sure what this is - works now|
| 16 | Keyboard only: refresh a page and press Tab; "Skip to content" appears first, and each further Tab moves a blue ring to the next button or link (Enter presses it). On Organizations, Contacts and Deals, `/` goes to the search box and the up and down arrows go through the rows. Escape closes a dialog, and the ring goes back to the button that opened it | ✓ (again on 2026-12-23) | keyboard not working - now works |
| 17 | At 1024px wide every screen still works (tables scroll sideways inside their panel) | ✓ | ✓|
| 18 | A refresh, and stopping and restarting `npm run dev`, keep every change | ✓ (a second server process on the same file showed the changes) |✓ |
| 19 | `npm run seed`: answering "no" changes nothing; "yes" brings back the sample data | ✓ | ✓|
| 20 | `npm run seed:large`: search, sort and the board still respond instantly (then `npm run seed` to go back) | ✓ (measured in `c8-speed.spec.ts`) |✓ |
| 21 | From another computer on the same network, http://[this computer's address]:5173 does not open | Listening addresses checked: 127.0.0.1 only. Needs a second computer |✓ |
| 22 | `git check-ignore data/accountable.db .env` lists both | ✓ |✓ |
| 23 | Dark mode: the moon at the bottom of the rail switches every screen to dark, and the sun switches back. The choice is still there after a refresh | ✓ (2026-12-28) |  ✓|
| 24 | Dark mode: every screen, form, dialog, menu, toast and chart is readable, with nothing left white | ✓ (2026-12-28) | Color scheme approved 2026-12-28 |
| 25 | Light mode looks as it did before, apart from the toggle and darker search matches | ✓ (2026-12-28, compared by screenshot) | ✓ |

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
- 2026-12-16: Phase 3 (frontend foundation) done. The app has mockup D's look: brand tokens, bundled fonts (`@fontsource`, nothing fetched from the internet), the Midnight rail with five sections, routing, a skip link and a 2px focus ring. A missing or deleted record shows "This record no longer exists". Shared pieces in `frontend/src/components/`: Dialog (focus trap, Escape, focus back to the opener), ConfirmDialog, SearchableSelect, DataTable (TanStack Table v9 search and sort, virtualized above 150 rows), Badge, EmptyState and a toast for failed saves. `api/` has the fetch client and the query hooks. `lib/` has money and date formats, the late rule, follow-up grouping and `safeHref`. The Organizations, Contacts and Deals tables show live data (read-only until Phase 4); the dashboard, pipeline and record pages are placeholders. Contrast (R49): three brand colours fail 4.5:1 as small text, so they get darker partners: links `#0B6E91` (Cerulean `#118AB2` is 4.0:1), Late/Overdue badges and delete buttons `#D6335C` (white on Raspberry `#EF476F` is 3.6:1), muted text `#4C717E` (Midnight at 65% is 4.3:1). The brand colours stay for fills, chart marks and the focus ring. The rail's focus ring is Sea Green, because Cerulean barely shows on Midnight. 203 pytest, 104 Vitest and 8 Playwright tests pass. One Playwright run took 9.9 minutes instead of about 40 seconds, with no code change between runs; like the earlier slow pytest run, it looks like the machine.
- 2026-12-16: Phase 4 (tables, forms and record pages) done.
  - **Tables:** Add buttons, Edit and Delete on each row, and the contacts status filter (All, Lead, Qualified, Customer).
  - **Forms:** organization, contact, deal and activity forms (React Hook Form + Zod) use the API's limits and wording. Errors and duplicate warnings show under their field and are linked to it. A duplicate name or email warns when the field loses focus, with a link to the existing record, and you can still save. A bare website gets `https://`.
  - **Deal form:** it shows "Choose an organization or a main contact" (R9), lists the chosen organization's contacts first (concern 4), and lets the probability follow the stage unless you type one.
  - **Delete dialogs:** they use the spec 2.7 wording, built from the API's delete-check.
  - **Record pages:** organization, contact and deal pages show details, linked records and a timeline (Edit, Delete, Mark done; a deleted contact shows as "Jane Doe, deleted"). The deal page adds a stage control, a reopen dialog with an optional new close date, and the stage history table.
  - **Bugs found by the tests and fixed:**
    - A delete re-asked the open dialog's delete-check, which got a 404.
    - The activity form rounded "happened at" to the minute, so a new or edited activity could sort below a stage change made seconds earlier. An unchanged time now keeps its exact value.
  - **Test setup:** Vitest now runs in threads. On this machine, starting one process per test file once timed out, and that file was silently skipped. One Playwright test also stalled for 8 minutes and passed in 4 seconds on the rerun: the machine stalls again, not the code.
  - **Results:** 203 pytest, 143 Vitest and 30 Playwright tests pass.
- 2026-12-16: Phase 5 (pipeline board) done, matching mockup D.
  - **Board:** six tinted columns, each showing its count, total value and expected revenue. The header shows Open pipeline and Expected revenue, and there is one Add deal button, whose form has a Stage field defaulting to New. Cards show the name, organization, value, probability (with a bar for open stages), the main contact and the close date, "No close date" or a Late badge. A Late chip shows the number of late deals.
  - **Moving cards:** there are three ways, and all save the same way (`POST /deals/{id}/move`, with the neighbour card's id):
    - **Mouse:** dnd-kit, starting after 5px of movement. A lifted copy follows the pointer, the card fades in place, the target column is outlined in Cerulean and a Cerulean line marks the drop point. The column scrolls when you hold the card near its edge.
    - **Keyboard:** Space picks the card up, the arrow keys move the drop line, Space drops it and Escape cancels. A screen-reader live region says where the card is ("Qualified, position 2 of 9").
    - **The ⋯ "Move to…" menu**, which puts the card at the top of the chosen column.
  - **After a move:** it shows at once, then the server's answer replaces it. If the save fails, the card goes back and an error toast shows. A toast says what happened, and focus goes to the moved card. Taking a Won or Lost card to an open column opens the reopen dialog first. Cancel leaves the card where it was and puts focus back on it.
  - **Search:** filters by deal name, organization or main contact, with "3 of 8" counts, "Showing n of m deals", and "No matching deals" in empty columns. Totals always cover every deal, and filtered cards can still be moved.
  - **Virtualized columns** (concern 11): only the cards on screen are drawn, and dragging works with them. The drop point is worked out from the pointer and the column's card measurements. With `seed:large` (2,000 deals), the board opened in 170–650 ms, about 54 cards were in the page at once, and a drag held near a column's edge scrolled the column and dropped correctly. **The Won/Lost "newest 200" fallback isn't needed.** P7's `c8-speed.spec.ts` will measure this against R7 on a production build.
  - **Bugs found and fixed:**
    - **Jerky drag with 2,000 deals:** profiling showed every card re-rendering on every pointer move, including its Radix menu. dnd-kit's `useDraggable` re-renders each card while anything is dragged, and the menu's `onMoveTo` handler changed on every render, because it depended on TanStack Query's `useMutation` result object, which is new each render. The card body and menu are now memoized on their own, and the handlers use the stable `mutateAsync`. Long tasks during a 120-step drag (React development build) went from ten, up to 250 ms, to two, of 82 ms and 50 ms.
    - **e2e couldn't start beside `npm run dev`:** Vite 8 allows one dev server per project. The e2e web server now passes `--bypass-lock`, so the tests can run while the app is open.
  - **Tests:** `boardTotals.test.ts` (17 tests), and three e2e specs:
    - `c4-pipeline-drag` (7): real mouse steps between and within columns, order after a refresh, totals, reopen on drop, Late, Add deal, card click, rollback on a failed save
    - `c4-pipeline-keyboard` (6)
    - `c4-board-search` (2)
  - **Results:** 203 pytest, 160 Vitest and 45 Playwright tests pass (`npm test`, about 4 minutes).
- 2026-12-17: Phase 6 (dashboard) done, matching mockup D.
  - **Header:** the date in Instrument Serif, the search box, Log activity and Add deal.
  - **KPI tiles:** revenue won this month (against last month), deals won this month, open pipeline (with the Late count) and expected revenue.
  - **Charts** (Recharts): revenue won as a Cerulean line with a faint fill, and deals won per month as Marigold bars with this month in full color. Both have hover tooltips.
  - **Funnel:** "n% of deals moved on" between steps, and its caption.
  - **Open pipeline:** a stacked bar and a legend, both linking to the board.
  - **Follow-ups:** Overdue and Upcoming lists, each item with Mark done and a link to its deal, contact or (for a deleted contact) organization.
  - **Recent activity:** the latest 10 entries.
  - Every figure comes from `GET /dashboard`. Any save refreshes it, so a won deal or a new follow-up shows straight away.
  - **Charts (R51):** each chart panel has a text summary (for screen readers, linked to the chart) and a "Show as table" switch.
  - **Search (R54):** runs in the browser on the deals, organizations and contacts lists.
    - It matches names, organization names and emails, ignoring case.
    - Results: Deals (up to 4), Organizations (3), Contacts (3), each with a context line. Names that start with the search come first.
    - The match is highlighted. `/` focuses the box, the arrows move, Enter opens and Escape closes, and "Nothing matches “…”" shows when there are no results.
    - It's a proper combobox for screen readers.
  - **Log activity from the dashboard:** the activity form gets a required "Log it on" picker listing deals and contacts.
  - **Chart contrast (R49):** the palette validator from the dataviz guidance flags the brand's stage colors:
    - Sea Green, Marigold and Coral are under R49's 3:1 for chart marks.
    - Coral and Marigold are hard to tell apart.
    - The fix keeps the approved fills and adds a thin outline in the same hue darkened to 3:1, as an `edge` colour on each stage in `lib/stages.ts`. Every funnel row and pipeline segment also has its stage name and value next to it, with a table view.
  - **Recharts setup:** Recharts needs a `react-is` that matches React 19. Testing-library's `pretty-format` pulled `react-is` 17 to the top of `node_modules`, and an npm `overrides` entry didn't take effect in the workspace. So `react-is@19` is a root devDependency, which leaves 17 nested under `pretty-format`.
  - **Panel headings:** a `.panel h2` style was added (16px, as in the mockup). Record-page section headings used the browser default before and now match.
  - **Tests:**
    - `dashboard.test.ts` (7): search grouping, ranking and highlighting; chart summaries.
    - `ActivityForm.test.tsx` (+1): the "Log it on" picker.
    - `c6-dashboard.spec.ts` (6): KPI and month figures worked out independently from `/api/deals`; table views; funnel and pipeline against the API; winning a deal and logging a follow-up from the dashboard; search keys, grouping, no match and the deleted Jane Doe.
    - `c5-timeline.spec.ts` (+1): a follow-up stays on the dashboard until it's marked done.
  - **Results:** 203 pytest, 168 Vitest and 52 Playwright tests pass (`npm test`, about 3 minutes).
- 2026-12-17: Phase 7 (speed, security and accessibility hardening) done.
  - **Speed (R7, criterion 8):** `c8-speed.spec.ts` runs on `seed:large` (500 organizations, 5,000 contacts, 2,000 deals) in the development build that `npm run dev` serves.
    - **How it's timed:** in the page, from the key or pointer event to the next frame after the page changed.
    - **Search:** every keystroke 4–40 ms.
    - **Sort:** 9–26 ms.
    - **Board open:** 197–262 ms, from another page, including fetching all 2,000 deals.
    - **Drag:** across the board, 95% of frames within 8 ms and no long tasks.
    - The spec checks medians against the limits (100 ms, 1 s; for the drag, 95% of frames within 34 ms and no task of 100 ms or more), so one stall of this machine doesn't decide it. Every try is attached to the results.
  - **Bug found and fixed (speed):** on Organizations, typing "k" took 105 ms.
    - The search left 128 rows, under the table's 150-row virtualization threshold, so all 128 were drawn at once, each twice: React's StrictMode double render in the development build.
    - The threshold is now 50 rows, and that keystroke takes 25 ms.
  - **Bug found and fixed (sample data):** `seed:large` made emails with a space in them (`adam.andersen 1412@…`), because the name was split at its first space only. Every word of the name is now dotted (`adam.andersen.1412@…`). The normal sample's emails are unchanged. A seed test now checks every seeded email against the API's own rule.
  - **Security (S5, S6, S11):** `security.spec.ts` checks:
    - the Content-Security-Policy (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, connections only to the app and the dev reload socket)
    - that a `javascript:` website written straight into the database shows as plain text on the record page and in the table
    - that `frontend/src` has no `dangerouslySetInnerHTML`, `innerHTML =`, `insertAdjacentHTML` or `document.write`
    - Every spec still fails on any request off 127.0.0.1.
  - **Contrast (R49):** `contrast.test.ts` reads `tokens.css` and the stage colors and checks 47 pairings. It found three problems, now fixed:
    - `--alert-strong` (error text, Overdue follow-ups) was 4.2:1 on the page background. It's now `#CB3057`: 4.6:1 there, and 5.1:1 under white text on badges and delete buttons.
    - The funnel's "n deals" labels sat straight on the stage colors: white on Cerulean is 3.96:1, Midnight on Won green 3.97:1, and no ink reaches 4.5:1 on Cerulean. They now sit on a small white chip inside each bar. The unused stage `text` colors were removed.
    - Muted text on the board's tinted columns ("Expected …", "No deals at this stage") was 4.0–4.5:1. It's full Midnight now.
  - **Keyboard (R47):** `keyboard.spec.ts` tabs through every screen, including the three record pages, and checks every stop is visible with a 2px focus ring. It also adds, finds, opens, edits and deletes an organization by keyboard alone. It found two problems, now fixed:
    - The two dashboard charts take focus (Recharts 3 lets the arrow keys move through their points), but my Phase 6 CSS hid their outline. They show the Cerulean ring now.
    - Pressing Enter in the organization form's website field submitted before the field lost focus, so "acme.com" failed with "Website must start with http:// or https://". The form now adds `https://` on submit too, with a unit test.
  - **Audits (S15):** `npm audit` found 0 vulnerabilities (all packages, and runtime only). `uvx pip-audit` (2.10.1) on the locked Python packages from `uv export` found no known vulnerabilities.
  - **Tests:** the plan's test lists now include `contrast.test.ts` and `keyboard.spec.ts`.
  - **Results:** 205 pytest and 216 Vitest tests pass. 67 of 68 Playwright tests passed in the full run.
    - The one failure, "drag within a column", hit a machine stall: the test is recorded at 4.5 hours, against a 60-second limit.
    - During the stall the page lost its connection to the Vite dev server. Vite's client then tried to start a `blob:` SharedWorker to wait for the server, and the development CSP blocked it, which logged a console error.
    - Rerun on its own, the test passed 3 times out of 3 (2.2 s each).
  - **Decision (project owner, 2026-12-17):** the development CSP won't allow `blob:` workers (`worker-src 'self' blob:` was proposed and declined).
    - **Known effect:** if the dev server stops or the computer sleeps while the app is open, Vite's reconnect worker is blocked and the console shows a CSP error. Refresh the page once the server is back.
    - The production CSP is unaffected.
- 2026-12-17: Phase 8 agent pass done. The checklist above is ready for the project owner.
  - **How:** every section and action, driven in Chrome through Playwright MCP on a scratch copy of the sample data (the user's `data/accountable.db` was not touched). Each screen was screenshotted and compared with mockup D at 1440px and 1024px. The console was read throughout: nothing but React's development-mode "Download the React DevTools" notice.
  - **Fixed:**
    - **Separators:** the "·" between facts (record page headers, timeline follow-ups) lost the space before it, as in "Operations director· Halden Logistics". The text " · " sat at the edge of a flex item, where spaces are dropped. A `Sep` component now spaces the dot with CSS margins.
    - **Stage history table:** a hairline vertical seam ran between its cells. The inset box-shadow used for row lines was antialiased at fractional cell edges. Row lines are borders now.
    - **Toast wording:** a reopen from the deal page's stage control said "Moved X from Won to …", where the board says "Reopened X from Won to …". Both now use the board's `moveMessage`.
    - **Focus after Add deal on the board:** focus sometimes went to the new card and sometimes back to Add deal, depending on which ran last (the board's focus, or the dialog's focus return). R50 says dialogs return focus to their button, so the board now only scrolls the new card into view. The e2e test was changed to match R50.
    - **1024px dashboard:** the "Deals won" header squeezed its title, and in the Open pipeline legend "US$52,500" spilled out of its box. Panel headers now wrap, and the legend fits as many 200px columns as there's room for (two at 1440, one at 1024).
  - **Investigated, not a bug:** a dragged card sometimes landed three places below the drop line in this pass. Logging pointer events showed it happens only when a Playwright screenshot is taken mid-drag. Chrome then fires a phantom `pointermove` at a far-off point (503, 764) while the mouse is still at (525, 416), and the board follows it. Without screenshots, 5 of 5 drags landed exactly. Don't take screenshots mid-drag when testing the board.
  - **For the owner to judge (left as they are):**
    - ~~Recent activity shows the deal but not the person for activities logged on a deal.~~ Fixed on 2026-12-23 (below).
    - Table columns change width when a search narrows the rows (automatic table layout).
    - The development CSP blocks Vite's reconnect worker (decided in Phase 7).
  - **Results:** 205 pytest, 216 Vitest and 68 Playwright tests pass (`npm test`, about 3 minutes), all in one run.
- 2026-12-19: Bug from the owner's pass: after a late deal's close date was moved into the future, the pipeline still showed the old Late count (4).
  - **Reproduced:** only with the pipeline left open in another tab. Editing on the deal page or in the Deals table and then going to the pipeline in the same tab always updated it (5 → 4 → 3, matching the server). With the board open in tab 1 and the edit made in tab 2, tab 1 kept the old count after switching back.
  - **Root cause:** each tab keeps its own copy of the data. Every save refreshes the tab it was made in, but other tabs only catch up when they fetch again. TanStack Query does that when a tab becomes visible, but Phase 3 had turned it off (`refetchOnWindowFocus: false` in `frontend/src/api/queryClient.ts`), with no recorded reason.
  - **Fix:** that line is removed, so TanStack's default applies and a tab refetches when you come back to it.
  - **Proof (A/B):** with tab switches played as the browser fires them, the old setting left tab 1 at 5 while the server had 4; the fix brought it to 4. Playwright keeps every tab "visible", so the test fires the `visibilitychange` events itself.
  - **Test:** `c4-pipeline-drag.spec.ts` gained "a board left open in another tab catches up when you come back to it".
  - **Results:** 205 pytest, 216 Vitest and 69 Playwright tests pass (`npm test`).
- 2026-12-22: `npm test` made reliable as the single check (and added to `AGENTS.md` under Testing).
  - **Before:** it chained the suites with `&&`, so a backend failure meant the frontend and end-to-end tests never ran. A leftover `test.only` would have made Playwright, and Vitest outside CI, run just that test and report success.
  - **Now:** `scripts/test-all.mjs` runs pytest, Vitest and Playwright in turn, always all three, prints a summary and exits 1 if any failed. Playwright has `forbidOnly: true` and Vitest `allowOnly: false`.
  - **Proven with three temporary probes** (since deleted): a failing backend test, a Vitest `test.only` and a Playwright `test.only`. All three suites still ran, all three were reported FAIL, and `npm test` exited 1.
  - **Results:** the clean run passed, with exit code 0: 205 pytest, 216 Vitest and 69 Playwright tests.
- 2026-12-23: The app compared with mockup D in Playwright, at 1440px: the dashboard, the dashboard search, the pipeline and the reopen dialog, each next to its mockup PNG.
  - **Fixed:**
    - **Recent activity:** activities logged on a deal now show the deal's main contact before the deal ("Hannah Weiss · Network upgrade"), from the deals list the dashboard already loads (concern 13).
    - **Search results:** the panel lines up with the left edge of the search box, as in the mockup, and the clear "×" is Midnight.
    - **Open pipeline KPI tile:** the "·" before the Late badge has the mockup's spacing.
    - **Reopen dialog:** the mockup's wording: "It will move from Won to Proposal, and its close date will be cleared." and the help text "Leave it empty and the deal shows “No close date”."
    - **Board height:** the board now ends 20px above the window's bottom edge, as in the mockup.
  - **Different on purpose:**
    - **Contrast (R49, Phase 7):** darker Raspberry badges and a darker Reopen button; thin same-hue outlines on chart marks; white chips behind the funnel labels.
    - **"Show as table" (R51)** on every chart.
    - **Visible focus (R47):** a Cerulean ring around the focused search box and on the highlighted result.
    - **"Latest 10" in place of "Show all":** there's no page listing all activity.
    - **Figures, dates and the order of some items** come from today's sample data.
  - **Results:** `npm test` passes, with exit code 0: 205 pytest, 216 Vitest and 69 Playwright tests.
- 2026-12-23: The branch was reviewed against `docs/REVIEW.md`, and all seven findings are fixed, each with tests. `docs/spec.md` is updated to match (concerns 3 and 12, R10, R13, R18, R39).
  - **Duplicate warnings (R10):** saving straight from the name or email field skipped the warning. The save now stops once to show it, and the button becomes "Save anyway" (`frontend/src/lib/useDuplicateCheck.ts`).
  - **Accented duplicates (R10):** SQLite's `lower()` only changes ASCII letters, so "Ünal Foods" never matched itself. Names and emails are now compared in Python.
  - **Typed probability (R11):** typing the old number again after a stage change was treated as untouched and replaced by the stage's usual one. It's now kept.
  - **Close date (R13):** clearing the date of a Won or Lost deal, or while closing one, now gives today. Before, a won deal with no date was missing from the revenue figures.
  - **Funnel (R42):** it counted stages reached over 12 months ago. Now only stage changes in the last 12 months count.
  - **Deleting an organization (R18):** the kept activities of its deleted contacts are deleted too, and the dialog says how many. Before, they stayed on the dashboard with no link.
  - **Dashboard tiles (R39):** they now read the charts' monthly figures, so the two always agree.
  - **Results:** 216 pytest, 224 Vitest and 72 Playwright tests pass. The three suites ran side by side, with `c8-speed.spec.ts` on its own afterwards.
- 2026-12-23: The owner's checklist notes on rows 11 and 13–16 worked through. Those rows now say exactly what to press.
  - **Keyboard on the board (rows 11, 16):** the keys worked only once a card had focus, and that took nine Tab presses. The arrow keys did nothing before Space, and the instructions were for screen readers only. The end-to-end tests missed it because they put focus on a card in code. Now an arrow key goes to the first card and then from card to card, and a bar above the board says what is being moved and which keys to use.
  - **Holding Space:** the key's repeat picked the card up and dropped it over and over. Repeats are now ignored.
  - **Cards off to the right:** a card focused in Won or Lost could be outside the window. The board now scrolls to it.
  - **Tables (row 16):** the up and down arrows go through the rows.
  - **`/` (row 15):** it worked only on the dashboard. It now goes to the search box on the tables and the board too.
  - **Dashboard tiles (row 14):** "US$56,800 in November" was last month's figure for comparison, with nothing to say so. It now reads "Last month (November): US$56,800".
  - **Row 13:** no defect found; the check was unclear.
  - **Tests:** the new end-to-end tests start from a freshly opened page and use only real key presses.
  - **Results:** 216 pytest, 229 Vitest and 77 Playwright tests pass. The three suites ran side by side, with `c8-speed.spec.ts` on its own afterwards.
- 2026-12-23: The second branch review's five findings fixed. The tests for each failed on the old code first.
  - **Duplicate-warning link (R10):** following it from an open edit form kept the form open, and saving then wrote the first record's text onto the second. Each record's page now starts fresh, which closes the form. Contacts had the same bug.
  - **Failed save on a record page:** the refresh after it could fail too and replace the page, losing what was typed. Now the page and form stay, and a toast says the page may be out of date.
  - **Delete dialogs (R17):** if the check of what else will be deleted fails, Delete is disabled and "Try again" is offered.
  - **Stage buttons (R47):** they keep keyboard focus while a change is saved.
  - **Malformed input:** a huge record id gets 404 (422 in a request body), a time that can't be converted gets 422 and a malformed `Origin` gets 403. All were 500.
  - **Drag test:** "dropping a Won card on an open column" failed once with the suites running side by side. The board scrolls while a card is held near its edge, and the test had measured the drop point beforehand. It now measures again on the way.
  - **Results:** 228 pytest, 232 Vitest and 84 Playwright tests pass.
- 2026-12-25: Docs reorganized for future changes. No code changed.
  - **Moved:** the MVP's `intent.md`, `plan.md` and `traceability.md` are now in `docs/changes/mvp/`. The paths inside them are updated to match. Each later change gets its own folder, `docs/changes/<branch name>/`.
  - **`docs/spec.md`** now describes the whole product and is the authority. It takes in the intent's problem statement, success criteria and what's out of scope. Every R, S, concern, criterion and section number is kept, because code and tests refer to them.
  - **Checked against the code**, which corrected what had gone out of date, such as the darker text colors, the libraries in use, the API's full list of routes and the Won/Lost "newest 200" fallback, which was never needed.
  - `AGENTS.md`, `docs/REVIEW.md`, `traceability.md` and the `create_plan_md` skill updated to match. The skill now writes the plan and the traceability table to the change's own folder.
  - **Coding standards:** `AGENTS.md` now points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks changes against it.
- 2026-12-25: `npm run check`, `npm run check:quick` and `npm run format` added: Prettier, ESLint, tsc, ruff, ty, gitleaks (files and git history), and 80% coverage for each unit suite.
  - **Fixed:** all formatting, functions above complexity 15, refs read while rendering, and type errors. The refactored seed makes exactly the same sample data.
  - **Vacuous test found by ty:** `test_no_route_in_the_app_writes_history` looped over no routes, so it checked nothing. It now checks the real ones.
  - **Pickers:** the organization and contact pickers are now comboboxes, because a button doesn't support `aria-invalid`.
  - **Exceptions (project owner, 2026-12-25):** three accessibility rules are switched off on single elements, each with its reason: the focusable deal card, and the options in the two search lists, whose keys the search box handles.
  - **Known warnings:** ESLint warns, without failing, that the React Compiler would skip the two components using TanStack Virtual. The project doesn't use the compiler.
  - **Frontend coverage** went from 68% to 94% of lines, with new tests for the pages.
- 2026-12-26: Three hooks added: a lefthook pre-commit hook, and two for Claude Code in `.claude/settings.json`.
  - **Pre-commit:** formats the staged files, then runs ESLint, ruff, tsc, ty and gitleaks, in about 1 to 7 seconds. Unstaged changes stay out of the commit.
  - **End of turn:** runs `npm run check:quick`, about a minute, and blocks once if it fails.
  - **`.env`:** edits by the file tools are blocked. Shell commands are judged by their text, so a script that writes `.env` without the command naming it isn't caught.
  - **Tested** with real commits in a separate clone and real Claude Code tool calls and turns, not by automated tests.
- 2026-12-27: `.github/workflows/ci.yml` added: one job, `check`, on every push to any branch. gitleaks goes first, then `npm run check` with the runner's Google Chrome. If the check fails, the Playwright HTML report is uploaded. It uses no secrets.
  - **Playwright** now writes the HTML report when `CI` is set.
  - **Tested** by running the workflow's own commands on Ubuntu 26.04 in WSL: all 9 checks pass, a leaked token stops it, and a failing test leaves a report. Not yet run on GitHub.
- 2026-12-27: `docs/IMPROVE.md` added: how to improve the harness at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it.
- 2026-12-27: Dark mode, on the `dark-mode` branch: `docs/changes/dark-mode/intent.md` written, and `docs/spec.md` updated to describe the product with it (criterion 10, concerns 19–21, R56–R58, section 1.11 and the dark token values in 2.6). No code yet.
- 2026-12-27: Dark mode plan written: `docs/changes/dark-mode/plan.md` (four phases) and `traceability.md`. The project owner moved the toggle from the top right of each page to the bottom of the rail, and the intent, spec and plan were updated to match. No code yet.
- 2026-12-28: Dark mode built and proved: all four phases of `docs/changes/dark-mode/plan.md`. Ready for review.
  - **Tokens:** every color is in `tokens.css` or `lib/stages.ts`, and `colors.test.ts` fails if one is written anywhere else. In 55 screenshots, light mode matches the ones taken before the change apart from the toggle and small text rendering differences that the "before" runs also have between themselves.
  - **Toggle:** at the bottom of the rail. The rail scrolls in a window too short for it.
  - **No flash of light:** `frontend/public/theme.js` and the two stylesheets load in the page's head. The test for it fails if the styles go back into the app's own code.
  - **Found by eye in dark mode and fixed:** a bright outline on the Deals won chart's hover, search matches in muted text at 3.0:1, and a dragged card that was black on black.
  - **Project owner's review (2026-12-28):** black panels and cards had too much contrast with the text. They are now `#0C2C38`, with lines, quiet fills and bar tracks adjusted to match. The owner approved the new colors, and the brand skill and intent are updated to match.
  - **Project owner's second review (2026-12-28):** in dark mode the pipeline's columns were hard to tell from their cards (1.08–1.23:1). Their tint is now 35% instead of 15% (1.44–2.08:1), with a lighter focus ring and drop line on them. Light mode is unchanged.
  - **Production build:** dark mode applies before the app's code runs, with no security policy errors.
  - **Screenshots:** the dashboard and pipeline in both modes, in `docs/changes/dark-mode/`.
  - **Results:** `npm run check` passes: 228 pytest, 377 Vitest and 94 Playwright tests.
  - **Light mode's one other change (project owner, 2026-12-28):** search matches in muted text are now Midnight. They were 4.1–4.2:1, under R49's 4.5:1, before dark mode too.
- 2026-12-29: Dark mode reviewed against `docs/REVIEW.md`, then `docs/IMPROVE.md` followed. The one Important finding (the skill rename below) is settled as an agreed exception. The three nits, in `docs/spec.md` and `plan.md`, are fixed.
  - **Happened twice, now a rule in `AGENTS.md`:** the docs fell behind the code after a late change. `docs/spec.md` had to be corrected on 2026-12-25, and in this change it still gave the drop line its old color token until the review.
  - **Happened once, no rule yet:** an unrelated change in the branch (the `create_plan_md` skill renamed to `create-plan-md`). The project owner agreed to it for this change only, and `docs/changes/dark-mode/plan.md` records it.
  - **Already caught by a check:** board cards too close in color to their columns, which the owner found by eye. `contrast.test.ts` now covers it.
  - **`docs/IMPROVE.md`:** it now says where to look for earlier mistakes, and to record the ones that have happened once.

## Security notes

- The app listens on 127.0.0.1 only, so other computers can't reach it. Anyone who can use this computer can use the app: there's no sign-in yet (S1).
- Deleted records are soft-deleted, so they stay readable in the database file until purging is added in a later intent (S14).

## Ideas for later
- Purging mechanism
- Undo action
