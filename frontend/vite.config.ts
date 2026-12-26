/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? '5173')

// S6: only the app's own scripts, styles, fonts and API. Vite's dev server
// needs inline scripts (React refresh) and a websocket for reloads, so those
// two allowances exist in development only.
const csp = (dev: boolean) =>
  [
    "default-src 'self'",
    dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data:",
    dev ? `connect-src 'self' ws://127.0.0.1:${webPort} ws://localhost:${webPort}` : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    headers: { 'Content-Security-Policy': csp(true) },
    proxy: {
      '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    headers: { 'Content-Security-Policy': csp(false) },
    proxy: {
      '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // A leftover test.only would quietly skip every other test: fail instead.
    allowOnly: false,
    setupFiles: ['./src/test-setup.ts'],
    // Threads, not one process per file: on this Windows machine starting a
    // process per file sometimes timed out ("Timeout waiting for worker").
    pool: 'threads',
    coverage: {
      // Every source file counts, including those no test loads.
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/test-utils.tsx'],
      reporter: ['text-summary'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
