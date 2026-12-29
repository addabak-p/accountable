// Switches between light and dark mode (R56). The icon and label show the mode
// a click switches to.
import { useState } from 'react'
import { currentTheme, setTheme } from '../lib/theme'
import { Icon } from './Icon'

export function ThemeToggle() {
  const [theme, setShownTheme] = useState(currentTheme)
  const isDark = theme === 'dark'

  const switchTheme = () => {
    const next = isDark ? 'light' : 'dark'
    setTheme(next)
    setShownTheme(next)
  }

  return (
    <button type="button" className="theme-toggle" onClick={switchTheme}>
      <span className="i">
        <Icon name={isDark ? 'sun' : 'moon'} size={20} />
      </span>
      {isDark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
