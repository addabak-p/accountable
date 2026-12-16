import { expect, test } from '@playwright/test'

test('the app opens and reaches the backend', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('backend OK')).toBeVisible()
})
