// R35: every card can be moved from the keyboard. Space picks it up, the
// arrow keys move it, Space drops it, Escape cancels; the ⋯ "Move to…" menu
// lists the six stages. R15 and concern 1: reopening from the keyboard asks
// first, offers a new close date, and Cancel puts focus back on the card.
import { api, isoDay } from './api'
import { card, cardNames, column } from './board'
import { expect, test } from './fixtures'

interface DealRow {
  id: number
  stage: string
  probability: number
  close_date: string | null
}

test('Space, arrows and Space move a card (R35)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Keys Co' })
  await a.deal({ name: 'Keys second', organization_id: org.id, stage: 'qualified' })
  await a.deal({ name: 'Keys first', organization_id: org.id, stage: 'qualified' })
  const moving = await a.deal({ name: 'Keys mover', organization_id: org.id, stage: 'new' })

  await page.goto('/pipeline')
  await card(page, 'Keys mover').focus()
  await page.keyboard.press('Space')
  await expect(card(page, 'Keys mover')).toHaveClass(/dragging/)
  await expect(page.getByText(/^Picked up Keys mover\. New, position 1 of/)).toBeAttached()

  await page.keyboard.press('ArrowRight')
  await expect(column(page, 'qualified')).toHaveClass(/over/)
  await expect(page.getByText(/^Qualified, position 1 of \d+$/)).toBeAttached()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Qualified, position 2 of \d+$/)).toBeAttached()
  await page.keyboard.press('Space')

  await expect(page.getByText('Moved Keys mover from New to Qualified')).toBeVisible()
  await expect(column(page, 'qualified').getByRole('article', { name: /^Keys mover,/ })).toBeFocused()
  expect((await cardNames(page, 'qualified')).slice(0, 3)).toEqual(['Keys first', 'Keys mover', 'Keys second'])
  expect(await a.get<DealRow>(`/deals/${moving.id}`)).toMatchObject({ stage: 'qualified', probability: 10 })
})

test('Escape cancels a keyboard move', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Escape Co' })
  const deal = await a.deal({ name: 'Stay put', organization_id: org.id, stage: 'new' })

  await page.goto('/pipeline')
  await card(page, 'Stay put').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(column(page, 'proposal')).toHaveClass(/over/)
  await page.keyboard.press('Escape')

  await expect(page.locator('section.col.over')).toHaveCount(0)
  await expect(card(page, 'Stay put')).not.toHaveClass(/dragging/)
  await expect(column(page, 'new').getByRole('article', { name: /^Stay put,/ })).toBeFocused()
  await expect(page.getByText('Move cancelled. Stay put is back in New.')).toBeAttached()
  expect((await a.get<DealRow>(`/deals/${deal.id}`)).stage).toBe('new')
})

test('Enter on a card opens the deal (R38)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Enter Co' })
  const deal = await a.deal({ name: 'Enter deal', organization_id: org.id })
  await page.goto('/pipeline')
  await card(page, 'Enter deal').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
})

test('the Move to… menu moves a card to the top of a column (R35)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Menu Co' })
  const deal = await a.deal({ name: 'Menu mover', organization_id: org.id, stage: 'new' })

  await page.goto('/pipeline')
  await card(page, 'Menu mover').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Move Menu mover to another stage' })).toBeFocused()
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem')).toHaveCount(6)
  await expect(menu.getByRole('menuitem', { name: /^New/ })).toHaveAttribute('aria-disabled', 'true')
  await menu.getByRole('menuitem', { name: 'Negotiation' }).focus()
  await page.keyboard.press('Enter')

  await expect(page.getByText('Moved Menu mover from New to Negotiation')).toBeVisible()
  await expect(menu).toBeHidden()
  expect((await cardNames(page, 'negotiation'))[0]).toBe('Menu mover')
  await expect(card(page, 'Menu mover')).toBeFocused()
  expect(await a.get<DealRow>(`/deals/${deal.id}`)).toMatchObject({ stage: 'negotiation', probability: 40 })
})

test('reopening from the keyboard asks first; Cancel restores the card and focus (R15, concern 1)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Keyboard reopen Co' })
  const won = await a.deal({ name: 'Closed one', organization_id: org.id, stage: 'won' })

  await page.goto('/pipeline')
  // Space, then left from Won to Negotiation, then Space.
  await card(page, 'Closed one').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Space')
  const dialog = page.getByRole('dialog', { name: 'Reopen Closed one?' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('It will move from Won to Negotiation, and its close date will be cleared.')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(column(page, 'won').getByRole('article', { name: /^Closed one,/ })).toBeFocused()
  expect((await a.get<DealRow>(`/deals/${won.id}`)).stage).toBe('won')

  // Through the menu this time, with no new close date.
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: 'Proposal' }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('New expected close date (optional)')).toBeFocused()
  await dialog.getByRole('button', { name: 'Reopen deal' }).click()

  await expect(page.getByText('Reopened Closed one from Won to Proposal')).toBeVisible()
  const reopened = column(page, 'proposal').getByRole('article', { name: /^Closed one,/ })
  await expect(reopened).toContainText('No close date')
  await expect(reopened).toBeFocused()
  expect(await a.get<DealRow>(`/deals/${won.id}`)).toMatchObject({ stage: 'proposal', probability: 20, close_date: null })
})

test('a keyboard reopen can set a new close date', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Dated reopen Co' })
  const lost = await a.deal({ name: 'Lost and found', organization_id: org.id, stage: 'lost' })

  await page.goto('/pipeline')
  await card(page, 'Lost and found').focus()
  await page.keyboard.press('Space')
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
  await expect(column(page, 'new')).toHaveClass(/over/)
  await page.keyboard.press('Space')
  const dialog = page.getByRole('dialog', { name: 'Reopen Lost and found?' })
  await dialog.getByLabel('New expected close date (optional)').fill(isoDay(14))
  await dialog.getByRole('button', { name: 'Reopen deal' }).click()

  await expect(page.getByText('Reopened Lost and found from Lost to New')).toBeVisible()
  expect(await a.get<DealRow>(`/deals/${lost.id}`)).toMatchObject({ stage: 'new', probability: 5, close_date: isoDay(14) })
})

// The tests above put focus on a card in code. A person can't, so these use
// only what a person has: the keys, starting from a freshly opened page.
test('from a fresh page, the arrow keys alone reach any card, and Space moves it (R35)', async ({ page, request }) => {
  const a = api(request)
  const org = await a.organization({ name: 'Real keys Co' })
  await a.deal({ name: 'Real below', organization_id: org.id, stage: 'new' })
  const top = await a.deal({ name: 'Real top', organization_id: org.id, stage: 'new' })
  await a.deal({ name: 'Real lost', organization_id: org.id, stage: 'lost' })

  await page.goto('/pipeline')
  await expect(card(page, 'Real top')).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect(card(page, 'Real top')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(card(page, 'Real below')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(card(page, 'Real top')).toBeFocused()
  for (const stage of ['qualified', 'proposal', 'negotiation', 'won', 'lost']) {
    await page.keyboard.press('ArrowRight')
    await expect(column(page, stage).locator('article:focus')).toHaveCount(1)
  }
  // Lost starts off to the right of the window: it scrolls into view.
  await expect(card(page, 'Real lost')).toBeInViewport({ ratio: 0.9 })
  for (const stage of ['won', 'negotiation', 'proposal', 'qualified', 'new']) {
    await page.keyboard.press('ArrowLeft')
    await expect(column(page, stage).locator('article:focus')).toHaveCount(1)
  }

  // Picking up says so on screen, with the keys to use.
  await page.keyboard.press('Space')
  await expect(page.locator('.moving')).toContainText('Moving Real top: New, position 1 of')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.moving')).toContainText('Qualified, position 1 of')
  await page.keyboard.press('Space')
  await expect(page.getByText('Moved Real top from New to Qualified')).toBeVisible()
  await expect(page.locator('.moving')).toHaveCount(0)
  expect((await a.get<DealRow>(`/deals/${top.id}`)).stage).toBe('qualified')
})

test('the arrow keys start on the board after a click on empty space, and "/" goes to its search', async ({ page }) => {
  await page.goto('/pipeline')
  await column(page, 'new').locator('.h').click()
  await page.keyboard.press('ArrowDown')
  await expect(column(page, 'new').locator('article').first()).toBeFocused()
  await page.keyboard.press('/')
  await expect(page.getByRole('searchbox', { name: 'Search the board' })).toBeFocused()
})

test('holding Space picks a card up once, not over and over', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.locator('article.card').first()).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('article.card:focus')).toHaveCount(1)
  for (let i = 0; i < 5; i++) {
    await page.keyboard.down('Space') // after the first, these are the key repeating
    await expect(page.locator('article.card.dragging')).toHaveCount(1)
  }
  await page.keyboard.up('Space')
  await expect(page.locator('article.card.dragging')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('article.card.dragging')).toHaveCount(0)
})
