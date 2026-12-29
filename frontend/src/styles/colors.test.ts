// R58, spec 2.6: every color is a token in tokens.css, or a stage color in
// lib/stages.ts. A color written anywhere else would not follow the mode.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const FRONTEND = path.resolve(__dirname, '../..')
const COLOR_FILES = ['src/styles/tokens.css', 'src/lib/stages.ts']
const FIXED_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl)a?\(|:\s*(?:white|black)\b/i

function filesIn(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    return statSync(full).isDirectory() ? filesIn(full) : [full]
  })
}

const relative = (file: string) => path.relative(FRONTEND, file).replaceAll('\\', '/')

it('no color is written outside tokens.css and stages.ts', () => {
  const files = [
    path.join(FRONTEND, 'index.html'),
    ...filesIn(path.join(FRONTEND, 'public')),
    ...filesIn(path.join(FRONTEND, 'src')),
  ].filter((file) => /\.(css|tsx?|js|html)$/.test(file) && !/\.test\.tsx?$/.test(file))
  expect(files.length).toBeGreaterThan(20)

  const fixed = files
    .filter((file) => !COLOR_FILES.includes(relative(file)))
    .flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, at: `${relative(file)}:${i + 1}` }))
        .filter(({ line }) => FIXED_COLOR.test(line))
        .map(({ line, at }) => `${at} ${line.trim()}`),
    )
  expect(fixed).toEqual([])
})

// Same in light and dark mode on purpose (spec 2.6, concern 21): fills that
// carry their own text color, and what sits on them or on the rail.
const SAME_IN_BOTH = [
  'rail',
  'rail-hover',
  'mist',
  'on-bright',
  'on-strong',
  'primary',
  'secondary',
  'tertiary',
  'info',
  'info-strong',
  'alert',
  'alert-strong',
  'won',
  'lost',
]

it('every color token has a dark value, or is listed as the same in both modes', () => {
  const css = readFileSync(path.join(__dirname, 'tokens.css'), 'utf8')
  const darkStart = css.indexOf(":root[data-theme='dark']")
  expect(darkStart).toBeGreaterThan(0)
  const colorTokens = (block: string) =>
    [...block.matchAll(/--([\w-]+):([^;]+);/g)]
      .filter(([, , value]) => FIXED_COLOR.test(value!))
      .map(([, name]) => name)
  const light = colorTokens(css.slice(0, darkStart))
  const dark = colorTokens(css.slice(darkStart))
  expect(light.length).toBeGreaterThan(30)
  expect([...dark, ...SAME_IN_BOTH].sort()).toEqual([...light].sort())
})
