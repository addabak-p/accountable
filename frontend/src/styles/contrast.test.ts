// R49: text contrast is at least 4.5:1, and 3:1 for large text, chart marks and
// the focus ring. This reads the colors from tokens.css and lib/stages.ts and
// checks every pairing the app uses, so a token change that breaks contrast
// fails here.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { STAGES } from '../lib/stages'

const css = readFileSync(path.join(__dirname, 'tokens.css'), 'utf8')
// Light mode only (R5): the first :root block.
const light = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')))
const token = (name: string) => {
  const m = light.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))
  if (!m) throw new Error(`No hex value for --${name}`)
  return m[1]!
}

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

const WHITE = rgb('#FFFFFF')
const surfaces = { panel: rgb(token('panel')), bg: rgb(token('bg')), wash: rgb(token('wash')) }

describe('text tokens on every surface (4.5:1)', () => {
  for (const text of ['ink', 'ink-muted', 'info-text', 'primary-text', 'secondary-text', 'alert-strong']) {
    for (const [name, surface] of Object.entries(surfaces)) {
      it(`--${text} on --${name}`, () => {
        expect(contrast(rgb(token(text)), surface)).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})

describe('text on filled backgrounds (4.5:1)', () => {
  const pairs: [string, RGB, RGB][] = [
    ['white on Raspberry badges and delete buttons', WHITE, rgb(token('alert-strong'))],
    ['white on Cerulean info buttons', WHITE, rgb(token('info-text'))],
    ['white on Midnight toasts and tooltips', WHITE, rgb(token('ink'))],
    ['Midnight on Sea Green primary buttons', rgb(token('ink')), rgb(token('primary'))],
    ['Sea Mist rail labels on Midnight', rgb(token('mist')), rgb(token('ink'))],
    ['Midnight on the Lead badge', rgb(token('ink')), rgb('#E4F0F4')],
    ['Midnight on the Qualified badge', rgb(token('ink')), rgb('#FFF1D1')],
    ['Midnight on the Customer badge', rgb(token('ink')), rgb('#D7F6EC')],
    ['Midnight on the search highlight', rgb(token('ink')), over(rgb('#FFC145'), WHITE, 0.45)],
  ]
  for (const [name, fg, bg] of pairs) {
    it(name, () => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5))
  }
  // The funnel's "n deals" labels sit on a 90% white chip over the stage colors.
  for (const s of STAGES) {
    it(`funnel label on its chip over ${s.name}`, () =>
      expect(contrast(rgb(token('ink')), over(WHITE, rgb(s.color), 0.9))).toBeGreaterThanOrEqual(4.5))
  }
})

describe("the board's tinted columns (4.5:1)", () => {
  // Each column is its stage color at 0x26 (about 15%) over the page background.
  for (const s of STAGES) {
    const tint = over(rgb(s.color), surfaces.bg, 0x26 / 255)
    // Column text is full Midnight: --ink-muted falls to about 4.0:1 on these tints.
    it(`Midnight text on the ${s.name} column`, () =>
      expect(contrast(rgb(token('ink')), tint)).toBeGreaterThanOrEqual(4.5))
  }
})

describe('chart marks and the focus ring (3:1)', () => {
  for (const s of STAGES) {
    it(`${s.name} mark outline on white`, () => expect(contrast(rgb(s.edge), WHITE)).toBeGreaterThanOrEqual(3))
  }
  it('the Cerulean focus ring on every surface', () => {
    for (const surface of Object.values(surfaces))
      expect(contrast(rgb(token('info')), surface)).toBeGreaterThanOrEqual(3)
  })
  it('the Sea Green focus ring on the Midnight rail', () => {
    expect(contrast(rgb(token('primary')), rgb(token('ink')))).toBeGreaterThanOrEqual(3)
  })
})
