// Helpers for the pipeline board specs.
import type { Locator, Page } from '@playwright/test'

export interface Point {
  x: number
  y: number
}

export const column = (page: Page, stage: string) => page.locator(`section.col[data-stage="${stage}"]`)

/** A card, found by its accessible name ("Name, Stage, US$…"). */
export const card = (page: Page, name: string) => page.getByRole('article', { name: new RegExp(`^${escape(name)},`) })

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The names of the cards drawn in a column, top to bottom. */
export const cardNames = (page: Page, stage: string) =>
  column(page, stage)
    .locator('article.card .t')
    .allTextContents()

/** "US$96,000" → 9600000 cents. */
export const cents = (text: string | null) => Math.round(Number((text ?? '').replace(/[^0-9.]/g, '')) * 100)

export const columnValue = async (page: Page, stage: string) => cents(await column(page, stage).locator('.sum .v').textContent())
export const headerFigure = async (page: Page, testId: 'open-pipeline' | 'expected-revenue') =>
  cents(await page.getByTestId(testId).textContent())

/**
 * Drag with real mouse steps (R34): press on the card, move in small steps to
 * the drop point, and let go. `onTheWay` runs while the button is still held.
 *
 * Pass `to` as a function when the card starts near the board's left or right
 * edge: the board scrolls sideways while a card is held there, by an amount
 * that depends on the machine's speed, so the place is measured again once the
 * pointer is away from the edge.
 */
export async function drag(page: Page, source: Locator, to: Point | (() => Promise<Point>), onTheWay?: () => Promise<void>) {
  const box = (await source.boundingBox())!
  const from = { x: box.x + box.width / 2, y: box.y + 20 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 8, from.y + 8, { steps: 4 })
  let at = typeof to === 'function' ? await to() : to
  await page.mouse.move(at.x, at.y, { steps: 20 })
  if (typeof to === 'function') {
    at = await to()
    await page.mouse.move(at.x, at.y, { steps: 10 })
  }
  // One more small step so the last position is measured after any scroll settles.
  await page.mouse.move(at.x, at.y + 1, { steps: 2 })
  if (onTheWay) await onTheWay()
  await page.mouse.up()
}

/** A point just inside the top of a card: dropping there puts the dragged card above it. */
export async function aboveCard(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + 8 }
}

/** A point just inside the bottom of a card: dropping there puts the dragged card below it. */
export async function belowCard(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height - 8 }
}

/** A point in a column's empty space under its cards, or its middle when it's full. */
export async function intoColumn(page: Page, stage: string) {
  const box = (await column(page, stage).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
