import { expect, fakeInternet, gameList, reviewGame, test } from './app'

test.beforeEach(async ({ page }) => reviewGame(page))

test('finds the move that lost the game', async ({ page }) => {
  await expect(page.getByTestId('ending')).toHaveText('Ann won by checkmate')
  await expect(page.getByTestId('hamartia')).toContainText('Hamartia: 3... Nf6')
  await page.getByTestId('hamartia').click()
  await expect(page.getByTestId('feedback')).toContainText('Nf6 is a blunder')
  await expect(page.getByTestId('reason')).toHaveText('Allows checkmate: Qxf7#.')
  await expect(page.getByTestId('move-badge').getByRole('img', { name: 'Blunder' })).toBeVisible()
  await page.getByRole('button', { name: /Last move/ }).click()
  await expect(page.getByTestId('king-badge')).toBeVisible()
})

test('keeps the finished review through reload, Back and Forward', async ({ page }) => {
  const accuracy = await page.getByTestId('accuracy').innerText()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/white\/2$/)
  await page.reload()
  // Without a new analysis, so well before Stockfish could have finished one.
  await expect(page.getByTestId('progress')).toHaveCount(0)
  await expect(page.getByTestId('accuracy')).toHaveText(accuracy, { useInnerText: true })
  await page.goBack()
  await expect(gameList(page)).toBeVisible()
  await page.goForward()
  await expect(page.locator('[aria-current=step]')).toHaveText('e5')
})

test('opens a shared link at the same move', async ({ page, browser }) => {
  await page.getByTestId('hamartia').click()
  await expect(page).toHaveURL(/\/6$/)
  const friend = await browser.newContext()
  await fakeInternet(friend)
  const theirs = await friend.newPage()
  await theirs.goto(page.url())
  await expect(theirs.locator('[aria-current=step]')).toHaveText('Nf6')
  await friend.close()
})

test('explores another move and returns', async ({ page }) => {
  await page.locator('[data-square=g1]').dragTo(page.locator('[data-square=f3]'), { steps: 10 })
  await expect(page.getByTestId('explore')).toContainText('1. Nf3')
  // The drag library ignores clicks in the first 50 ms after a drop, faster than any person.
  await page.waitForTimeout(100)
  await page.getByRole('button', { name: 'Return to Game' }).click()
  await expect(page.getByTestId('explore')).toHaveCount(0)
})

test('fits the screen', async ({ page }) => {
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(await overflow()).toBe(0)
  await page.goBack()
  await expect(gameList(page)).toBeVisible()
  expect(await overflow()).toBe(0)
})

test('shows the whole board and the move buttons without scrolling', async ({ page, isMobile }) => {
  const sizes = isMobile
    ? [[390, 844], [360, 640], [844, 390], [768, 1024]]
    : [[1280, 720]]
  const board = page.getByTestId('board')
  const next = page.getByRole('button', { name: /Next move/ })
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(board).toBeInViewport({ ratio: 1 })
    await expect(next).toBeInViewport({ ratio: 1 })
    // Beside the board on a wide screen, below it on a phone, and never on top of it.
    const [b, n] = [(await board.boundingBox())!, (await next.boundingBox())!]
    expect(n.y >= b.y + b.height || n.x >= b.x + b.width).toBe(true)
    // The review below can be read to its end, with the buttons still there.
    await page.getByTestId('breakdown').getByText('Blunder').scrollIntoViewIfNeeded()
    await page.getByTestId('breakdown').getByText('Blunder').click()
    await expect(next).toBeInViewport({ ratio: 1 })
  }
})

test('plays a sound for each move until switched off', async ({ page }) => {
  await page.evaluate(() => {
    const sounds = window as unknown as { played: number }
    sounds.played = 0
    const { start } = AudioScheduledSourceNode.prototype
    AudioScheduledSourceNode.prototype.start = function (...args) {
      sounds.played++
      return start.apply(this, args)
    }
  })
  const played = () => page.evaluate(() => (window as unknown as { played: number }).played)
  const next = page.getByRole('button', { name: /Next move/ })
  await next.click()
  await expect.poll(played).toBeGreaterThan(0)

  const toggle = page.getByRole('button', { name: /Move sounds/ })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('m')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  const before = await played()
  await next.click()
  await expect(page.locator('[aria-current=step]')).toHaveText('e5')
  expect(await played()).toBe(before)
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
})
