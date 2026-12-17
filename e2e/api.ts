// Set up records for a spec through the API, so its checks don't depend on
// random parts of the sample data.
import { spawn, execFileSync } from 'node:child_process'
import path from 'node:path'
import type { APIRequestContext } from '@playwright/test'
import { BASE_URL, E2E_DB } from './env'

type Body = Record<string, unknown>

async function send<T>(request: APIRequestContext, method: 'post' | 'put' | 'get', url: string, data?: Body): Promise<T> {
  const response = await request[method](`${BASE_URL}/api${url}`, data ? { data } : undefined)
  if (!response.ok()) throw new Error(`${method.toUpperCase()} ${url} failed: ${response.status()} ${await response.text()}`)
  return (await response.json()) as T
}

export interface Ref {
  id: number
  name: string
}

export const api = (request: APIRequestContext) => ({
  organization: (data: Body) => send<Ref>(request, 'post', '/organizations', data),
  contact: (data: Body) => send<Ref>(request, 'post', '/contacts', data),
  deal: (data: Body) => send<Ref & { stage: string }>(request, 'post', '/deals', data),
  activity: (data: Body) => send<{ id: number }>(request, 'post', '/activities', { type: 'note', ...data }),
  get: <T>(url: string) => send<T>(request, 'get', url),
  /** The id of the live record with this name. */
  idOf: async (kind: 'organizations' | 'contacts' | 'deals', name: string) => {
    const rows = await send<Ref[]>(request, 'get', `/${kind}`)
    const found = rows.find((r) => r.name === name)
    if (!found) throw new Error(`No ${kind} called ${name}`)
    return found.id
  },
})

/** Today and other days in this computer's local time, as "YYYY-MM-DD". */
export function isoDay(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const ROOT = path.resolve(__dirname, '..')

/**
 * Start a second, fresh API process on the end-to-end database and return
 * its address and a stop function. What it reads was saved to disk, which is
 * what a restart would show (R2).
 */
export async function startFreshServer(port = 8766): Promise<{ url: string; stop: () => void }> {
  const child = spawn('uv', ['run', 'uvicorn', 'backend.app.main:app', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    stdio: 'ignore',
  })
  const url = `http://127.0.0.1:${port}`
  const stop = () => {
    if (child.pid === undefined || child.exitCode !== null) return
    if (process.platform === 'win32') {
      // uv starts uvicorn as a child process: stop the whole tree.
      try {
        execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
      } catch {
        // Already gone.
      }
    } else {
      child.kill('SIGTERM')
    }
  }
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${url}/api/health`)
      if (res.ok) return { url, stop }
    } catch {
      // Not listening yet.
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  stop()
  throw new Error('The second API server did not start')
}
