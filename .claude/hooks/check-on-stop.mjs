// Stop hook: runs `npm run check:quick` when Claude finishes a turn. Exit code 2
// keeps Claude working, with whatever is on stderr as the reason.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const MAX_SECTION = 3000

/** The summary and the end of each failed check's output, as the full log is too long to send. */
function describeFailure(log) {
  const sections = log.split(/^(?==== .+ ===\r?$)/m)
  const summary = sections.findLast((section) => section.startsWith('=== Summary ==='))
  if (!summary) return log.slice(-MAX_SECTION)

  const failed = [...summary.matchAll(/^FAIL {2}(.+?) {2}\(/gm)].map((match) => match[1])
  const details = failed.map((name) => sections.find((section) => section.startsWith(`=== ${name}: `)) ?? '')
  return [summary, ...details.map((section) => section.trim().slice(-MAX_SECTION))].join('\n\n')
}

const { stop_hook_active: alreadyBlocked } = JSON.parse(readFileSync(0, 'utf8'))
// Block once only: Claude has had its chance to fix the failure, so let it stop.
if (alreadyBlocked) process.exit(0)

const { status, stdout } = spawnSync('npm run check:quick 2>&1', {
  cwd: process.env.CLAUDE_PROJECT_DIR,
  encoding: 'utf8',
  env: { ...process.env, NO_COLOR: '1' },
  maxBuffer: Infinity,
  shell: true, // finds npm.cmd on Windows
})

if (status !== 0) {
  console.error(`npm run check:quick failed. Fix the cause, then run it again.\n\n${describeFailure(stdout)}`)
  process.exit(2)
}
