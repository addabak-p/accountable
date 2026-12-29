// Applies the saved light or dark mode before the page first draws (R57). It
// is a file of its own because the security policy blocks inline scripts (S6).
// The key is the one src/lib/theme.ts saves under.
try {
  if (localStorage.getItem('accountable-theme') === 'dark') document.documentElement.dataset.theme = 'dark'
} catch {
  // The browser blocks localStorage: stay in light mode.
}
