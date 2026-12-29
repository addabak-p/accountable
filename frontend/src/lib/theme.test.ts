import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { STORAGE_KEY, currentTheme, setTheme } from './theme'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
afterEach(() => vi.restoreAllMocks())

it('is light until dark mode is chosen', () => {
  expect(currentTheme()).toBe('light')
})

it('switching sets the root element and saves the choice (R57)', () => {
  setTheme('dark')
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  expect(currentTheme()).toBe('dark')
  expect(localStorage.getItem(STORAGE_KEY)).toBe('dark')

  setTheme('light')
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  expect(currentTheme()).toBe('light')
  expect(localStorage.getItem(STORAGE_KEY)).toBe('light')
})

it('still switches when the browser blocks localStorage (R57)', () => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Access is denied', 'SecurityError')
  })
  setTheme('dark')
  expect(currentTheme()).toBe('dark')
})
