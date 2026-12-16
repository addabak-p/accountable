import os from 'node:os'
import path from 'node:path'

// The end-to-end tests run the app on their own ports and their own database,
// so they never touch the user's data (R4) and can run beside `npm run dev`.
export const API_PORT = 8765
export const WEB_PORT = 5199
export const BASE_URL = `http://127.0.0.1:${WEB_PORT}`
export const API_URL = `http://127.0.0.1:${API_PORT}`
export const E2E_DB = path.join(os.tmpdir(), 'accountable-e2e', 'accountable.db')
