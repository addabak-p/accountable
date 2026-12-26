// Organization and contact pickers (spec 2.5): a button that opens a search
// box and a list. Type to filter, arrow keys to move, Enter to choose,
// Escape to close. It can be cleared. Options keep the caller's order and
// groups, so a deal form can list the organization's contacts first (concern 4).
import * as Popover from '@radix-ui/react-popover'
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from './Icon'

export interface SelectOption {
  value: number
  label: string
  hint?: string | null
  group?: string
}

export interface SearchableSelectProps {
  id: string
  value: number | null
  onChange: (value: number | null) => void
  options: readonly SelectOption[]
  placeholder?: string
  /** Names what is being cleared, for the clear button: "Clear organization". */
  clearLabel: string
  invalid?: boolean
  describedBy?: string
  onBlur?: () => void
  disabled?: boolean
}

/** More than this many matches are cut off with a note to keep typing (5,000 contacts, R7). */
export const MAX_SHOWN = 100

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Choose…',
  clearLabel,
  invalid,
  describedBy,
  onBlur,
  disabled,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const optionId = (i: number) => `${listId}-opt-${i}`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value])

  const matches = useMemo(() => {
    const needle = text.trim().toLowerCase()
    const found = needle
      ? options.filter((o) => o.label.toLowerCase().includes(needle) || (o.hint ?? '').toLowerCase().includes(needle))
      : options
    return found
  }, [options, text])
  const shown = matches.slice(0, MAX_SHOWN)

  function openList(next: boolean) {
    setOpen(next)
    if (next) {
      setText('')
      const index = options.findIndex((o) => o.value === value)
      setActive(index >= 0 && index < MAX_SHOWN ? index : 0)
    }
  }

  function choose(option: SelectOption) {
    onChange(option.value)
    setOpen(false)
  }

  function moveTo(index: number) {
    const next = Math.max(0, Math.min(shown.length - 1, index))
    setActive(next)
    // Keep the active option in view. (Not every environment has scrollIntoView, so call it only if present.)
    document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' })
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveTo(active + 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveTo(active - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      moveTo(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      moveTo(shown.length - 1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (shown[active]) choose(shown[active])
    }
    // Escape is handled by Radix: it closes and returns focus to the button.
  }

  return (
    <div className="select-wrap">
      <Popover.Root open={open} onOpenChange={openList}>
        <Popover.Trigger asChild>
          <button
            ref={triggerRef}
            id={id}
            type="button"
            className="select-trigger"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            onBlur={() => !open && onBlur?.()}
            disabled={disabled}
          >
            {selected ? <span>{selected.label}</span> : <span className="placeholder">{placeholder}</span>}
            <Icon name="chevronDown" size={16} />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="select-pop" align="start" sideOffset={4} onCloseAutoFocus={() => onBlur?.()}>
            <input
              type="text"
              role="combobox"
              aria-label="Search"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={shown[active] ? optionId(active) : undefined}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              placeholder="Type to search"
            />
            <ul id={listId} role="listbox" ref={listRef} aria-label="Options">
              {shown.length === 0 ? <li className="none">No matches</li> : null}
              {shown.map((option, i) => {
                const heading = option.group !== shown[i - 1]?.group ? option.group : null
                return [
                  heading ? (
                    <li key={`g-${heading}`} className="group" role="presentation">
                      {heading}
                    </li>
                  ) : null,
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- focus stays in the search box, which handles the keys
                  <li
                    key={option.value}
                    id={optionId(i)}
                    role="option"
                    aria-selected={option.value === value}
                    className={i === active ? 'active' : undefined}
                    onMouseEnter={() => setActive(i)}
                    // mousedown, so the input keeps focus until the choice is made
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(option)}
                  >
                    <span>{option.label}</span>
                    {option.hint ? <span className="hint">{option.hint}</span> : null}
                  </li>,
                ]
              })}
              {matches.length > shown.length ? (
                <li className="none" role="presentation">
                  Showing {shown.length} of {matches.length}. Type to narrow the list.
                </li>
              ) : null}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {value !== null && !disabled ? (
        <button
          type="button"
          className="icon-btn"
          aria-label={clearLabel}
          onClick={() => {
            onChange(null)
            triggerRef.current?.focus()
          }}
        >
          <Icon name="close" size={16} />
        </button>
      ) : null}
    </div>
  )
}
