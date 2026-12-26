# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today.

- `docs/changes/<branch name>/`: one folder per change, with its `intent.md`, `plan.md` and `traceability.md`. Read only the folder for the current branch, if it has one. The others are history.
- `docs/STANDARDS.md`: the coding standards. Read it before you write or change code, and follow it
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Checks and tests

Run `npm run check` before you call any work done, and fix what it finds until it passes. Don't weaken or switch off a rule without asking. It runs Prettier, ESLint, tsc, ruff, ty and gitleaks, then `npm test`, and exits non-zero if any fails. While you work, `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting.

`npm test` runs every suite, even after one fails, then prints a PASS/FAIL summary. The two unit suites also fail below 80% coverage:

- backend: pytest (`backend/tests`)
- frontend unit: Vitest (`frontend/src/**/*.test.ts(x)`)
- end to end: Playwright in Chrome (`e2e/`), on its own ports and database, so `npm run dev` can stay open

A leftover `test.only` fails the run. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
