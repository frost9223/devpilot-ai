import { expect, test } from '@playwright/test'

test('practice against the local MCP process, retry a question and resume progress', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Start challenge' }).click()
  await expect(page.getByText('Run the local MCP check to unlock this question.')).toBeVisible()
  await page.getByRole('button', { name: 'Run MCP check' }).click()
  await expect(page.getByText('Local MCP check passed')).toBeVisible({ timeout: 20000 })
  await expect(page.getByText('list_issues → get_issue → investigate')).toBeVisible()
  await page.getByRole('button', { name: 'The order includes two items.' }).click()
  await expect(page.getByRole('alert')).toContainText('Check the original')
  await page.getByRole('button', { name: /The return statement/ }).click()
  await expect(page.getByText('1 of 3 challenges complete')).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'Next challenge' }).click()
  for (const [id, answer] of [
    [125, '2 product lines, 5 units. Show 5'],
    [118, '$5, $0, $0'],
  ] as const) {
    await page.getByRole('link', { name: 'Open issue #' + id }).click()
    await page.getByRole('button', { name: 'Run investigation' }).click()
    await page.getByRole('button', { name: 'Open related challenge' }).click()
    await page.getByRole('button', { name: answer }).click()
    await page.getByRole('link', { name: id === 125 ? 'Next challenge' : 'View progress' }).click()
  }
  await expect(page.getByText('3 of 3 challenges complete')).toBeVisible()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Reset workspace' }).click()
  await page.getByRole('button', { name: 'Erase local data' }).click()
  await expect(page.getByText('0 of 3 challenges complete')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Investigate', exact: true })).toHaveCount(4)
})

test('mobile workspace and live comparison with a new coupon amount', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByRole('button', { name: 'New investigation' }).click()
  await page.getByRole('button', { name: /Discount applied twice/ }).click()
  await page.getByLabel('Coupon ($)').fill('11.99')
  await page.getByRole('button', { name: 'Compare results' }).click()
  await expect(page.getByRole('status')).toContainText('$56.02')
  await expect(page.getByRole('status')).toContainText('$68.01')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.getByRole('button', { name: 'Show navigation' }).click()
  await page.getByRole('link', { name: 'Copilot challenges' }).click()
  await expect(page.getByRole('heading', { name: 'Copilot challenges' })).toBeVisible()
})
