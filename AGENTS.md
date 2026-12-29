# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today.

- `docs/changes/<branch name>/`: one folder per change, with its `intent.md`, `plan.md` and `traceability.md`. Read only the folder for the current branch, if it has one. The others are history.
- `docs/STANDARDS.md`: the coding standards. Read it before you write or change code, and follow it
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

When you change something after the spec or plan is written, such as at the owner's review, search `docs/spec.md` and the change's `plan.md` for every mention of it and update them all

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Checks and tests

Run `npm run check` before you call any work done, and fix what it finds until it passes. Don't weaken or switch off a rule without asking. It runs Prettier, ESLint, tsc, ruff, ty and gitleaks, then `npm test`, and exits non-zero if any fails. While you work, `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting.

On GitHub, `.github/workflows/ci.yml` runs gitleaks, then `npm run check`, on every push. If the check fails, the run has the Playwright report.

Three hooks help:

- `lefthook.yml`: `git commit` formats the staged files, then runs lint, types and gitleaks. `npm install` sets it up. Don't skip it with `--no-verify`.
- `.claude/hooks/check-on-stop.mjs` (Claude Code): runs `npm run check:quick` when a turn ends and sends a failure back once.
- `.claude/hooks/protect-env.mjs` (Claude Code): blocks edits to `.env`. Tell the user what to change there instead.

`npm test` runs every suite, even after one fails, then prints a PASS/FAIL summary. The two unit suites also fail below 80% coverage:

- backend: pytest (`backend/tests`)
- frontend unit: Vitest (`frontend/src/**/*.test.ts(x)`)
- end to end: Playwright in Chrome (`e2e/`), on its own ports and database, so `npm run dev` can stay open

A leftover `test.only` fails the run. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
