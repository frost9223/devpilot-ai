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

for (const [name, path, button] of [
  ['investigation', '/#/issues/128', 'Run investigation'],
  ['cart test', '/#/challenges/2', 'Run cart test'],
  ['MCP check', '/#/challenges/1', 'Run MCP check'],
] as const) {
  test('reset discards late ' + name + ' results', async ({ page }) => {
    const endpoint = name === 'MCP check' ? '/api/mcp/check' : name === 'cart test'
      ? '/api/investigate/125'
      : '/api/investigate/128'
    let finish!: () => void
    let reached!: () => void
    const release = new Promise<void>((resolve) => { finish = resolve })
    const responseReady = new Promise<void>((resolve) => { reached = resolve })
    await page.route('**' + endpoint, async (route) => {
      const response = await route.fetch()
      reached()
      await release
      await route.fulfill({ response })
    }, { times: 1 })

    await page.goto(path)
    await page.getByRole('button', { name: button, exact: true }).click()
    await responseReady
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Reset workspace' }).click()
    await page.getByRole('button', { name: 'Erase local data' }).click()
    await expect(page).toHaveURL(/#\/overview$/)

    const arriving = page.waitForResponse((r) => r.url().endsWith(endpoint))
    finish()
    await (await arriving).finished()
    // Let the returned JSON, React update and persistence effect settle before
    // checking that the reset stayed effective.
    await page.evaluate(() => new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    }))
    await expect(page).toHaveURL(/#\/overview$/)
    await expect(page.getByRole('button', { name: 'Investigate', exact: true })).toHaveCount(4)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('devpilot.workspace.1')!)))
      .toMatchObject({ runs: [], drafts: {}, solved: [], epoch: expect.any(String) })
  })
}

test('open tabs preserve independent saved investigations and drafts', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('/#/issues/121')
  await expect(other.getByRole('heading', { name: 'Search is case sensitive' })).toBeVisible()

  await page.goto('/#/issues/128')
  await page.getByRole('button', { name: 'Run investigation' }).click()
  await page.getByRole('button', { name: 'Prepare PR draft' }).click()
  await page.getByRole('textbox', { name: 'Pull request title' }).fill('Keep this fictional draft')

  await other.getByRole('button', { name: 'Run investigation' }).click()
  await expect(other).toHaveURL(/#\/investigations\/121$/)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Pull request title' })).toHaveValue(
    'Keep this fictional draft',
  )
  await page.goto('/#/investigations')
  await expect(page.getByRole('button', { name: /Discount applied twice/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Search is case sensitive/ })).toBeVisible()
})

test('reset in another tab discards a delayed investigation', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('heading', { name: /Issue queue/ })).toBeVisible()
  let finish!: () => void
  let reached!: () => void
  const release = new Promise<void>((resolve) => { finish = resolve })
  const responseReady = new Promise<void>((resolve) => { reached = resolve })
  await page.route('**/api/investigate/128', async (route) => {
    const response = await route.fetch()
    reached()
    await release
    await route.fulfill({ response })
  }, { times: 1 })

  await page.goto('/#/issues/128')
  await page.getByRole('button', { name: 'Run investigation' }).click()
  await responseReady
  await other.getByRole('button', { name: 'Settings' }).click()
  await other.getByRole('button', { name: 'Reset workspace' }).click()
  await other.getByRole('button', { name: 'Erase local data' }).click()
  await expect(page).toHaveURL(/#\/overview$/)

  const arriving = page.waitForResponse((r) => r.url().endsWith('/api/investigate/128'))
  finish()
  await (await arriving).finished()
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  }))
  await expect(page).toHaveURL(/#\/overview$/)
  await expect(page.getByRole('button', { name: 'Investigate', exact: true })).toHaveCount(4)
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('devpilot.workspace.1')!)))
    .toMatchObject({ runs: [], drafts: {}, solved: [], epoch: expect.any(String) })
})
