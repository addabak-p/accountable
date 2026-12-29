// Light or dark mode (R56, R57). The page's root element holds the mode and
// tokens.css does the rest. public/theme.js applies the saved mode on loading.

export type Theme = 'light' | 'dark'

/** Also written in public/theme.js, which can't import it. */
export const STORAGE_KEY = 'accountable-theme'

export const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

export function setTheme(theme: Theme) {
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The browser blocks localStorage: the mode lasts until the page is reloaded.
  }
}
