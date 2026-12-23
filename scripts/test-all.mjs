// `npm test`: run every suite (backend pytest, frontend Vitest, end-to-end
// Playwright), even when an earlier one fails, so one run shows the whole
// picture. Prints a summary and exits 1 if any suite failed.
import { spawnSync } from 'node:child_process'

const suites = [
  { name: 'backend (pytest)', script: 'test:backend' },
  { name: 'frontend (Vitest)', script: 'test:frontend' },
  { name: 'end to end (Playwright)', script: 'test:e2e' },
]

const results = []
for (const suite of suites) {
  console.log(`\n=== ${suite.name}: npm run ${suite.script} ===\n`)
  const started = Date.now()
  // shell: true finds npm on Windows (npm.cmd) as well as macOS and Linux.
  const run = spawnSync('npm', ['run', suite.script], { stdio: 'inherit', shell: true })
  const code = run.status ?? 1
  results.push({ ...suite, ok: code === 0, code, seconds: Math.round((Date.now() - started) / 1000) })
}

console.log('\n=== Summary ===')
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.seconds}s${r.ok ? '' : `, exit code ${r.code}`})`)
const failed = results.filter((r) => !r.ok)
console.log(failed.length ? `\n${failed.length} of ${results.length} suites failed.` : `\nAll ${results.length} suites passed.`)
process.exit(failed.length ? 1 : 0)
