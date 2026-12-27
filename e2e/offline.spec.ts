import { expect, test } from './app'

test.use({ serviceWorkers: 'allow' })

const PGN = '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#'

test('reviews a pasted game without a connection', async ({ page, context }) => {
  const review = async (pgn: string) => {
    await page.getByRole('tab', { name: 'Paste PGN' }).click()
    await page.getByLabel('PGN', { exact: true }).fill(pgn)
    await page.getByRole('button', { name: 'Review Game' }).click()
    await expect(page.getByTestId('hamartia')).toBeVisible({ timeout: 45_000 })
  }
  await page.goto('/')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await review(PGN) // Keeps the engine for later.

  await context.setOffline(true)
  await page.goto('/')
  await review(`[White "Ann"]\n\n${PGN}`)
  await expect(page.getByTestId('opening')).toBeVisible()
})

test('can be installed', async ({ page, context }) => {
  await page.goto('/')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  const chrome = await context.newCDPSession(page)
  const { errors, url } = await chrome.send('Page.getAppManifest')
  expect(url).toMatch(/webmanifest$/)
  expect(errors).toEqual([])
  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors')
  // Playwright's browser windows are always private ones.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
})
