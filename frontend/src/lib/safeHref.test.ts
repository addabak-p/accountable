import { describe, expect, test } from 'vitest'
import { safeHref, withScheme } from './safeHref'

describe('safeHref (S5)', () => {
  test('http and https become links', () => {
    expect(safeHref('https://acme.example')).toBe('https://acme.example/')
    expect(safeHref('http://acme.example/about')).toBe('http://acme.example/about')
    expect(safeHref('  HTTPS://Acme.example  ')).toBe('https://acme.example/')
  })

  test.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'ftp://files.example',
    'file:///etc/passwd',
    'mailto:jane@example.com',
    'acme.example',
    '//acme.example',
    'https://',
    'http:/acme.example',
    '',
    null,
    undefined,
  ])('%s is not a link', (value) => {
    expect(safeHref(value)).toBeNull()
  })
})

describe('withScheme: the form adds https:// to a bare domain', () => {
  test.each([
    ['acme.com', 'https://acme.com'],
    ['  acme.com/about ', 'https://acme.com/about'],
    ['www.acme.com', 'https://www.acme.com'],
    ['localhost:8080', 'https://localhost:8080'],
  ])('%s becomes %s', (input, output) => {
    expect(withScheme(input)).toBe(output)
  })

  test.each([
    'https://acme.com',
    'http://acme.com',
    'javascript:alert(1)',
    'ftp://files.example',
    'data:text/plain,hi',
  ])('%s is left alone', (input) => {
    expect(withScheme(input)).toBe(input)
  })

  test('empty stays empty', () => {
    expect(withScheme('   ')).toBe('')
  })
})
