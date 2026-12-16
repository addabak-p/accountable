import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => vi.restoreAllMocks())

test('shows backend OK when health answers', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"status":"ok"}', { status: 200 }))
  render(<App />)
  expect(await screen.findByText('backend OK')).toBeInTheDocument()
})
