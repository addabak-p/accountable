// S5: every link to a website goes through safeHref. Only http:// and
// https:// become links; anything else (javascript:, data:, ftp:, …) is shown
// as plain text.

export function safeHref(value: string | null | undefined): string | null {
  if (!value) return null
  const text = value.trim()
  if (!/^https?:\/\//i.test(text)) return null
  try {
    const url = new URL(text)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname) return null
    return url.href
  } catch {
    return null
  }
}

// A scheme such as "ftp:" or "javascript:" is left alone, so the API refuses it
// with its message instead of the form quietly turning it into a link.
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:(\/\/|(?!\d))/i

/** The form's auto-prefix: "acme.com" becomes "https://acme.com". */
export function withScheme(value: string): string {
  const text = value.trim()
  if (!text || HAS_SCHEME.test(text)) return text
  return `https://${text}`
}
