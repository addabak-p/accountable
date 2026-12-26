// Runs commands to the end, even when one fails, so one run shows the whole
// picture, then prints a PASS/FAIL summary and exits 1 if any failed.
import { spawn } from 'node:child_process'

/** Run one step. With `capture`, its output is returned instead of shown as it happens. */
function runStep({ name, command }, { capture = false } = {}) {
  const started = Date.now()
  return new Promise((resolve) => {
    // shell: true finds npm on Windows (npm.cmd) as well as macOS and Linux.
    const child = spawn(command, { stdio: capture ? 'pipe' : 'inherit', shell: true })
    let output = ''
    child.stdout?.on('data', (data) => (output += data))
    child.stderr?.on('data', (data) => (output += data))
    child.on('close', (code) => {
      resolve({ name, output, code: code ?? 1, ok: code === 0, seconds: Math.round((Date.now() - started) / 1000) })
    })
  })
}

const showHeading = ({ name, command }) => console.log(`\n=== ${name}: ${command} ===\n`)

/** Steps that don't affect each other, run side by side. Each one's output is shown whole when it ends. */
export function runTogether(steps) {
  return Promise.all(
    steps.map(async (step) => {
      const result = await runStep(step, { capture: true })
      showHeading(step)
      console.log(result.output.trim())
      return result
    }),
  )
}

/** Steps run one after another, such as test suites with time limits. */
export async function runInTurn(steps) {
  const results = []
  for (const step of steps) {
    showHeading(step)
    results.push(await runStep(step))
  }
  return results
}

export function summarize(results, noun) {
  console.log('\n=== Summary ===')
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.seconds}s${r.ok ? '' : `, exit code ${r.code}`})`)
  }
  const failed = results.filter((r) => !r.ok).length
  console.log(failed ? `\n${failed} of ${results.length} ${noun} failed.` : `\nAll ${results.length} ${noun} passed.`)
  process.exitCode = failed ? 1 : 0
}
