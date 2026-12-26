// A form field with a visible label, and its error and duplicate warning
// linked to the input through aria-describedby (R48).
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Icon } from './Icon'

export interface FieldProps {
  id: string
  label: string
  error?: string
  warning?: ReactNode
  help?: ReactNode
  optional?: boolean
  /** The input. It gets id, aria-invalid and aria-describedby. */
  children: ReactElement<Record<string, unknown>>
}

export const errorId = (id: string) => `${id}-error`
export const warningId = (id: string) => `${id}-warning`
export const helpId = (id: string) => `${id}-help`

/** The ids that describe a field, for inputs placed outside <Field>. */
export function describedBy(id: string, parts: { error?: unknown; warning?: unknown; help?: unknown }) {
  const ids = [parts.error ? errorId(id) : null, parts.warning ? warningId(id) : null, parts.help ? helpId(id) : null]
  return ids.filter(Boolean).join(' ') || undefined
}

export function Field({ id, label, error, warning, help, optional, children }: FieldProps) {
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy(id, { error, warning, help }),
      })
    : children
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional ? <span className="optional"> (optional)</span> : null}
      </label>
      {control}
      {help ? (
        <span className="help" id={helpId(id)}>
          {help}
        </span>
      ) : null}
      {error ? (
        <span className="error" id={errorId(id)}>
          {error}
        </span>
      ) : null}
      {warning ? (
        <span className="warning" id={warningId(id)}>
          <Icon name="warning" size={14} />
          <span>{warning}</span>
        </span>
      ) : null}
    </div>
  )
}

export function FormButtons({
  submitLabel,
  busy,
  onCancel,
}: {
  submitLabel: string
  busy: boolean
  onCancel: () => void
}) {
  return (
    <div className="btns">
      <button type="button" className="btn quiet" onClick={onCancel} disabled={busy}>
        Cancel
      </button>
      <button type="submit" className="btn primary" disabled={busy}>
        {submitLabel}
      </button>
    </div>
  )
}

export function FormNote({ children }: { children: ReactNode }) {
  return <p className="form-note">{children}</p>
}
