import type { Page } from '@playwright/test'
import { expect, gameList, search, test } from './app'

const LIVE = 'https://hamartia.umangsinha.in'

/** Serves the local build under the live address, and collects the usage counts it sends. */
async function visitLive(page: Page, baseURL: string) {
  const sent: URL[] = []
  await page.context().route(`${LIVE}/**`, async (route) => {
    try {
      const response = await route.fetch({ url: route.request().url().replace(LIVE, baseURL) })
      await route.fulfill({ response })
    } catch {
      // The page went away while a file was still loading.
    }
  })
  await page.context().route('https://hamartia.goatcounter.com/**', (route) => {
    sent.push(new URL(route.request().url()))
    return route.fulfill({ status: 200, contentType: 'image/gif', body: '' })
  })
  await page.goto(LIVE)
  return { sent, names: () => sent.map((url) => url.searchParams.get('p')) }
}

test('counts what is used, without names or games', async ({ page, baseURL, isMobile }) => {
  const { sent, names } = await visitLive(page, baseURL!)
  await search(page, 'Chess.com', 'nobody')
  await expect.poll(names).toContain('search-failed/chess.com/not-found')
  await search(page, 'Chess.com', 'Ann')
  await gameList(page).getByRole('button').first().click()
  await expect(page.getByTestId('accuracy')).toBeVisible({ timeout: 45_000 })

  const device = isMobile ? 'phone' : 'laptop'
  await expect
    .poll(names)
    .toEqual([
      '/',
      'visit/new',
      'search-failed/chess.com/not-found',
      'search/chess.com',
      'open-game/chess.com',
      `review-started/${device}`,
      `review-depth/${isMobile ? 12 : 15}`,
      `review-finished/${device}`,
      expect.stringMatching(`^review-time/${device}/`),
      'hamartia/found',
    ])
  await page.getByTestId('hamartia').click()
  await expect.poll(names).toContain('hamartia-opened')

  const visits = () => names().filter((name) => name === '/').length
  await page.reload()
  await expect.poll(visits).toBe(2)
  await expect(page.getByTestId('accuracy')).toBeVisible()
  expect(names()).not.toContain('visit/returning')
  expect(names()).not.toContain('open-game/link')

  const later = await page.context().newPage()
  await later.goto(LIVE)
  await expect.poll(names).toContain('visit/returning')
  for (const url of sent) {
    // The name of the action, the kind of request, the screen width and a random number.
    expect([...url.searchParams.keys()].filter((key) => !['p', 'e', 's'].includes(key))).toEqual(['rnd'])
    url.searchParams.delete('rnd') // It could spell a name by chance.
    expect(url.href).not.toMatch(/ann|nobody|#/i)
  }
})

test('counts a visit through a shared link, and a pasted game', async ({ page, baseURL, isMobile }) => {
  const { names } = await visitLive(page, baseURL!)
  await page.getByRole('tab', { name: 'Paste PGN' }).click()
  await page.getByLabel('PGN', { exact: true }).fill('1. e4 e5')
  await page.getByRole('button', { name: 'Review Game' }).click()
  await expect.poll(names).toContain('open-game/pgn')
  await expect(page).toHaveURL(/#\/game\//)
  await expect.poll(names, { timeout: 45_000 }).toContain(`review-finished/${isMobile ? 'phone' : 'laptop'}`)
  expect(names()).not.toContain('open-game/link')

  const link = page.url()
  await page.goto('about:blank')
  await page.goto(link)
  await expect.poll(names).toContain('open-game/link')
})

test('sends nothing from other addresses', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('goatcounter')) outside.push(request.url())
  })
  await page.goto('/')
  await search(page, 'Chess.com', 'Ann')
  await expect(gameList(page)).toBeVisible()
  expect(outside).toEqual([])
})
