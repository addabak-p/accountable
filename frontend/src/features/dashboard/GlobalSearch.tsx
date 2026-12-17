// R54: the dashboard search box. It's a combobox: typing opens a list of
// grouped results; `/` focuses it from anywhere on the page, the arrow keys
// move through the results, Enter opens the chosen record and Escape closes.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useContacts, useDeals, useOrganizations } from '../../api/hooks'
import { Icon, type IconName } from '../../components/Icon'
import { highlight, searchAll, type ResultKind, type SearchResult } from './search'

const ICONS: Record<ResultKind, IconName> = { deal: 'deals', organization: 'organizations', contact: 'contacts' }

function Marked({ text, query }: { text: string; query: string }) {
  const parts = highlight(text, query)
  if (!parts) return <>{text}</>
  return (
    <>
      {parts.before}
      <mark>{parts.match}</mark>
      {parts.after}
    </>
  )
}

/** `/` is for typing when focus is already in a text field. */
const typingIn = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

export function GlobalSearch() {
  const navigate = useNavigate()
  const deals = useDeals()
  const organizations = useOrganizations()
  const contacts = useContacts()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const listId = useId()
  const optionId = (i: number) => `${listId}-opt-${i}`

  const groups = useMemo(
    () => searchAll(query, { deals: deals.data ?? [], organizations: organizations.data ?? [], contacts: contacts.data ?? [] }),
    [query, deals.data, organizations.data, contacts.data],
  )
  const flat = useMemo(() => groups.flatMap((g) => g.results), [groups])
  const shown = open && query.trim() !== ''
  const current = Math.min(active, Math.max(flat.length - 1, 0))

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typingIn(document.activeElement)) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  function go(result: SearchResult) {
    setOpen(false)
    navigate(result.to)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!shown) setOpen(true)
      else if (flat.length) setActive((current + (e.key === 'ArrowDown' ? 1 : flat.length - 1)) % flat.length)
    } else if (e.key === 'Enter') {
      const chosen = flat[current]
      if (shown && chosen) {
        e.preventDefault()
        go(chosen)
      }
    } else if (e.key === 'Escape') {
      if (shown) {
        e.preventDefault()
        setOpen(false)
      }
    }
  }

  let index = -1
  return (
    <div
      className="search global-search"
      role="search"
      ref={box}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <Icon name="search" size={16} />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Search deals, organizations and contacts"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && flat.length ? optionId(current) : undefined}
        placeholder="Search deals, organizations, contacts"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {query ? (
        <button
          type="button"
          className="clear"
          aria-label="Clear search"
          onClick={() => {
            setQuery('')
            input.current?.focus()
          }}
        >
          <Icon name="close" size={14} />
        </button>
      ) : null}
      <kbd aria-hidden="true">/</kbd>
      <div className={shown ? 'results open' : 'results'}>
        <ul id={listId} role="listbox" aria-label="Search results">
          {groups.map((g) => (
            <li key={g.kind} role="presentation">
              <div className="g" id={`${listId}-${g.kind}`} aria-hidden="true">
                {g.title}
              </div>
              <ul role="group" aria-labelledby={`${listId}-${g.kind}`}>
                {g.results.map((r) => {
                  index += 1
                  const i = index
                  return (
                    <li
                      key={`${r.kind}-${r.id}`}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === current}
                      className={i === current ? 'sel' : undefined}
                      // Keep focus in the box, so the click isn't lost to a blur.
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(r)}
                    >
                      <span className="ic" aria-hidden="true">
                        <Icon name={ICONS[r.kind]} size={15} />
                      </span>
                      <span className="txt">
                        <span className="n">
                          <Marked text={r.name} query={query} />
                        </span>
                        <span className="s">
                          <Marked text={r.sub} query={query} />
                        </span>
                      </span>
                      <span className="r mono">{r.right ?? ''}</span>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
        {shown && flat.length === 0 ? <div className="none">Nothing matches “{query.trim()}”.</div> : null}
        {flat.length ? <div className="foot">Enter to open · Esc to close</div> : null}
      </div>
    </div>
  )
}
