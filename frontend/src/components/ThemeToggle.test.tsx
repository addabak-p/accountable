// R56: the toggle's label and icon in each mode, by mouse and keyboard.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { currentTheme, setTheme } from '../lib/theme'
import { ThemeToggle } from './ThemeToggle'

beforeEach(() => setTheme('light'))

const iconMarkup = () => screen.getByRole('button').querySelector('svg')?.innerHTML

test('the label and icon show the mode a click switches to', async () => {
  const user = userEvent.setup()
  render(<ThemeToggle />)
  const moon = iconMarkup()

  await user.click(screen.getByRole('button', { name: 'Dark mode' }))
  expect(currentTheme()).toBe('dark')
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
  expect(iconMarkup()).not.toBe(moon)

  await user.click(screen.getByRole('button', { name: 'Light mode' }))
  expect(currentTheme()).toBe('light')
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
  expect(iconMarkup()).toBe(moon)
})

test('it starts from the mode the page is already in', () => {
  setTheme('dark')
  render(<ThemeToggle />)
  expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
})

test('Enter and Space both switch the mode, and focus stays on the toggle', async () => {
  const user = userEvent.setup()
  render(<ThemeToggle />)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(currentTheme()).toBe('dark')
  await user.keyboard(' ')
  expect(currentTheme()).toBe('light')
  expect(screen.getByRole('button', { name: 'Dark mode' })).toHaveFocus()
})
