// Criterion 8 and R7, on `seed:large` (500 organizations, 5,000 contacts,
// 2,000 deals), in the development build that `npm run dev` serves:
// - typing in a table's search updates it within 100 ms
// - sorting a column takes under 100 ms
// - the pipeline board opens in under 1 second
// - dragging a card stays smooth
// Times are taken in the page: from the key or pointer event's timestamp to
// the next frame after the page changed. Each figure is the median of a few
// tries, so one stall of this machine doesn't decide it; every try is
// attached to the test's results.
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

test.use({ sampleData: 'large' })

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!

/** Start timing at the next keydown or pointerdown; stop at the first frame after `selector` changes. */
async function arm(page: Page, selector: string) {
  await page.evaluate((sel) => {
    const w = window as unknown as { __t: { start: number | null; end: number | null } }
    w.__t = { start: null, end: null }
    const mark = (e: Event) => {
      if (w.__t.start === null) w.__t.start = e.timeStamp
    }
    document.addEventListener('keydown', mark, { capture: true, once: true })
    document.addEventListener('pointerdown', mark, { capture: true, once: true })
    const observer = new MutationObserver(() => {
      observer.disconnect()
      requestAnimationFrame(() => setTimeout(() => (w.__t.end = performance.now()), 0))
    })
    observer.observe(document.querySelector(sel)!, { childList: true, subtree: true, characterData: true })
  }, selector)
}

async function elapsed(page: Page) {
  await page.waitForFunction(() => (window as unknown as { __t: { end: number | null } }).__t.end !== null)
  return page.evaluate(() => {
    const t = (window as unknown as { __t: { start: number; end: number } }).__t
    return Math.round(t.end - t.start)
  })
}

function record(name: string, values: number[]) {
  test.info().annotations.push({ type: name, description: `${values.join(', ')} ms (median ${median(values)})` })
}

// Each letter narrows the list, so every keystroke changes the table.
const TABLES = [
  { path: '/contacts', search: 'Search contacts', letters: 'kim' },
  { path: '/deals', search: 'Search deals', letters: 'ret' },
  { path: '/organizations', search: 'Search organizations', letters: 'kes' },
]

for (const t of TABLES) {
  test(`${t.path}: search and sort under 100 ms (R7)`, async ({ page }) => {
    await page.goto(t.path)
    await expect(page.locator('table.data tbody tr.row').first()).toBeVisible()
    const box = page.getByRole('searchbox', { name: t.search })
    await box.focus()

    const typing: number[] = []
    for (const letter of t.letters) {
      await arm(page, '.table-panel')
      await page.keyboard.type(letter)
      typing.push(await elapsed(page))
    }
    for (let i = 0; i < t.letters.length; i++) {
      await arm(page, '.table-panel')
      await page.keyboard.press('Backspace')
      typing.push(await elapsed(page))
    }
    record('typing', typing)
    expect(median(typing), `typing: ${typing.join(', ')} ms`).toBeLessThan(100)

    const sorting: number[] = []
    const header = page.locator('table.data thead th').first().getByRole('button')
    for (let i = 0; i < 4; i++) {
      await arm(page, '.table-panel')
      await header.click()
      sorting.push(await elapsed(page))
    }
    record('sorting', sorting)
    expect(median(sorting), `sorting: ${sorting.join(', ')} ms`).toBeLessThan(100)
  })
}

test('the board opens in under 1 second (R7)', async ({ page }) => {
  const times: number[] = []
  for (let i = 0; i < 3; i++) {
    // From a page that hasn't loaded the deals, so the time includes fetching all 2,000.
    await page.goto('/organizations')
    await expect(page.locator('table.data tbody tr.row').first()).toBeVisible()
    await page.evaluate(() => {
      const w = window as unknown as { __open: number | null }
      w.__open = null
      document.addEventListener('pointerdown', (e) => (w.__open = e.timeStamp), { capture: true, once: true })
    })
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Pipeline' }).click()
    await expect(page.locator('article.card').first()).toBeVisible()
    times.push(
      await page.evaluate(
        () =>
          new Promise<number>((resolve) =>
            requestAnimationFrame(() => resolve(Math.round(performance.now() - (window as unknown as { __open: number }).__open))),
          ),
      ),
    )
  }
  record('board open', times)
  expect(median(times), `board open: ${times.join(', ')} ms`).toBeLessThan(1000)
  // Only the cards on screen are drawn (concern 11).
  expect(await page.locator('article.card').count()).toBeLessThan(150)
})

test('dragging a card stays smooth (R7)', async ({ page }) => {
  await page.goto('/pipeline')
  const source = page.locator('section.col[data-stage="new"] article.card').first()
  await expect(source).toBeVisible()
  const box = (await source.boundingBox())!
  await page.mouse.move(box.x + 100, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + 110, box.y + 30, { steps: 4 })
  await expect(source).toHaveClass(/dragging/)

  // Count the time between frames, and any task that blocks the page for over 50 ms, while the card moves across the board.
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __long: number[]; __on: boolean; __po: PerformanceObserver }
    w.__frames = []
    w.__long = []
    w.__on = true
    let last = performance.now()
    const tick = (now: number) => {
      w.__frames.push(now - last)
      last = now
      if (w.__on) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    w.__po = new PerformanceObserver((list) => list.getEntries().forEach((e) => w.__long.push(Math.round(e.duration))))
    w.__po.observe({ type: 'longtask' })
  })
  for (let i = 0; i < 80; i++) await page.mouse.move(box.x + 110 + i * 10, box.y + 30 + (i % 30) * 15)
  const result = await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __long: number[]; __on: boolean; __po: PerformanceObserver }
    w.__on = false
    w.__po.disconnect()
    const frames = w.__frames.slice(1).sort((a, b) => a - b)
    return { p95: Math.round(frames[Math.floor(frames.length * 0.95)]!), long: w.__long }
  })
  await page.keyboard.press('Escape')
  await page.mouse.up()

  test.info().annotations.push({ type: 'drag', description: `95th percentile frame ${result.p95} ms; long tasks: ${result.long.join(', ') || 'none'}` })
  // Smooth: 95% of frames within 34 ms (30 frames a second), and nothing blocks the page for 100 ms or more.
  expect(result.p95).toBeLessThanOrEqual(34)
  expect(result.long.filter((d) => d >= 100)).toEqual([])
})
