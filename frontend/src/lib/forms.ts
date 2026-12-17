// Helpers shared by the forms: the same limits as the API (S8), turning
// form text into request values, and putting the API's field errors (422)
// next to their fields (R8).
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../api/client'

export const LIMITS = { name: 200, text: 200, long: 10_000, email: 320, website: 320 }
export const MAX_VALUE_CENTS = 100_000_000_000_000 // below US$1 trillion

const tooLong = (max: number) => `Use ${max.toLocaleString('en-US')} characters or fewer`

export const requiredName = z.string().trim().min(1, 'Required').max(LIMITS.name, tooLong(LIMITS.name))
export const optionalText = (max = LIMITS.text) => z.string().trim().max(max, tooLong(max))

// The same rule as the API: something@something.something, no spaces.
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const optionalEmail = z
  .string()
  .trim()
  .max(LIMITS.email, tooLong(LIMITS.email))
  .refine((v) => v === '' || EMAIL_PATTERN.test(v), 'Enter an email address such as jane@example.com')

/** "" becomes null, so the API stores an empty value. */
export const blankToNull = (value: string | null | undefined) => {
  const text = (value ?? '').trim()
  return text === '' ? null : text
}

/** "48,500" or "US$48,500.50" to cents; null when it isn't a number. */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/us\$|\$|,|\s/gi, '')
  if (cleaned === '') return 0
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const [whole, cents = ''] = cleaned.split('.')
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'))
}

export const moneyText = z
  .string()
  .refine((v) => parseMoney(v) !== null, 'Enter an amount in US dollars, such as 48,500')
  .refine((v) => (parseMoney(v) ?? 0) < MAX_VALUE_CENTS, 'Enter an amount below US$1 trillion')

/** Cents to the text a person would type: 4850000 → "48,500". */
export function centsToText(cents: number): string {
  const whole = Math.floor(cents / 100).toLocaleString('en-US')
  const rest = cents % 100
  return rest ? `${whole}.${String(rest).padStart(2, '0')}` : whole
}

/**
 * Show the API's field errors next to their fields. Returns true if any field
 * was matched; the query client has already shown the message as a toast.
 */
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, Path<T>>,
): boolean {
  if (!(error instanceof ApiError) || error.status !== 422) return false
  let matched = false
  for (const [apiField, message] of Object.entries(error.fields)) {
    const field = fieldMap[apiField]
    if (field) {
      setError(field, { type: 'server', message })
      matched = true
    }
  }
  return matched
}
