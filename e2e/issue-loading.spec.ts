import { expect, test } from '@playwright/test'

for (const source of ['this tab', 'another tab']) {
  test('Retry survives a workspace reset in ' + source, async ({ page, context }) => {
    await page.route('**/api/issues', (route) => route.fulfill({ status: 503 }), { times: 1 })
    await page.goto('/#/issues')
    const alert = page.getByRole('alert')
    const retry = alert.getByRole('button', { name: 'Retry' })
    await expect(alert).toContainText('Could not load the issue lab')
    await expect(retry).toBeVisible()

    const resetTab = source === 'this tab' ? page : await context.newPage()
    if (resetTab !== page) await resetTab.goto('/')
    await resetTab.getByRole('button', { name: 'Settings' }).click()
    await resetTab.getByRole('button', { name: 'Reset workspace' }).click()
    await resetTab.getByRole('button', { name: 'Erase local data' }).click()

    await expect(page).toHaveURL(/#\/overview$/)
    await expect(retry).toBeVisible()
    await expect(alert).toContainText('Could not load the issue lab')
    await retry.click()
    await expect(page.getByRole('heading', { name: /Issue queue/ })).toBeVisible()
    await expect(alert).toBeHidden()
  })
}
