// `npm test`: run every suite (backend pytest, frontend Vitest, end-to-end
// Playwright). The two unit suites also fail below 80% coverage.
import { runInTurn, summarize } from './run-steps.mjs'

const results = await runInTurn([
  { name: 'backend (pytest)', command: 'npm run test:backend' },
  { name: 'frontend (Vitest)', command: 'npm run test:frontend' },
  { name: 'end to end (Playwright)', command: 'npm run test:e2e' },
])
summarize(results, 'suites')
