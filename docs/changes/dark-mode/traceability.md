# Traceability: dark mode

Every ID in `docs/spec.md` that this change adds or affects, with the phase in `plan.md` that delivers it and the test that proves it. IDs not listed are unaffected, and the existing tests cover them.

Phases: P1 every color is a token, P2 the toggle and remembering, P3 dark mode complete, P4 proof and sign-off.

When an item is built or its test passes, update the Status column (`planned` → `built` → `proven`).

## New in this change

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| R56 | A toggle at the bottom of the rail, in the same place on every page | P2 | `ThemeToggle.test.tsx`; `c10-dark-mode.spec.ts` | planned |
| R57 | The choice is remembered, light by default, no flash on loading | P2 | `theme.test.ts`; `c10-dark-mode.spec.ts` | planned |
| R58 | Everything on screen follows the mode | P1, P3 | `colors.test.ts`; `c10-dark-mode.spec.ts`; by eye | planned |
| Concern 19 | The mode is kept in the browser, and the device's setting is ignored | P2 | `theme.test.ts`; `c10-dark-mode.spec.ts` | planned |
| Concern 20 | Black panels, with lighter floating surfaces | P1, P3 | `c10-dark-mode.spec.ts`; by eye | planned |
| Concern 21 | Same fills in both modes, lighter text colors in dark | P1, P3 | `contrast.test.ts` | planned |
| Criterion 10 | One click switches the whole app, and it lasts | P2, P3, P4 | `c10-dark-mode.spec.ts` | planned |

## Existing, affected by this change

| ID | Requirement | Phase | Proof | Status |
|---|---|---|---|---|
| R2 | Business data stays in SQLite, and only the mode is in the browser | P2 | `theme.test.ts`; existing `c2-crud.spec.ts` | planned |
| R5 | Light and dark mode, 1280px and up, works at 1024px | P2, P3 | `c10-dark-mode.spec.ts` (1024px); by eye | planned |
| R47 | Keyboard use, visible focus, "Skip to content" first | P2, P3 | existing `c1-start.spec.ts`, `keyboard.spec.ts`; `contrast.test.ts` | planned |
| R49 | Contrast in both modes | P3 | `contrast.test.ts` | planned |
| Concern 10 | Small text in brand colors, split into text and fill tokens | P1 | `contrast.test.ts`; baseline comparison | planned |
| Criterion 7 | Every screen follows the brand | P1, P3 | baseline comparison; by eye | planned |
| Criterion 9 | Checked in a real browser, in both modes | P3, P4 | checklist in `docs/STATUS.md` | planned |
| S6 | The security policy stays as it is, with no unsafe HTML | P2, P4 | `security.spec.ts`; production build check | planned |
| S11 | No outside requests | P2 | checked in every end-to-end test | planned |

## Spec sections

| Section | Phase | Proof | Status |
|---|---|---|---|
| 2.5 Layout: the toggle in the rail | P2 | `c10-dark-mode.spec.ts`; by eye | planned |
| 2.6 Token tables, light values | P1 | baseline comparison; `contrast.test.ts` | planned |
| 2.6 Token tables, dark values | P3 | `contrast.test.ts`; by eye | planned |
| 2.8 Testing | P4 | the full `npm run check` | planned |

## Intent: success criteria

| Criterion | Phase | Proof | Status |
|---|---|---|---|
| 1. `npm run check` passes | P4 | the full run | planned |
| 2. End-to-end test of the toggle and a reload | P4 | `c10-dark-mode.spec.ts` | planned |
| 3. Screenshots of the dashboard and pipeline in both modes | P4 | four PNG files in `docs/changes/dark-mode/` | planned |
