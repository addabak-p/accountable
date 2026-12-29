// The app shell (spec 2.5, mockup D): the Midnight rail with the Sea Green
// "A" mark, five sections and the light and dark mode toggle, and the main area
// on the page background.
import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { ThemeToggle } from './ThemeToggle'
import { Toaster } from './Toast'

export const SECTIONS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/organizations', label: 'Organizations', icon: 'organizations' },
  { to: '/contacts', label: 'Contacts', icon: 'contacts' },
  { to: '/deals', label: 'Deals', icon: 'deals' },
  { to: '/pipeline', label: 'Pipeline', icon: 'pipeline' },
]

export function Rail() {
  return (
    <div className="rail">
      <div className="logo" aria-hidden="true">
        A
      </div>
      <nav aria-label="Sections">
        {SECTIONS.map((s) => (
          // NavLink sets aria-current="page" and the "active" class; "/" matches only itself.
          <NavLink key={s.to} to={s.to} end={s.to === '/'}>
            <span className="i">
              <Icon name={s.icon} size={20} />
            </span>
            {s.label}
          </NavLink>
        ))}
      </nav>
      <ThemeToggle />
    </div>
  )
}

export function AppShell() {
  const location = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const shownPath = useRef(location.pathname)

  // After moving to another page, start keyboard and screen reader users at
  // the top of the new page instead of on the link they used (R47). Compared
  // with the last path, not a "first run" flag: React's StrictMode runs this
  // effect twice on load, and the page must not take focus on load.
  useEffect(() => {
    if (shownPath.current === location.pathname) return
    shownPath.current = location.pathname
    mainRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Rail />
      <main id="main" className="page" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
      <Toaster />
    </div>
  )
}
