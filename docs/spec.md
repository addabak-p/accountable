# Spec: Accountable

This spec describes the whole product as it stands today: what it's for, what it does and how it's built. It is the authority on the product. If the code and this spec disagree, one of them is wrong and gets fixed, and a change to what the product does updates this file too.

The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`). The intent and plan behind each change are in `docs/changes/`.

Code and tests refer to the numbers in this file: requirements (R1), security requirements (S1), decisions ("concern 1"), success criteria ("criterion 1") and sections ("spec 2.4"). Don't renumber or reuse them. Add new ones at the end.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, the follow-ups that need doing, and a search across everything (1.8).
- **Organizations**: the companies we do business with (1.5, 1.6).
- **Contacts**: the people we deal with, including leads and customers. A lead is a contact with the lead status, so there's no separate list of leads (1.5, 1.6).
- **Deals**: the potential sales, with each one's stage, value and close date (1.5, 1.6).
- **Pipeline**: the deals as cards on a board, one column per stage (1.7).

From any contact or deal you can log an **activity** (a note, call or email) and give it a follow-up date.

**Who uses it:** one salesperson, every day, on their own computer. No other systems are involved.

**Not in the product today:**

- sign-in, user accounts, several users or a record of who did what
- access from any computer other than the one it runs on
- a layout for phones, or following the device's own dark mode setting
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags, custom fields or changing the pipeline stages
- importing or exporting data
- viewing, restoring or purging deleted records

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Required fields are enforced, and a duplicate contact email or organization name shows a warning. Deleting asks first, follows the rules in 1.4, and only soft-deletes: deleted records disappear from every screen and figure but are still in the database. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column on the pipeline (or changing its stage from the keyboard) changes its stage and its probability of close, and the deals list shows both. Moving it to Won or Lost sets its close date to today. Moving a Won or Lost deal back to an open stage asks first, then clears its close date. Every change of stage is recorded in the deal's stage history. A card stays where it was dropped after a refresh. The board's and the columns' figures change as soon as the card moves. A deal added from the board starts at the stage chosen, and late deals stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and a deal's timeline also has an entry for each change of stage. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. With about 5,000 contacts and 2,000 deals loaded, search, sort and the board still respond instantly (R7).
9. The product has been used end to end in a real browser, the way a salesperson would: every section and every action, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough (2.8).
10. One click on any page switches the whole app between light and dark mode, and the choice is still there after a reload. Light mode is the default. Everything in dark mode is readable (R49), and charts, dialogs and messages follow the mode.

## Decisions

These are settled. Code and tests call them concerns, by number.

1. **A reopened deal's close date.** The reopen dialog asks for a new expected close date (R15).
   - The field is optional. If it's left empty, the deal has no close date.
   - A deal with no close date shows a muted "No close date" label on its page, row and card.
   - It is not late (R12), and its value still counts in the open pipeline and expected revenue.
   - The date can be set later from Edit.
2. **What the organization timeline shows.** Everything linked to the organization, newest first:
   - activities logged on its contacts, including deleted ones (marked "Jane Doe, deleted")
   - activities logged on its deals
   - its deals' stage changes
3. **Kept activities of a deleted contact elsewhere in the app.** These activities are not deleted, so they still count as activities.
   - They still show in the dashboard's recent activity and follow-ups, linking to the organization instead of the contact.
   - They can still be edited, deleted and marked done from the organization timeline.
   - If the organization is deleted later, they are deleted with it (R18), since no other timeline shows them.
4. **Matching a deal's organization and main contact.** There's no rule that the main contact must belong to the deal's organization, because it would break when a contact changes organization or has none. At least one of the two is required. When an organization is chosen, the contact picker lists that organization's contacts first and then everyone else.
5. **A deal's first stage.** Creating a deal records a history row with no from stage, so the funnel and the history know where it started. The timeline shows it as "Added at Proposal".
6. **Duplicate warnings and deleted records.**
   - Matching ignores case, accented letters included, and spaces at either end.
   - It ignores soft-deleted records and, when editing, the record itself.
   - The warning names the existing record and links to it. Saving is still allowed.
7. **Soft delete touches every query.** One missed filter would show a deleted record, so:
   - Every read of a record table goes through the live-rows helpers in `backend/app/db.py`, which add `deleted_at IS NULL`.
   - Indexes are partial (`WHERE deleted_at IS NULL`), so speed holds.
   - Tests seed deleted records and check that every list, search, board, timeline and dashboard figure leaves them out.
   - The exceptions are deliberate: a deleted contact's name on its kept activities, and the reset command's count of records.
8. **Six stages, five brand colors.**
   - New uses Sea Green, Qualified Marigold, Proposal Coral and Negotiation Cerulean.
   - Won uses a deep Sea Green (`#05A87D`) and Lost a neutral slate (`#8A9BA1`).
   - Raspberry is kept for alerts (late deals and overdue follow-ups), delete buttons and errors, so it doesn't also mean a stage.
9. **Fonts and offline use.** The brand fonts are served from the app itself with the `@fontsource` npm packages, so nothing is fetched from Google at runtime.
10. **Small text in brand colors.** Sea Green, Marigold, Cerulean and Raspberry don't reach 4.5:1 as small text on light backgrounds, or under white text, so each has a darker partner for text (2.6). The brand color itself is kept for fills, chart marks, dots and the focus ring.
11. **Board speed at 2,000 deals.** Each column draws only the cards on screen (virtualized lists). Won and Lost show all their deals, with no cut-off.
12. **What the funnel counts.** The value of deals that reached each stage in the last 12 months, worked out from the stage history.
    - Each stage change in those 12 months counts the stage it reaches and any it skips on the way forward.
    - A stage reached earlier than that doesn't count, even if the deal has moved since.
    - The funnel runs from New to Won. Lost isn't in it.
13. **Activities follow the deal's current main contact.** An activity on a deal also shows on its main contact's timeline. This is worked out each time the timeline is read, and the activity is not copied to the contact. If the main contact changes or is removed, the activities move with it.
14. **Money format.** Money always shows its currency: `US$48,500`, with cents only when there are some (`US$48,500.50`). The funnel and chart axes shorten it to `US$48.5K` or `US$1.2M`.
15. **"One command" still needs two tools installed.** `npm run dev` only works once Node.js and uv are installed and `npm install` has been run. `docs/STATUS.md` gives those as plain steps before the command.
16. **Browsers.** Desktop Chrome only, and the automated tests run in Chrome.
17. **Deleted data is still on disk.** Soft delete keeps every deleted record, including names, emails, phone numbers and notes, in the database file. Anyone who can open that file can read them, and there's no way to remove them short of resetting all the data. This is accepted and noted in `docs/STATUS.md` (S14).
18. **The reset command wipes all data.** One mistyped command would lose real work, so `npm run seed` says how many records it will replace and asks you to type `yes` (R3).
19. **Where the mode is kept.** The choice of light or dark mode is a setting of the browser, not business data, so it is kept in the browser's `localStorage` and not in the database (R2).
    - It survives `npm run seed`. Another browser starts in light mode.
    - The device's own dark mode setting is ignored.
20. **Dark surfaces.** In dark mode the page is `#04232E`, and panels and cards are slightly lighter, `#0C2C38`. Shadows hardly show on dark colors, so anything that floats (dialogs, menus, search results, tooltips and toasts) uses a lighter color still, `--raised` or `--message` (2.6).
21. **Brand colors in dark mode.** Fills, chart marks and stage colors are the same in both modes. Brand colors used as text are darkened in light mode (concern 10) and lightened in dark mode.

## 1. Requirements

### 1.1 General

- R1. The app runs locally with `npm run dev` on Mac, Linux and Windows, at http://127.0.0.1:5173. It opens on the dashboard and needs no internet connection.
- R2. All business data lives in one SQLite file. The only thing kept in the browser is the choice of light or dark mode (R57). Every change is saved straight away and is still there after a refresh or a restart.
- R3. `npm run seed` deletes all data and loads the sample data.
  - It first prints how many records will be replaced and asks you to type `yes`. Any other answer changes nothing. An empty database is filled without asking.
  - `npm run seed -- --yes` skips the question, for tests and scripts.
  - A new, empty database is filled with the sample data when the app starts.
- R4. Tests use their own database file and never touch the user's data.
- R5. The app has a light mode, which is the default, and a dark mode (1.11). It is laid out for screens 1280px wide and up, and still works at 1024px.
- R6. It works in current desktop Chrome.
- R7. With 5,000 contacts and 2,000 deals:
  - typing in search updates the table within 100 ms
  - sorting a column takes under 100 ms
  - the pipeline board opens in under 1 second
  - dragging a card stays smooth

### 1.2 Records

| Record | Fields (* required) | Rules |
|---|---|---|
| Organization | name*, website, industry, notes | Has many contacts and deals. Duplicate name warns (R10). |
| Contact | name*, organization, email, phone, job title, status* (`lead`, `qualified`, `customer`; default `lead`) | An email must look like an email if given. Duplicate email warns (R10). |
| Deal | name*, organization, main contact, stage* (default `New`), value in USD (≥ 0, default 0), probability (0–100), close date, board position | At least one of organization and main contact (R9). |
| Activity | type* (`note`, `call`, `email`), contact or deal* (exactly one), description*, happened at* (default now), follow-up date, done (default false) | |
| Stage history | deal*, from stage, to stage*, changed at* | Written only by the system. Never edited or deleted (R14). |

- R8. Required fields are checked in the form and again by the API. A missing or wrong field shows a message next to that field.
- R9. A deal must have an organization, a main contact or both. Saving one with neither shows "Choose an organization or a main contact".
- R10. Adding or editing a contact whose email, or an organization whose name, matches an existing record shows a warning such as "Jane Doe already has this email.", with a link (concern 6).
  - The user can still save. If the warning hasn't been seen yet when they save, the save stops once to show it, and the button becomes "Save anyway".
  - If the duplicate check itself fails, saving goes ahead.
- R11. Each stage has a usual probability: New 5, Qualified 10, Proposal 20, Negotiation 40, Won 100, Lost 0.
  - A new deal takes its stage's probability, unless one is typed in.
  - When the stage changes, the probability is reset to the new stage's value, unless one is typed in the same edit.
  - A probability set by hand is kept until the next stage change.
- R12. A deal is **late** when its stage is open (not Won or Lost), it has a close date, and that date is before today.

### 1.3 Stage changes and history

- R13. Moving a deal into Won or Lost sets its close date to today, unless a different date is given in the same edit. The date can be edited afterwards. A Won or Lost deal always has a close date: if it's left empty or cleared, it is set to today.
- R14. Every stage change adds a stage history row (from stage, to stage, changed at now).
  - This applies to changes from the board, the keyboard, the "Move to…" menu, the deal page's stage buttons and the edit form. One function in the backend makes them all.
  - Creating a deal adds a row with no from stage (concern 5).
  - Moving a card within its own column is not a stage change.
  - The history has no edit or delete, in the app or the API.
- R15. **Reopening.** Moving a Won or Lost deal to an open stage first shows a dialog: "Reopen Acme Rollout?" and "It will move from Won to Proposal, and its close date will be cleared." The dialog has an optional "New expected close date" field, and the buttons "Reopen deal" and "Cancel".
  - Confirm: the stage changes, the history row is written, the close date is cleared, and it's replaced by the new expected close date if one was given. The probability follows R11.
  - Cancel: nothing changes, and a dragged card stays where it was.
  - The API refuses a reopen that hasn't been confirmed (2.4).
- R16. Moving between Won and Lost is not a reopen. It sets the close date as in R13.

### 1.4 Deleting

Nothing is ever permanently deleted, except by the reset command (R3). Deleting sets `deleted_at` on the record. A deleted record disappears from every table, search, picker, board, timeline and dashboard figure, including a deleted won deal's revenue. There is no restore screen.

- R17. Every delete asks first. For an organization, contact or deal, the dialog says what else will happen. If that can't be worked out, the dialog says so, offers "Try again" and doesn't allow the delete.
- R18. **Organization.**
  - Its contacts and deals stay, with no organization.
  - Any of its deals that has no main contact is deleted too, with its activities.
  - The kept activities of its deleted contacts (R19) are deleted too, and the dialog gives their number.
  - The dialog lists the deals that will be deleted by name, and gives the number of contacts and deals that will lose their organization.
- R19. **Contact.**
  - With an organization: the contact is deleted. Its activities are kept and show on the organization's timeline, marked with the contact's name (concerns 2 and 3).
  - Without an organization: the contact and its activities are deleted.
  - Either way, the contact's deals stay, with no main contact. Any of those deals with no organization is deleted too, with its activities.
  - The dialog says what happens to the activities and lists the deals that will be deleted.
- R20. **Deal.** The dialog says how many activities the deal has and, if the deal is open, warns that it is still open. If the user goes ahead, the deal and its activities are deleted. Its stage history stays in the database.
- R21. **Activity.** It is deleted after a short confirm.
- R22. The API applies R18–R21 in one transaction, so a failed delete changes nothing.

### 1.5 Tables (Organizations, Contacts, Deals)

- R23. Each table has:
  - a search box, which matches any text column, ignores case and updates as you type
  - sortable column headings, where clicking again reverses the order. Tables start sorted by name, stages and statuses sort in their own order, and empty text and dates go last.
  - a count, such as "Showing 4 of 59 deals"
  - an "Add" button
  - Edit and Delete on each row
- R24. Clicking a row opens that record's page.
- R25. The Contacts table has a status filter: All, Lead, Qualified, Customer.
- R26. A late deal stands out in the Deals table with a Raspberry "Late" badge next to its close date.
- R27. Columns:
  - Organizations: Name, Industry, Website, Contacts, Open deals.
  - Contacts: Name, Organization, Job title, Email, Phone, Status.
  - Deals: Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date.
  - An empty organization or main contact shows "None" in muted text.

### 1.6 Record pages

- R28. **Organization page**: details, its contacts, its deals with stage and value, and a timeline as in concern 2.
- R29. **Contact page**: details and a link to the organization, if any. It also shows the deals where they are the main contact, and a timeline, newest first. The timeline includes activities logged on the contact and on those deals, and each deal activity is labelled with the deal's name. It has no stage changes.
- R30. **Deal page**: details (a late deal is marked), a stage control with a button for each of the six stages, a timeline that includes stage changes, newest first, and a "Stage history" table (from, to, date).
- R31. On contact and deal pages, "Log activity" opens a form with type, description, happened at and an optional follow-up date. The dashboard has it too, with a "Log it on" picker to choose the deal or contact. Each timeline entry except stage changes has Edit, Delete and, if it has a follow-up that isn't done, Mark done. Editing an activity can also mark its follow-up done or not done.

### 1.7 Pipeline

- R32. There is one column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost.
- R33. A card shows:
  - the deal name, organization and value
  - the probability, with a thin bar for open stages
  - the close date, or "No close date"
  - a Late badge (R12) when it applies
  - the main contact's name
- R34. Drag a card to another column to change its stage, or within a column to change its place.
  - Dragging works with a real mouse or trackpad: press on a card, move it, and let go. A copy of the card follows the pointer, the card fades in place, the column under the pointer is outlined in Cerulean, and a Cerulean line shows where the card will land.
  - It stays exactly where it was dropped, including after a refresh.
  - The move shows at once. If saving fails, the card goes back and an error message shows.
  - Dropping a Won or Lost card on an open column asks first (R15).
- R35. Keyboard: each card can be focused.
  - The arrow keys go from card to card, and to the first card when nothing has focus. Enter opens the deal.
  - Space picks it up, the arrow keys move it, Space or Enter drops it and Escape cancels. Moving focus away also cancels. While a card is picked up, a line above the board says where it is and which keys to use.
  - Each card also has a "Move to…" menu with the six stages, which puts the card at the top of the chosen column.
- R36. The board header shows "Open pipeline" and "Expected revenue" as a small label above a large JetBrains Mono figure, next to the Add deal button. Each column header shows its count, total value and expected revenue. All of these update as soon as a card moves.
- R37. There is one "Add deal" button, at the top right of the board, and none in the columns. It opens the new-deal form with a Stage field (default New). The new card goes to the top of its stage's column.
- R55. **Board search.** A search box above the board, with the Late count next to it, filters the cards as you type. It matches the deal name, organization or main contact and ignores case.
  - While it filters, each column count shows "3 of 8", a note says "Showing 4 of 55 deals", and an empty column says "No matching deals".
  - Column and board totals always cover all deals, not just the ones shown.
  - Filtered cards can still be dragged and moved.
- R38. Clicking a card opens the deal page.

### 1.8 Dashboard

- R39. KPI tiles (this month's figures are the same as the charts' last month, so a won deal dated after today isn't counted yet):
  - revenue won this month, compared with last month (labelled "Last month (November)")
  - deals won this month, compared with last month
  - open pipeline value, with the number of open deals and of late ones
  - expected revenue (value × probability, open deals)
- R40. Line chart: revenue won per month over the last 12 months, by close date. The heading gives the 12-month total.
- R41. Bar chart: deals won per month over the last 12 months.
- R42. Funnel: the number and value of deals reaching each stage (concern 12), and the share that moved on from the stage before. When more deals reached a stage than the one before it, it says "Includes deals from before this period" instead of a share. A one-line caption says what it shows: "Value of deals that reached each stage in the last 12 months."
- R43. Pipeline visual: a stacked bar of open value by stage, in the stage colors, with a legend. Both link to the board.
- R44. Follow-ups, in two lists:
  - Overdue: the follow-up date is before today and it's not done.
  - Upcoming: due from today to 7 days from now, and not done.
  - Each item has a Mark done button and a link to its deal, contact or organization (concern 3).
- R45. Recent activity: the latest 10 activities and stage changes. An activity logged on a deal also names the deal's main contact.
- R54. **Dashboard search.** A search box at the top right of the dashboard, next to Log activity and Add deal, finds deals, organizations and contacts as you type.
  - It matches names, and also organization names and emails, ignoring case. Names that start with the text come first. The matching text is highlighted.
  - Results are grouped under Deals (up to 4), Organizations (up to 3) and Contacts (up to 3). Each shows a second line of context, such as "Halden Logistics · Proposal", and deals also show their value.
  - `/` focuses the box, the arrow keys move through the results, Enter opens the chosen record and Escape closes the list. If nothing matches, it says so.
  - Deleted records never appear.
- R46. Every figure is calculated from current, non-deleted data. A deal marked Won or a new follow-up shows the next time the dashboard is displayed.

### 1.9 Accessibility

- R47. Everything can be done from the keyboard, and the focus is always visible (a 2px ring: Cerulean in both modes, lighter on the dark board's columns, and Sea Green on the Midnight rail).
  - The first Tab stop is "Skip to content". After going to another page, focus starts at the top of that page.
  - On the dashboard, the tables and the board, `/` goes to the search box.
  - On the tables, Down goes from the search box to the rows, Up and Down move between them, and Up from the first row goes back to the search box. Down or Up also goes to the first row when nothing has focus.
- R48. Every form field has a visible label, and errors and duplicate warnings are linked to their field.
- R49. Text contrast is at least 4.5:1 (3:1 for large text and chart marks), in light and dark mode.
- R50. Dialogs trap focus, close with Escape, and return focus to the button that opened them. A cancelled reopen returns focus to the card.
- R51. The four charts (revenue, deals won, funnel, open pipeline) each have a short text summary for screen readers and a "Show as table" option.

### 1.10 Sample data

- R52. Dates are relative to the day the seed runs, so the data never looks old. The sample data includes:
  - about 25 organizations across 6 or more industries
  - about 80 contacts across all three statuses, a few of them with no organization
  - about 60 deals at every stage, a few with no main contact or no organization:
    - won and lost deals spread over the past 12 months
    - open deals closing over the next 4 months
    - 4–6 deals running late
    - one reopened deal
  - a stage history for every deal that matches its current stage
  - about 150 activities: some follow-ups overdue, some due this week and some done
  - one deleted contact with kept activities, so an organization timeline shows the feature
- R53. `npm run seed:large` replaces the data with 5,000 contacts, 2,000 deals and 500 organizations for speed testing. It asks first, as in R3.

### 1.11 Light and dark mode

- R56. **Toggle.** A button at the bottom of the navigation rail switches between light and dark mode.
  - It is in the same place on every page. It is also there while a page loads, when a page can't load, and on "This record no longer exists".
  - Its icon and label show the mode a click switches to: a moon and "Dark mode" in light mode, a sun and "Light mode" in dark mode.
  - It works from the keyboard, and comes after the five sections in the Tab order.
  - The whole app changes at once, without a reload. An open form keeps what was typed.
- R57. **Remembering.** The choice is kept in the browser (concern 19) and is still there after a reload or a restart.
  - With no saved choice, or a saved value the app doesn't recognize, the app is in light mode.
  - If the browser blocks `localStorage`, the toggle still works until the page is reloaded.
  - The saved mode applies before anything is drawn, so a page in dark mode never flashes light as it loads.
  - Another tab that is already open changes when it is next reloaded.
- R58. **What follows the mode.** Everything on screen: pages, panels, tables, forms, charts and their tooltips, dialogs, menus, toasts, badges, and the browser's own scrollbars and date pickers.

## 2. Design

### 2.1 Architecture

```
frontend/  React + Vite + TypeScript  ──JSON over /api──▶  backend/  FastAPI
                                                                    │
                                                         SQLAlchemy Core
                                                                    │
                                                         data/accountable.db (SQLite)
```

- `npm run dev` uses `concurrently` to start uvicorn on port 8000 and Vite on port 5173, both reloading on a change.
- Vite sends `/api` on to FastAPI, so the browser only talks to one address.
- The rules (R9–R22) live in `backend/app/services/`, and the routers only call them. Each request runs in one transaction.
- Any save refreshes all the data the browser holds, since records link to each other. Each browser tab holds its own copy and refreshes it when you come back to the tab.
- Only a board move shows before the server answers (R34).

Settings come from environment variables, all optional:

| Variable | Purpose | Default |
|---|---|---|
| `ACCOUNTABLE_DB` | Path of the database file | `data/accountable.db` (git-ignored) |
| `ACCOUNTABLE_API_PORT` | Backend port that Vite sends `/api` to | `8000` |
| `ACCOUNTABLE_WEB_PORT` | Vite's port | `5173` |
| `ACCOUNTABLE_TODAY` | A fixed "today", for tests only | the computer's date |

### 2.2 Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables (search, sort) | TanStack Table |
| Drawing only the rows and cards on screen | TanStack Virtual |
| Drag and drop | dnd-kit (`@dnd-kit/core`). The keyboard moves are the app's own code. |
| Charts | Recharts (line and bar). The funnel and pipeline bar are plain HTML and CSS. |
| Forms and checks | React Hook Form + Zod |
| Accessible dialogs, menus, popovers | Radix UI primitives |
| Fonts offline | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Dates | date-fns |
| Backend checks | Pydantic (with FastAPI) |
| Start both servers | concurrently |

### 2.3 Data model (SQLite)

```
organizations(id PK, name NOT NULL, website, industry, notes,
              created_at, updated_at, deleted_at NULL)

contacts(id PK, organization_id FK→organizations NULL, name NOT NULL, email, phone,
         job_title, status NOT NULL CHECK IN ('lead','qualified','customer'),
         created_at, updated_at, deleted_at NULL)

deals(id PK, organization_id FK NULL, main_contact_id FK→contacts NULL,
      name NOT NULL, stage NOT NULL CHECK IN ('new','qualified','proposal','negotiation','won','lost'),
      value_cents INTEGER NOT NULL DEFAULT 0 CHECK >= 0,
      probability INTEGER NOT NULL CHECK BETWEEN 0 AND 100,
      close_date DATE NULL, position FLOAT NOT NULL,
      created_at, updated_at, deleted_at NULL,
      CHECK (deleted_at IS NOT NULL OR organization_id IS NOT NULL OR main_contact_id IS NOT NULL))

activities(id PK, type NOT NULL CHECK IN ('note','call','email'),
           contact_id FK NULL, deal_id FK NULL,  -- exactly one is set (CHECK)
           description NOT NULL, happened_at DATETIME NOT NULL,
           follow_up_date DATE NULL, done BOOLEAN NOT NULL DEFAULT 0,
           created_at, updated_at, deleted_at NULL)

deal_stage_history(id PK, deal_id FK→deals NOT NULL,
                   from_stage NULL, to_stage NOT NULL, changed_at DATETIME NOT NULL)
```

- Foreign keys are switched on (`PRAGMA foreign_keys=ON`), with `ON DELETE RESTRICT` everywhere. The app never physically deletes a row, so nothing cascades. The database uses SQLite's write-ahead log (WAL).
- Soft-deleted rows keep their links. A deleted contact keeps its `organization_id`, which is how the organization timeline finds its kept activities (R19).
- Unlinking on delete (R18, R19) sets `organization_id` or `main_contact_id` to NULL on the live rows. The deals that would be left with neither are soft-deleted in the same transaction, together with their activities.
- `deal_stage_history` has no `updated_at` or `deleted_at`, and the API has no route that changes it.
- Money is stored in whole cents to avoid rounding errors.
- Times are stored in the computer's local time, to the second.
- **Card order** uses `position`, a number that sorts the cards within a stage. A dropped card gets the midpoint of its new neighbours (at the top, less than the first card; at the bottom, more than the last). If two neighbours get too close, that column is renumbered 1, 2, 3, … in the same request. A new deal, or one whose stage changes in the edit form, goes to the top.
- Indexes, all partial on `deleted_at IS NULL` except the history:
  - `contacts(organization_id)`, `contacts(lower(email))`, `organizations(lower(name))`
  - `deals(organization_id)`, `deals(main_contact_id)`, `deals(stage, position)`
  - `activities(contact_id)`, `activities(deal_id)`, `activities(follow_up_date, done)`
  - `deal_stage_history(deal_id, changed_at)`, `deal_stage_history(changed_at)`
- Duplicate matching (concern 6) compares names and emails in Python, because SQLite's `lower()` only changes ASCII letters.
- The tables are created when the app starts, if they don't exist. There are no migrations.

### 2.4 API

All paths start with `/api`. Lists return every non-deleted row, without paging. At 5,000 contacts that's well under 1 MB, and searching and sorting happen in the browser (R7).

| Method and path | Purpose |
|---|---|
| `GET /health` | `{"status": "ok"}` when the backend is up. |
| `GET/POST /organizations`, `GET/PUT/DELETE /organizations/{id}` | CRUD. `GET` one includes contacts and deals. `DELETE` soft-deletes per R18. |
| `GET /organizations/{id}/delete-check` | Counts of contacts and deals to unlink, the deals that will be deleted, and the number of deleted contacts' activities that will go too. |
| `GET /organizations/{id}/timeline` | The timeline in concern 2, newest first. |
| `GET /organizations/duplicates?name=&exclude_id=` | Matching live organizations (R10). |
| `GET/POST /contacts`, `GET/PUT/DELETE /contacts/{id}` | CRUD. `GET` one includes the deals where they are the main contact. `GET /contacts?status=lead` filters. `DELETE` per R19. |
| `GET /contacts/{id}/delete-check` | Whether the activities are kept or deleted, deals to unlink and deals that will be deleted. |
| `GET /contacts/{id}/timeline` | The contact's activities plus those on deals where they are the main contact, newest first. |
| `GET /contacts/duplicates?email=&exclude_id=` | Matching live contacts (R10). |
| `GET/POST /deals`, `GET/PUT/DELETE /deals/{id}` | CRUD. A stage change through `PUT` applies R11 and R13–R16, and takes `confirm_reopen` and `new_close_date` as `move` does. |
| `GET /deals/{id}/delete-check` | The activity count and whether the deal is open. |
| `GET /deals/{id}/timeline` | Activities and stage history, newest first. |
| `GET /deals/{id}/history` | The stage history, oldest first (read only). |
| `POST /deals/{id}/move` `{stage, before_id?, after_id?, confirm_reopen?, new_close_date?}` | A move from the board or the stage buttons: new stage and place, in one transaction. Returns the updated deal. |
| `POST /activities`, `GET/PUT/DELETE /activities/{id}` | Activities. `DELETE` soft-deletes. |
| `POST /activities/{id}/done` | Marks a follow-up done. |
| `GET /dashboard` | All dashboard figures in one response, calculated with today in the server's local time zone. |

- Creating returns `201`, and deleting returns `204`.
- Money is `value_cents`. On a deal, `probability: null` means "follow the stage": the stage's usual probability on a new deal or a stage change, and the current one otherwise.
- In `move`, `before_id` is the card just above the new place and `after_id` the one just below. One is enough, and with neither the card goes to the top.
- A reopen through `move` or `PUT` without `confirm_reopen: true` gets `409` with `"needs_confirmation": "reopen"` in the body, and changes nothing.
- Errors have one shape: `{ "error": "message", "fields": {"name": "Required"} }`, with `fields` only when there are some. The codes are `422` for invalid data, `404` for not found or deleted, `409` for an unconfirmed reopen, `400`, `403` and `415` for refused requests (3.1), `405` for a wrong method and `500` for an unexpected error.
- A request for a deleted record gets `404`, so an old link shows "This record no longer exists".

### 2.5 Screens and layout

- **App shell**:
  - A narrow navigation rail on the left, 88px wide, in Midnight (`#073B4C`) in both modes, with a Sea Green "A" mark at the top.
  - Below it are the five sections, each an icon with a short label under it in Sea Mist. The active one has a Sea Green rounded square behind its icon, and its label is white.
  - The light and dark mode toggle is at the bottom of the rail (R56), styled like a section that isn't active.
  - The main area sits on the page background (`--bg`), with a page title and the main action at the top right.
- **Tables**:
  - Each table sits on a rounded panel (`--panel`), with search and filters on top and a sticky header row. A wide table scrolls sideways inside its panel.
  - Rows are 48px high. Numbers, money and dates are right-aligned in JetBrains Mono.
  - Row actions (Edit, Delete) show on hover and on keyboard focus, and can always be reached with Tab.
  - Above 50 rows, only the rows on screen are drawn.
- **Record pages**:
  - A header with the name, key facts and actions: Edit and Delete, and on contacts and deals, Log activity. The deal page has the stage buttons under the header.
  - Below it, two columns: details and linked records on the left, the timeline on the right.
- **Timeline**:
  - Each entry has an icon for its type, the description, a relative time ("3 days ago", with the exact date on hover; the date itself after a week), and the follow-up date with its state.
  - Overdue shows in Raspberry, upcoming in Cerulean, and done or further away in muted text.
  - Stage changes show smaller, with the two stage color dots. A reopen reads "Reopened: moved from Won to Proposal".
  - On the organization timeline, an entry from a deleted contact shows "Jane Doe, deleted" in muted text.
- **Pipeline**:
  - Header: the title and a one-line hint on the left. On the right, Open pipeline and Expected revenue (R36), then the only Add deal button (R37).
  - Below the header: the search box (R55) and a "Late" chip with the number of late deals.
  - Six columns, 264px wide, scrolling sideways, each with its own vertical scroll. Each column is a rounded panel tinted with its stage color, at about 15% in light mode and 35% in dark mode.
  - Each column header shows the stage name and count, with the total value in large JetBrains Mono and the expected revenue under it.
  - Cards are rounded, on `--panel`, and show what R33 lists, with the main contact's initials. A ⋯ button on each card opens the "Move to…" menu (R35).
  - After a move, a toast says what happened, for example "Moved Route planning from Proposal to Negotiation". The moved card is scrolled into view and focused.
- **Dashboard**:
  - Header: the title, and the date in Instrument Serif. On the right, the search box (R54), Log activity and Add deal.
  - Row 1: four KPI tiles.
  - Row 2: the revenue line chart (wide) and the deals-won bar chart.
  - Row 3: the funnel and the pipeline visual.
  - Row 4: follow-ups (overdue, then upcoming) and recent activity.
- **Forms** are modal dialogs.
  - Organization and contact pickers are searchable selects, and both can be cleared. They list up to 100 matches and say when there are more.
  - On a deal, choosing an organization lists its contacts first in the main contact picker (concern 4).
  - A duplicate warning shows under its field in Marigold text with a warning icon, after the field loses focus.
- **Delete and reopen dialogs**: the title asks the question, the body lists the consequences as short lines, and the confirm button says what it does ("Delete contact", "Reopen deal"). Delete buttons are Raspberry with white text, and the Reopen button is Cerulean with white text.
- **Empty states**: short plain lines, such as "No deals at this stage" or "No follow-ups due this week."
- **Toasts** show at the bottom right and close by themselves. They confirm a save, move or delete, and report a failed save alongside the field messages from R8.
- **Loading problems**: if a page can't load, it says so and offers "Try again". If refreshing a page fails, the page and any open form stay, and a toast says it may be out of date. If the backend can't be reached, the message says to check that it is running.

### 2.5a Chosen design: mockup D

**Mockup D** in `docs/mockups/` is the reference for the look of the app, approved by the project owner on 2026-12-14:

- `d-dashboard.html` and `d-dashboard.png`: the dashboard. `d-dashboard-search.png` shows the search results.
- `d-pipeline.html` and `d-pipeline.png`: the pipeline board. `d-pipeline-reopen.png` shows the reopen dialog.

The app differs from it on purpose in a few places:

- darker Raspberry badges and a darker Reopen button, thin outlines on chart marks, and chips behind the funnel's labels, all for contrast (R49)
- "Show as table" on every chart (R51)
- a visible focus ring on the search box and on the highlighted result (R47)
- "Latest 10" in place of "Show all" on recent activity, because no page lists all activity
- the light and dark mode toggle at the bottom of the rail (R56)

Mockup D shows light mode. Dark mode has the same layout, with the dark values in 2.6.

Mockups A, B and C are earlier options, kept for reference only.

### 2.6 Visual design (from the brand skill)

**Fonts**

- Instrument Sans for all headings and body text.
- Instrument Serif only as an accent: the date under the dashboard's title.
- JetBrains Mono for money, numbers and dates.
- The main sizes are 28, 22, 18, 15 and 13px, with body text at 15px. Panel headings are 16px, table text is 14px, and small labels go down to 11px (9px for the initials on a card).

**Color tokens** (CSS custom properties in `frontend/src/styles/tokens.css`)

Every color in the app is a token with a light and a dark value, except the stage colors, which are in `frontend/src/lib/stages.ts`. Styles and components use the tokens and have no colors or dark mode rules of their own. Dark mode is on when the page's root element has `data-theme="dark"`.

Surfaces and lines:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#0C2C38` | Panels, cards and form fields |
| `--raised` | `#FFFFFF` | `#133743` | Dialogs, menus, pickers, search results and a card being dragged |
| `--message` | `#073B4C` | `#133743` | Toasts, chart tooltips, the line shown while a card is picked up, and the skip link, all with white text |
| `--rail` | `#073B4C` | `#073B4C` | The Midnight rail |
| `--rail-hover` | `#CDD8DB` at 12% | same | Behind a rail icon under the pointer |
| `--wash` | `#F5F8F9` | `#06222C` | Quiet fills: row hover, icon tiles, plain badges |
| `--line` | `#E6EDEF` | `#23434F` | Lines between rows, chart gridlines |
| `--field-border` | `#C9D6DA` | `#3F5F6B` | Form field outlines |
| `--scrim` | `#04232E` at 38% | black at 60% | Behind a dialog |

Text:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ink` | `#073B4C` | `#CDD8DB` | Text: Midnight in light mode, Sea Mist in dark |
| `--ink-muted` | `#4C717E` | `#93A9B1` | Secondary text, "None", "No close date", chart axes |
| `--ink-faint` | `#073B4C` at 45% | `#CDD8DB` at 45% | Icons and decoration, never text |
| `--mist` | `#CDD8DB` | `#CDD8DB` | Text on the Midnight rail (Sea Mist) |
| `--on-bright` | `#073B4C` | `#073B4C` | Midnight text and icons on Sea Green: main buttons, the logo, active nav. Also the focus ring inside the pipeline bar |
| `--on-strong` | `#FFFFFF` | same | White text on the rail, `--message` and the `-strong` fills |
| `--primary-text` | `#047857` | `#5CE8C2` | Sea Green as text |
| `--secondary-text` | `#8A5A00` | `#FFD27A` | Marigold as text, duplicate warnings |
| `--info-text` | `#0B6E91` | `#5BB8D9` | Cerulean as text: links, upcoming |
| `--alert-text` | `#CB3057` | `#FF8FA8` | Raspberry as text: overdue, errors |

Fills and marks:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--primary` | `#06D6A0` | same | Main buttons, active nav, New stage |
| `--secondary` | `#FFC145` | same | Qualified stage, deals-won chart |
| `--tertiary` | `#F78C6B` | same | Proposal stage |
| `--info` | `#118AB2` | same | Negotiation stage, revenue chart, focus ring, drop line |
| `--info-strong` | `#0B6E91` | same | Cerulean under white text: the Reopen button, plain information badges |
| `--alert` | `#EF476F` | same | Raspberry, for marks and dots |
| `--alert-strong` | `#CB3057` | same | Raspberry under white text: Late and Overdue badges, delete buttons, error toasts |
| `--won` | `#05A87D` | same | Won stage |
| `--lost` | `#8A9BA1` | same | Lost stage |
| `--selected` | `#073B4C` | `#CDD8DB` | The current stage's button on a deal |
| `--on-selected` | `#FFFFFF` | `#073B4C` | Text on `--selected` |
| `--lead-tint` | `#E4F0F4` | `#1D4C5E` | Lead badge |
| `--qualified-tint` | `#FFF1D1` | `#56451A` | Qualified badge |
| `--customer-tint` | `#D7F6EC` | `#0F5343` | Customer badge |
| `--track` | `#E8EEF0` | `#2B4C59` | The empty part of a card's probability bar |
| `--legend-hover` | `#EBF1F3` | `#183B48` | Hover on the pipeline visual's legend |
| `--column-tint` | 14.9% | 35% | How much stage color a board column gets |
| `--column-mark` | `#118AB2` | `#5BB8D9` | The focus ring, outline and drop line on board columns |
| `--count-chip` | white at 75% | black at 60% | The count in a board column's header |
| `--chart-chip` | white at 90% | black at 90% | The chip behind a funnel label |
| `--chart-cursor` | `#073B4C` at 5% | `#CDD8DB` at 10% | Behind the bar under the pointer |
| `--chart-cursor-line` | `#CCCCCC` | `#3F5F6B` | The outline of `--chart-cursor` |
| `--highlight` | `#FFC145` at 45% | `#FFC145` at 25% | Behind matching text in the dashboard search |
| `--on-highlight` | `#073B4C` | `#CDD8DB` | Matching text in the dashboard search |

Shadows:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--shadow` | Midnight at 5% and 6% | black at 20% and 24% | Panels, quiet buttons |
| `--shadow-card` | Midnight at 8% | black at 30% | Cards on the board |
| `--shadow-card-hover` | Midnight at 12% | black at 45% | A card under the pointer |
| `--lift` | Midnight at 20% and 8% | black at 50% and 30% | Floating surfaces |

- The stage colors are the same in both modes. Each has a darker `edge` of the same hue that outlines chart marks at 3:1 on panels in both modes (R49).
- Board columns are tinted with their stage color over `--bg` by `--column-tint`. Dark mode needs the stronger tint: at 15% a dark column is as dark as its cards.

**Shapes and depth**

- Panels have a 14px radius, cards 10px and buttons 8px.
- Panels have no outlines, there are no borders on one edge of a panel, and there's no line across the top of the page. Panels are set apart by the background color and, in light mode, a soft shadow. In dark mode shadows are black, and the lighter `--raised` and `--message` colors set floating surfaces apart (concern 20).

**Gradients**

- The only gradient is a faint fill under the line in the revenue chart.

**Charts**

- The revenue line is Cerulean. The deals-won bars are Marigold, with this month in full color and the others fainter. The funnel and pipeline bar use the stage colors. These are the same in both modes; the axes, gridlines, tooltips and the hollow points on the line follow the mode.
- Gridlines are 1px and faint (`--line`). Money axes use `US$` with K and M.
- Tooltips on the line and bar charts show the exact value.

**Late and overdue**

- These are shown with a Raspberry badge with white text, never by color alone. The badge always says "Late" or "Overdue".

### 2.7 Writing style in the app

- Plain business English, short labels and no exclamation marks.
- Buttons are verbs: "Add deal", "Log activity", "Mark done", "Delete contact", "Reopen deal".
- Delete dialogs say what will happen, for example:
  - "Delete Northwind? Its 3 contacts and 2 deals will stay, with no organization. 1 deal with no main contact will be deleted: Northwind renewal."
  - "Delete Jane Doe? Their 5 activities will stay on Northwind's timeline. Their 2 deals will have no main contact."
  - "Delete Acme Rollout? It has 4 activities, which will be deleted too. This deal is still open."
- Duplicate warnings say what matched: "Jane Doe already has this email." or "An organization called Northwind already exists."
- Money always shows its currency: `US$48,500` (concern 14).

### 2.8 Testing

`npm test` runs all three suites, even after one fails, and exits non-zero if any failed. A leftover `test.only` fails the run.

- **Backend (pytest)**, each test on its own temporary database with a fixed "today":
  - CRUD and required fields for each record, including R9.
  - Duplicate checks, including case and deleted records (R10).
  - Probability, close-date and reopen rules (R11, R13–R16), including the `409` for an unconfirmed reopen.
  - Stage history rows for every kind of stage change, and no route that changes them.
  - Every delete rule (R18–R22), including the deals that end up with neither link, and a failure halfway through.
  - Every list, timeline and dashboard figure leaves out deleted records (concern 7).
  - Board positions, timeline merging and dashboard figures, checked against a known dataset.
  - The sample data and the reset command (R3, R52, R53).
- **Frontend (Vitest)**:
  - Money and date formatting, the late rule and the follow-up grouping.
  - Board totals after a move, the dialogs, form checks, tables, timelines and pickers.
  - The dashboard search and chart summaries.
  - The contrast of every text, fill, chart mark and focus ring pairing, in both modes (R49).
  - The toggle, the light default, an unrecognized saved value and a blocked `localStorage` (R56, R57).
- **Security**: see 3.3.
- **End to end (Playwright, Chrome)**, on its own ports and database. Every test starts from fresh sample data and fails on an unexpected browser console error or a request that leaves this computer. There are specs for criteria 1–6 and 10, plus:
  - keyboard-only stage changes and reopening, and keyboard use of every screen
  - dragging with real mouse steps (press, move in steps, release) between columns and within a column, then checking the new stage, the position after a refresh and the updated totals (R34, R36)
  - the board search and the dashboard search, including "n of m" counts and the keyboard keys (R54, R55)
  - the light and dark mode toggle: light by default, on every page, remembered after a reload, and dark from the first paint (R56, R57)
  - each delete dialog, then a check that the record is gone from every screen
  - a speed check on the large seed for criterion 8
- **By eye (criterion 9)**: a checklist in `docs/STATUS.md` covers every section and action, each screen in both modes and the browser console, done in Chrome in two passes:
  1. **The agent** drives the running app in a real browser (Playwright MCP), works through the checklist, checks a screenshot of each screen by eye and reads the console. It fixes what it finds, repeats until the checklist passes, then records the results.
  2. **The project owner** works through the same checklist by hand and signs off. Anything they find is fixed, and the agent's pass is run again before the owner checks again.

### 2.9 Repository layout

```
package.json            npm scripts and workspaces
pyproject.toml, uv.lock
playwright.config.ts
scripts/test-all.mjs    what `npm test` runs
backend/app/            main.py, db.py (tables), schemas.py (input checks), security.py,
                        errors.py, stages.py, routers/, services/ (rules), seed.py
backend/tests/
frontend/src/           api/, components/, lib/, styles/,
                        features/{dashboard,organizations,contacts,deals,pipeline,deletes}/
e2e/
data/                   SQLite file (git-ignored)
docs/                   this spec, the stack, status, review policy and mockups
docs/changes/           one folder per change: intent.md, plan.md, traceability.md
```

## 3. Security

Outside access is not allowed: the app can be used only from this computer, and never from other computers or other websites. There's no sign-in, so security rests on that, and on handling input safely.

### 3.1 Requirements

**Not reachable from other computers or other websites**

- S1. **Local machine only.** The backend and Vite listen on `127.0.0.1` only, never on `0.0.0.0`, so other computers on the network can't reach them. `docs/STATUS.md` says that anyone who can use this computer can use the app.
- S2. **No cross-origin access.**
  - The backend sends no CORS headers, so the browser stops other websites from reading the API's answers.
  - A request whose `Origin` header is present and isn't the app's own address gets `403`, whatever its method.
- S3. **Trusted host check.** The backend accepts only a `Host` of `localhost` or `127.0.0.1` (on any port), and anything else gets `400`. This stops a web page reaching the API through a lookalike domain name pointed at this computer (DNS rebinding).
- S4. **JSON request bodies only.** Every request with a body must have `Content-Type: application/json`, and anything else gets `415`. Plain HTML forms on other websites can't send JSON, and a cross-site script that tries is stopped by the browser's CORS check.

**Safe content**

- S5. **Website links are http or https only.** A saved value can't run a script when it's clicked.
  - The API refuses an organization website that doesn't start with `http://` or `https://` (`422`, "Website must start with http:// or https://").
  - If you type a website with no scheme, such as `acme.com`, the form adds `https://`.
  - The page makes a link clickable only if it starts with `http://` or `https://`, and opens it in a new tab with `rel="noopener noreferrer"`. Anything else shows as plain text.
- S6. **No unsafe content in the page.** React escapes everything it shows, and `dangerouslySetInnerHTML` is never used. The frontend sets a Content Security Policy that allows only the app's own scripts, styles, fonts and API.
- S7. **Database safety.** Every query goes through SQLAlchemy Core with bound parameters. There's no raw SQL and no SQL built from input.
- S8. **Input checks.** The API checks every request body with Pydantic, whatever the form has already checked:
  - lengths: names, industry, phone and job title up to 200 characters, descriptions and notes up to 10,000, emails and websites up to 320
  - types and ranges: value ≥ 0 and below US$1 trillion, probability 0–100, valid dates and stages
  - unknown fields are refused (`422`)
- S9. **Errors don't leak details.** The API returns the error shape in 2.4, never a stack trace, SQL or the submitted values. The type of an unexpected error and where it happened go to the backend's console log only.

**Data, dependencies and secrets**

- S10. **The database file stays out of git.** `data/`, `*.db`, `*.sqlite` and SQLite's `-wal` and `-journal` files are git-ignored, so business data is never committed. Tests use a database in a temporary folder.
- S11. **No internet traffic.** The app makes no outside requests at runtime: no fonts, analytics, tracking or update checks.
- S12. **Logs.** Logs don't include record contents such as names, emails or notes. The access log leaves out query strings, and error logs leave out the error's message, because both can hold them.
- S13. **No secrets.** The app needs no keys or passwords. Any `.env` file is git-ignored.
- S14. **Deleted data on disk.** `docs/STATUS.md` says that deleted records stay readable in the database file (concern 17).
- S15. **Dependencies.** Versions are pinned in `package-lock.json` and `uv.lock`. Before sign-off, `npm audit` and `uvx pip-audit` show no high or critical issues, or each one is noted in `docs/STATUS.md` with the reason it's accepted.

### 3.2 Design

| Need | Where |
|---|---|
| S1 | `npm run dev` starts `uvicorn ... --host 127.0.0.1`. `vite.config.ts` sets `server.host` and `preview.host` to `127.0.0.1` with `strictPort`. |
| S2, S4 | One middleware in `backend/app/security.py` checks `Origin` against the `Host` the browser asked for, and `Content-Type`, before any route runs. No `CORSMiddleware` is added. |
| S3 | Starlette's `TrustedHostMiddleware` with `allowed_hosts=["localhost", "127.0.0.1"]`. |
| S5 | A shared `Website` Pydantic type in the backend, and one `safeHref()` helper in the frontend that every link to a website goes through. |
| S6 | A `Content-Security-Policy` header set by Vite, with `default-src 'self'` and no outside sources. Inline styles and `data:` fonts and images are allowed. The script that applies the saved mode before the first paint (R57) is a file served by the app, not an inline script, so the policy stays as it is. Development also allows inline scripts and Vite's reload socket. |
| S9 | `backend/app/errors.py`: middleware that turns any unexpected error into `500 {"error": "Something went wrong. Try again."}` and logs its type and location. |
| S10, S13 | `.gitignore` at the repo root. |

The order of the middleware is: trusted host check, then the origin and content-type check, then the catch-all for unexpected errors, then the routes. FastAPI's own docs pages are switched off.

The development policy doesn't allow `blob:` workers, a decision by the project owner. If the dev server stops while the app is open, the console shows a policy error until the page is refreshed.

### 3.3 Tests

- **Backend (pytest)**:
  - A foreign `Origin` gets `403` on every method, and the app's own origin and no origin are allowed (S2).
  - A foreign `Host` gets `400` (S3).
  - A body without `Content-Type: application/json`, such as a form post, gets `415` and changes nothing (S4).
  - A `javascript:`, `data:` or `ftp:` website gets `422`, and `http://` and `https://` websites are saved (S5).
  - The backend's code has no raw SQL (S7).
  - Over-long, out-of-range and unknown fields get `422` (S8).
  - A forced error returns the plain error shape, with no stack trace or SQL (S9).
  - Logs hold no record contents (S12).
- **Frontend (Vitest)**: `safeHref()` returns no link for anything but `http://` or `https://`, and the form adds `https://` to a bare domain (S5).
- **End to end (Playwright, Chrome)**:
  - A website saved directly in the database as `javascript:alert(1)` shows as plain text and can't be clicked (S5).
  - The response headers include the Content Security Policy, and the frontend's code has no unsafe HTML (S6).
  - No request leaves `127.0.0.1`, checked in every test (S11).
- **By hand, before sign-off**:
  - `git check-ignore data/accountable.db` confirms the database is ignored (S10).
  - The app can't be opened from another computer on the network (S1).
  - `npm audit` and `uvx pip-audit` results are recorded (S15).
