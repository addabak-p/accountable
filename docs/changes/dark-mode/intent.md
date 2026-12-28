# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

1. **Where the toggle goes.** At the bottom of the left rail, as an icon with a short label, styled like the section links. It is in the same place on every page, and the page headers don't change.
2. **Dark surfaces.** The page background is `#04232E`, and panels and cards are black, as the brand says. Surfaces that float above them (dialogs, menus, tooltips and toasts) use a slightly lighter dark color, with its own token, so they stand out from the black.
3. **Where the choice is kept.** In the browser (`localStorage`), not in the database. It survives `npm run seed`, and a different browser starts in light mode. The saved mode applies before the page first shows, so dark mode doesn't flash light on loading.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
