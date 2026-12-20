import { expect, test } from '@playwright/test'

test.use({
  viewport: { width: 375, height: 812 },
  permissions: ['clipboard-read', 'clipboard-write'],
})

test('customize a cart prompt on mobile, reload and unlock the knowledge check', async ({
  page,
}) => {
  await page.goto('/#/challenges/2')
  const instruction = page.getByRole('textbox', { name: 'Your instruction' })
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
  await expect(instruction).toHaveValue(/\btable\b/i)
  await expect(page.getByRole('link', { name: 'Open Copilot' }).first()).toHaveAttribute(
    'href',
    'https://github.com/copilot',
  )

  await page.getByRole('button', { name: 'Copy starter' }).click()
  await expect.poll(clipboard).toContain('len(quantities)')
  const starter = await clipboard()
  await page.getByRole('button', { name: 'Add a test' }).click()
  await expect(instruction).toHaveValue(/test/i)
  const custom = await instruction.inputValue()
  await page.getByRole('button', { name: 'Copy custom prompt' }).click()
  await expect.poll(clipboard).toContain(custom)
  expect(await clipboard()).toContain(starter)

  await page.reload()
  await expect(instruction).toHaveValue(custom)
  const answer = page.getByRole('button', { name: /2 product lines, 5 units\. Show 5/ })
  await expect(answer).toBeHidden()
  await page.getByRole('button', { name: 'Run cart test' }).click()
  await expect(answer).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('embedded browser can copy the entire prompt when clipboard access is blocked', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  )
  await page.goto('/#/challenges/2')
  await page.getByRole('button', { name: 'Add a test' }).click()
  await page.getByRole('button', { name: 'Copy custom prompt' }).click()
  const manual = page.getByRole('textbox', { name: 'Full prompt' })
  await expect(manual).toHaveValue(/len\(quantities\)[\s\S]*table[\s\S]*test/)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(manual).toBeHidden()
})
