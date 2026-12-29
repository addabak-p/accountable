# Plan: dark mode

This plan builds what `docs/changes/dark-mode/intent.md` asks for, as designed in `docs/spec.md` (R56–R58, concerns 19–21, criterion 10 and the token tables in 2.6). If this plan and the spec disagree, the spec is right and the plan gets fixed. `traceability.md`, next to this file, maps each spec ID to its phase and proof.

## Approach

- **CSS does the switching.** `data-theme="dark"` on the page's root element swaps the token values. Components use tokens and never ask which mode is on. Only the toggle knows.
- **Two small pieces of code.** `theme.js` runs before the page draws and applies the saved mode. `ThemeToggle` changes the mode and saves it.
- **No new dependencies, and no backend changes.**

## 1. Files that change

### Frontend: new files

| File | Purpose |
|---|---|
| `frontend/public/theme.js` | Reads the saved mode and sets `data-theme` before the first paint (R57). Any value but `dark`, or a blocked `localStorage`, leaves light mode. It is a plain file because the security policy blocks inline scripts in production (S6). |
| `frontend/src/lib/theme.ts` | `currentTheme()` reads the mode from the root element. `setTheme()` changes it and saves it, and still changes it if saving fails. |
| `frontend/src/components/ThemeToggle.tsx` | The moon or sun button (R56). |
| `frontend/src/lib/theme.test.ts`, `frontend/src/components/ThemeToggle.test.tsx` | Unit tests. |
| `frontend/src/styles/colors.test.ts` | Fails if a color is written anywhere but `tokens.css` and `lib/stages.ts`. |

### Frontend: edited files

| File | Change |
|---|---|
| `frontend/index.html` | Loads `theme.js`, then `tokens.css` and `global.css`, in the head. |
| `frontend/src/main.tsx` | No longer imports those two stylesheets. |
| `frontend/src/styles/tokens.css` | All tokens in spec 2.6, light and dark, plus the shadows, the rail's hover color and `color-scheme`. |
| `frontend/src/styles/global.css` | Tokens replace every fixed color, and tokens with two jobs are split. Adds the toggle's styles, shared with the rail's links. |
| `frontend/src/styles/contrast.test.ts` | Runs every existing pairing in both modes, and adds the new ones. No light check is removed or loosened. |
| `frontend/src/components/AppShell.tsx` | Shows the toggle at the bottom of the rail, outside the "Sections" navigation because it isn't a section. |
| `frontend/src/components/Icon.tsx` | Adds `moon` and `sun`. |
| `frontend/src/features/dashboard/Charts.tsx` | Axes, gridlines, the tooltip cursor and hollow points use tokens, as `var(--…)`. |
| `frontend/src/features/dashboard/Panels.tsx` | One comment that says the funnel's chip is white. |
| `frontend/eslint.config.js` | Tells ESLint that `public/theme.js` runs in a browser. No rule is switched off. |

`lib/stages.ts`, `DealCard.tsx`, `Timeline.tsx` and `Badge.tsx` stay as they are, because stage colors are the same in both modes (concern 21). `BoardColumn.tsx` did too at first; since 2026-12-28 it takes its tint strength from a token.

### End to end and docs

| File | Change |
|---|---|
| `e2e/c10-dark-mode.spec.ts` | New: criterion 10. |
| `e2e/security.spec.ts` | The check for unsafe HTML also covers `frontend/public`. |
| `docs/changes/dark-mode/*.png` | New: `dashboard-light`, `dashboard-dark`, `pipeline-light` and `pipeline-dark`. |
| `docs/spec.md` | Section 2.6 gains the extra tokens (shadows, rail hover), and any dark value changed at the owner's review. |
| `.claude/skills/brand/SKILL.md` | The dark color of panels and cards, changed at the owner's review. |
| `docs/STATUS.md` | Checklist rows for dark mode, the progress log, and "dark/light mode switch" removed from the ideas for later. |
| `docs/changes/dark-mode/traceability.md` | Status of each ID. |

### Agreed exception

The `create_plan_md` skill is renamed to `create-plan-md` (`.claude/skills/create-plan-md/SKILL.md`) on this branch, although dark mode doesn't need it. The project owner agreed to this on 2026-12-29, for this change only. The scope rule in `docs/STANDARDS.md` still applies to later changes.

## 2. Order of work

Each phase ends with its tests and `npm run check:quick` passing.

### Phase 1: every color is a token

**Goal:** all colors in one place, with light mode unchanged.
**Deliverable:** a token-only stylesheet, proved by identical screenshots.

1. Before any edit, take baseline screenshots at 1440px and 1024px with a fixed date: all eight pages, a form, a delete dialog, the reopen dialog, a Move to… menu, the search results, a chart tooltip, a toast and a card being dragged. Keep them outside the repo.
2. Write `colors.test.ts` and see it fail on today's fixed colors.
3. Add the light values of the new tokens to `tokens.css`.
4. Split the tokens that do two jobs:
   - `--ink` into text, `--rail`, `--on-bright`, `--message` and `--selected`
   - `--info-text` into text and `--info-strong`
   - `--alert-strong` into `--alert-text` and the fill
   - `--panel` into panels and `--raised`
5. Replace the fixed colors in `global.css` and `Charts.tsx`.
6. Take the screenshots again and compare them with the baseline. The target is no different pixels.

### Phase 2: the toggle and remembering

**Goal:** the mode can be switched on every page, and is still there after a reload.
**Deliverable:** a working toggle. Dark mode still has only its three existing values, so it looks unfinished.

1. Add `theme.ts` and `theme.js`, and load the script and both stylesheets in the head.
2. Add the icons and `ThemeToggle`. Its icon and label show the mode a click switches to.
3. Put it at the bottom of the rail in `AppShell`, which is on every page, including ones that are loading, can't load or don't exist. In the Tab order it comes after the five sections, so "Skip to content" is still first.
4. Check it at 1440, 1280 and 1024px wide, and in a short window (see Risk 2).

### Phase 3: dark mode, complete

**Goal:** everything on screen follows the mode and is readable.
**Deliverable:** the finished look, agreed by the project owner.

1. Extend `contrast.test.ts` to both modes and see the dark half fail.
2. Add every dark value from spec 2.6, the dark shadows, and `color-scheme` for the browser's scrollbars and date pickers.
3. Go through every screen, dialog, menu, toast and chart in dark mode in a real browser, with the console open.
4. **Stop for the project owner to look at dark mode and the toggle.** Changed values go in `tokens.css` and spec 2.6 together.

### Phase 4: proof and sign-off

**Goal:** every success criterion proved.
**Deliverable:** a branch ready for review.

1. Write `c10-dark-mode.spec.ts` and extend `security.spec.ts`.
2. Compare light mode with the Phase 1 baseline again. The only differences allowed are the toggle and the darker search matches.
3. Build the app and check in the production build that dark mode loads with no security policy errors.
4. Save the four screenshots.
5. Update `STATUS.md` and `traceability.md`, then run the full `npm run check`.

## 3. Risks

| # | What could break | How to avoid it |
|---|---|---|
| 1 | Light mode changes while colors move to tokens | Phase 1 changes no values, and is compared with the baseline before anything else starts. |
| 2 | In a short browser window, the toggle runs into the section links or drops off the screen | It sits at the bottom when there is room and never overlaps the links. If the window is too short for the whole rail, the rail scrolls. An end-to-end test uses a short window. |
| 3 | A flash of light on loading. Under `npm run dev`, Vite adds the styles only after the JavaScript has loaded, so setting `data-theme` early isn't enough. | The two stylesheets load from the head too. An end-to-end test checks the background with the app's own code held back. |
| 4 | The production security policy blocks the early script | It is a file served by the app, and Phase 4 checks the production build. The policy itself doesn't change. |
| 5 | A token with two jobs is missed, giving dark text on dark or a pale rail | Contrast tests cover each pairing, and Phase 3 looks at every screen. |
| 6 | Chart colors don't follow the mode | They are CSS variables, so the browser updates them with no redraw. The end-to-end test reads an axis color in both modes. |
| 7 | Floating surfaces are hard to tell from the page: `#133743` on `#04232E` is only 1.3:1 | They keep their shadow, and dialogs also have the scrim. The owner looks at toasts and menus in Phase 3. |
| 8 | The Cerulean focus ring is only about 3.0:1 on the dark New and Qualified columns | A contrast test holds it at 3:1. If the owner finds it faint, dark mode gets a lighter ring. Done on 2026-12-28: the dark columns now have a stronger tint, and a lighter ring (`--column-mark`). |
| 9 | The saved name of the setting differs between `theme.js` and `theme.ts`, which can't share code | The reload test fails if they differ. |

## 4. Proof

### Unit tests (Vitest)

| Test | Proves |
|---|---|
| `theme.test.ts` | Switching sets the root element and saves the choice. It still switches when `localStorage` is blocked (R57). |
| `ThemeToggle.test.tsx` | The label and icon in each mode, and use from the keyboard (R56). |
| `contrast.test.ts` | Every text, fill, tint, chart mark and focus ring pairing, in both modes (R49). |
| `colors.test.ts` | No color outside `tokens.css` and `stages.ts`, and every color token has a dark value or is listed as the same in both (R58). |

### End-to-end tests (Playwright, `c10-dark-mode.spec.ts`)

- A first visit is light, even when the device is set to dark.
- The toggle turns dark mode on, a reload keeps it, and turning it off is kept too.
- An unrecognized saved value gives light mode.
- With `localStorage` blocked, the toggle still works and the app loads in light mode.
- The toggle is in the same place on all eight pages, on "This page does not exist" and on a deleted record's page.
- With the app's JavaScript held back, the page background is already `#04232E`.
- In dark mode, a panel, a dialog, a menu, a toast and a chart axis have their dark colors.
- An open form keeps its text when the mode changes. The form's dialog covers the toggle, so the test changes the root element directly.
- At 1024px wide, and in a short window, the toggle can be reached and doesn't overlap the section links.

The existing end-to-end tests run unchanged in light mode. Every test already fails on a console error or an outside request.

### By eye

- Light mode against the Phase 1 baseline, after Phase 1 and again in Phase 4.
- Every screen in dark mode: first the agent in a real browser, then the project owner.

### Success criteria

| Intent | Proof |
|---|---|
| 1. `npm run check` passes | The full run at the end of Phase 4 |
| 2. The toggle works and is remembered | `c10-dark-mode.spec.ts` |
| 3. Screenshots of both screens in both modes | Four PNG files in `docs/changes/dark-mode/` |
