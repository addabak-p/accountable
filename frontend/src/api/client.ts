// One fetch wrapper for the whole app. The API answers errors with
// {"error": "...", "fields": {...}} (spec 2.4); this turns them into ApiError.

export const NETWORK_MESSAGE = "Can't reach the Accountable server. Check that it is running, then try again."
export const NOT_FOUND_MESSAGE = 'This record no longer exists'

export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>
  readonly needsConfirmation: string | null

  constructor(
    status: number,
    message: string,
    fields: Record<string, string> = {},
    needsConfirmation: string | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
    this.needsConfirmation = needsConfirmation
  }

  get isNotFound() {
    return this.status === 404
  }

  get needsReopen() {
    return this.status === 409 && this.needsConfirmation === 'reopen'
  }
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.isNotFound

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

async function readError(response: Response): Promise<ApiError> {
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    // Not JSON (a proxy error page, for example): fall back to a plain message.
  }
  if (body && typeof body === 'object' && 'error' in body) {
    const b = body as { error: unknown; fields?: unknown; needs_confirmation?: unknown }
    return new ApiError(
      response.status,
      String(b.error),
      b.fields && typeof b.fields === 'object' ? (b.fields as Record<string, string>) : {},
      typeof b.needs_confirmation === 'string' ? b.needs_confirmation : null,
    )
  }
  if (response.status === 404) return new ApiError(404, NOT_FOUND_MESSAGE)
  // Vite's proxy answers 502/504 when the backend is down.
  if (response.status === 502 || response.status === 503 || response.status === 504)
    return new ApiError(0, NETWORK_MESSAGE)
  return new ApiError(response.status, 'Something went wrong. Try again.')
}

export async function api<T>(path: string, method: Method = 'GET', body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: { Accept: 'application/json' } }
  if (body !== undefined) {
    init.body = JSON.stringify(body)
    init.headers = { ...init.headers, 'Content-Type': 'application/json' } // S4
  }
  let response: Response
  try {
    response = await fetch(`/api${path}`, init)
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE)
  }
  if (!response.ok) throw await readError(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const query = (params: Record<string, string | number | null | undefined>) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
