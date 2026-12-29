// R49: text contrast is at least 4.5:1, and 3:1 for large text, chart marks and
// the focus ring. This reads the colors from tokens.css and lib/stages.ts and
// checks every pairing the app uses, in light and dark mode, so a token change that breaks contrast
// fails here.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { STAGES } from '../lib/stages'

const css = readFileSync(path.join(__dirname, 'tokens.css'), 'utf8')
const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`)
  return css.slice(start, css.indexOf('}', start))
}
const light = block(':root')
const dark = block(":root[data-theme='dark']")
/** The blocks to look a token up in: dark mode falls back to the light value. */
const MODES = { light: [light], dark: [dark, light] }

type RGB = [number, number, number]
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
const channel = (v: number) => {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const luminance = ([r, g, b]: RGB) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
export const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}
/** A color laid over another at the given opacity, as the board's column tints are. */
const over = (top: RGB, base: RGB, alpha: number): RGB => top.map((c, i) => c * alpha + base[i]! * (1 - alpha)) as RGB

/** A token's color, and how opaque it is. */
function readToken(blocks: string[], name: string): { color: RGB; alpha: number } {
  for (const values of blocks) {
    const value = values.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]
    if (!value) continue
    if (/^#[0-9a-f]{6}$/i.test(value)) return { color: rgb(value), alpha: 1 }
    const parts = value.match(/^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/)
    if (parts) return { color: parts.slice(1, 4).map(Number) as RGB, alpha: Number(parts[4]) }
    throw new Error(`--${name} is not a color: ${value}`)
  }
  throw new Error(`No value for --${name}`)
}

for (const [mode, blocks] of Object.entries(MODES)) {
  /** An opaque token. */
  const token = (name: string) => {
    const { color, alpha } = readToken(blocks, name)
    if (alpha !== 1) throw new Error(`--${name} is see-through: use tokenOver`)
    return color
  }
  /** A see-through token, as it looks over a color. */
  const tokenOver = (name: string, base: RGB) => {
    const { color, alpha } = readToken(blocks, name)
    return over(color, base, alpha)
  }

  const surfaces = { panel: token('panel'), bg: token('bg'), wash: token('wash'), raised: token('raised') }
  // Each board column is its stage color at --column-tint over the page background.
  const tintShare = Number(blocks.map((b) => b.match(/--column-tint: ([\d.]+)%/)?.[1]).find(Boolean)) / 100
  const columns = STAGES.map((s) => ({ name: s.name, tint: over(rgb(s.color), surfaces.bg, tintShare) }))

  describe(`${mode} mode: text tokens on every surface (4.5:1)`, () => {
    for (const text of ['ink', 'ink-muted', 'info-text', 'primary-text', 'secondary-text', 'alert-text']) {
      for (const [name, surface] of Object.entries(surfaces)) {
        it(`--${text} on --${name}`, () => {
          expect(contrast(token(text), surface)).toBeGreaterThanOrEqual(4.5)
        })
      }
    }
  })

  describe(`${mode} mode: text on filled backgrounds (4.5:1)`, () => {
    const pairs: [string, RGB, RGB][] = [
      ['white on Raspberry badges, delete buttons and error toasts', token('on-strong'), token('alert-strong')],
      ['white on Cerulean info buttons', token('on-strong'), token('info-strong')],
      ['white on toasts and tooltips', token('on-strong'), token('message')],
      ['white on the rail, for the active section', token('on-strong'), token('rail')],
      ['Sea Mist rail labels', token('mist'), token('rail')],
      ['Midnight on Sea Green primary buttons', token('on-bright'), token('primary')],
      ["the current stage's button", token('on-selected'), token('selected')],
      ['the Lead badge', token('ink'), token('lead-tint')],
      ['the Qualified badge', token('ink'), token('qualified-tint')],
      ['the Customer badge', token('ink'), token('customer-tint')],
      ['the legend under the pointer', token('ink'), token('legend-hover')],
      ['the legend’s deal counts under the pointer', token('ink-muted'), token('legend-hover')],
      ['the search highlight', token('on-highlight'), tokenOver('highlight', surfaces.raised)],
      ['the search highlight on the chosen result', token('on-highlight'), tokenOver('highlight', surfaces.wash)],
    ]
    for (const [name, fg, bg] of pairs) {
      it(name, () => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5))
    }
    // The funnel's "n deals" labels sit on a chip over the stage colors.
    for (const s of STAGES) {
      it(`funnel label on its chip over ${s.name}`, () =>
        expect(contrast(token('ink'), tokenOver('chart-chip', rgb(s.color)))).toBeGreaterThanOrEqual(4.5))
    }
  })

  describe(`${mode} mode: the board's tinted columns (4.5:1)`, () => {
    for (const { name, tint } of columns) {
      // Column text is full ink: --ink-muted falls to about 4.0:1 on the light tints.
      it(`text on the ${name} column`, () => expect(contrast(token('ink'), tint)).toBeGreaterThanOrEqual(4.5))
      // Not a WCAG rule: the light board's weakest pair is 1.18:1, and dark mode must not be flatter.
      it(`cards stand out from the ${name} column`, () =>
        expect(contrast(surfaces.panel, tint)).toBeGreaterThanOrEqual(mode === 'dark' ? 1.4 : 1.15))
      it(`the count on the ${name} column`, () =>
        expect(contrast(token('ink'), tokenOver('count-chip', tint))).toBeGreaterThanOrEqual(4.5))
    }
  })

  describe(`${mode} mode: chart marks and the focus ring (3:1)`, () => {
    for (const s of STAGES) {
      it(`${s.name} mark outline on a panel`, () =>
        expect(contrast(rgb(s.edge), surfaces.panel)).toBeGreaterThanOrEqual(3))
    }
    it('the revenue line on a panel', () => {
      expect(contrast(token('info'), surfaces.panel)).toBeGreaterThanOrEqual(3)
    })
    for (const [name, surface] of Object.entries(surfaces)) {
      it(`the Cerulean focus ring on --${name}`, () => {
        expect(contrast(token('info'), surface)).toBeGreaterThanOrEqual(3)
      })
    }
    for (const { name, tint } of columns) {
      it(`the focus ring and drop line on the ${name} column`, () => {
        expect(contrast(token('column-mark'), tint)).toBeGreaterThanOrEqual(3)
      })
    }
    it('the Sea Green focus ring on the rail', () => {
      expect(contrast(token('primary'), token('rail'))).toBeGreaterThanOrEqual(3)
    })
  })
}
