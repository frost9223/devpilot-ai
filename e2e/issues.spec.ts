import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Issue queue/ })).toBeVisible()
})

test('filter a checkout issue, verify the fix and export the saved PR draft', async ({ page }) => {
  const issue = 'Discount applied twice at checkout'
  const cart = page.getByRole('link', { name: /Cart count ignores item quantity/ })
  await expect(cart).toBeVisible()
  await page.getByRole('combobox', { name: 'Filter by priority' }).selectOption('High')
  await expect(cart).toHaveCount(0)
  await page.getByRole('link', { name: issue }).click()
  await expect(page).toHaveURL(/#\/issues\/128$/)
  await page.getByRole('button', { name: 'Run investigation' }).click()

  await expect(page).toHaveURL(/#\/investigations\/128$/)
  await expect(page.getByText('3/4 original')).toBeVisible()
  await expect(page.getByText('4/4 patched')).toBeVisible()
  const coupon = page.getByRole('row').filter({ hasText: '$10 off an $80 order' })
  await expect(coupon.getByRole('cell')).toHaveText([
    '$10 off an $80 order',
    '$70.00',
    '$60.00',
    '$70.00',
  ])
  await expect(
    page.getByText('-    return max(0, total - discount)', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('+    return max(0, total)', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Prepare PR draft' }).click()
  await expect(page).toHaveURL(/#\/drafts\/128$/)
  const title = page.getByRole('textbox', { name: 'Pull request title' })
  const description = page.getByRole('textbox', { name: 'Description' })
  await expect(description).toHaveValue(/4\/4/)
  const editedTitle = 'Prevent double discounts on orders'
  const editedBody = (await description.inputValue()) + '\n\nVerified with an $80 order.'
  await title.fill(editedTitle)
  await description.fill(editedBody)
  await page.reload()
  await expect(title).toHaveValue(editedTitle)
  await expect(description).toHaveValue(editedBody)

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('draft-128.md')
  expect(await readFile(await download.path(), 'utf8')).toBe(`# ${editedTitle}\n\n${editedBody}\n`)

  await page.goto('/#/drafts')
  await page.getByRole('button', { name: editedTitle }).click()
  await expect(description).toHaveValue(editedBody)
  await page.goto('/#/investigations')
  const savedRun = page.getByRole('button', { name: issue })
  await expect(savedRun).toContainText('4/4 passed')
  await savedRun.click()
  await expect(page.getByRole('button', { name: 'Open PR draft' })).toBeVisible()
})

test('Ctrl+K searches the lab and Enter opens the matching issue', async ({ page }) => {
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog')
  const search = dialog.getByRole('textbox', { name: 'Search lab' })
  await search.fill('#999')
  await expect(dialog.getByText(/No matching issues/)).toBeVisible()
  await search.fill('#121')
  await search.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/#\/issues\/121$/)
  await expect(page.getByRole('heading', { name: 'Search is case sensitive' })).toBeVisible()
})
