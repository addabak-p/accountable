// `npm run check`: every check, then `npm test`. `npm run check:quick` runs
// the same checks with the two unit suites, but not the end-to-end tests.
import { runInTurn, runTogether, summarize } from './run-steps.mjs'

const quick = process.argv.includes('--quick')

const staticChecks = [
  { name: 'Prettier', command: 'npm run format:check -w frontend' },
  { name: 'ESLint', command: 'npm run lint -w frontend' },
  { name: 'tsc', command: 'npm run typecheck -w frontend' },
  { name: 'ruff format', command: 'uv run ruff format --check backend' },
  { name: 'ruff check', command: 'uv run ruff check backend' },
  { name: 'ty', command: 'uv run ty check' },
  { name: 'gitleaks (files)', command: 'gitleaks dir . --redact --verbose --no-banner --no-color' },
  { name: 'gitleaks (git history)', command: 'gitleaks git . --redact --verbose --no-banner --no-color' },
]

const tests = quick
  ? [
      { name: 'backend tests', command: 'npm run test:backend' },
      { name: 'frontend tests', command: 'npm run test:frontend' },
    ]
  : [{ name: 'all tests', command: 'npm test' }]

const results = [...(await runTogether(staticChecks)), ...(await runInTurn(tests))]
summarize(results, 'checks')
