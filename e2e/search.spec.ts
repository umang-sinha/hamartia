import { expect, gameList, search, test } from './app'

test('lists the games of a Chess.com player', async ({ page }) => {
  await page.goto('/')
  await search(page, 'Chess.com', 'Ann')
  await expect(gameList(page).getByRole('listitem')).toHaveCount(2)
  await expect(gameList(page).getByRole('listitem').first()).toContainText(/Won.*Ann.*Ben.*checkmate/is)
  await expect(page).toHaveURL(/#\/chess\.com\/ann$/)
})

test('explains that a player does not exist', async ({ page }) => {
  await page.goto('/')
  await search(page, 'Chess.com', 'nobody')
  await expect(page.getByRole('alert')).toHaveText('No Chess.com player named "nobody".')
})

test('keeps the patterns button in place in a month without games', async ({ page }) => {
  await page.goto('/#/chess.com/ann')
  const button = page.getByRole('button', { name: /Find patterns/ })
  const before = await button.boundingBox()
  await page.getByLabel('Month').selectOption({ label: 'October 2023' })
  await expect(page.getByText('No standard games in October 2023')).toBeVisible()
  expect(await button.boundingBox()).toEqual(before)
})

test('says why a game just played may be missing', async ({ page }) => {
  await page.goto('/#/chess.com/ann')
  const hint = page.getByText('Just played?')
  await expect(hint).toContainText('Chess.com shares new games with a delay')
  await page.getByLabel('Month').selectOption({ label: 'October 2023' })
  await expect(page.getByText('No standard games in October 2023')).toBeVisible()
  await expect(hint).toHaveCount(0) // An old month is complete.
  await page.getByLabel('Month').selectOption({ index: 0 })
  await hint.getByRole('button', { name: 'Paste its PGN' }).click()
  await expect(page.getByRole('tab', { name: 'Paste PGN' })).toBeFocused()
  await expect(page.getByLabel('PGN', { exact: true })).toBeVisible()
})

test('loads older Lichess games', async ({ page }) => {
  await page.goto('/')
  await search(page, 'Lichess', 'Cleo')
  await gameList(page).getByRole('button', { name: 'Load older games' }).click()
  await expect(gameList(page).getByRole('listitem')).toHaveCount(60)
})

test('remembers the player for the next visit', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByTestId('about')).toBeVisible()
  await search(page, 'Lichess', 'Cleo')
  await expect(gameList(page)).toBeVisible()
  const next = await context.newPage()
  await next.goto('/')
  await expect(gameList(next)).toBeVisible()
  await expect(next.getByLabel('Lichess username')).toHaveValue('cleo')
})

test('reports what recent games have in common', async ({ page }) => {
  await page.goto('/#/chess.com/ben')
  await page.getByRole('button', { name: /Find patterns/ }).click()
  await expect(page.getByTestId('patterns')).toContainText('Last 2 games: 0 won, 0 drawn, 2 lost', {
    timeout: 45_000,
  })
  await expect(page.getByTestId('overview')).toContainText(/Average accuracy\s*\d+\.\d%/)
  await page.getByRole('button', { name: '3... Nf6 vs Ann' }).click()
  await expect(page.locator('[aria-current=step]')).toHaveText('Nf6')
  await page.goBack()
  await expect(page.getByTestId('overview')).toBeVisible()
  await page.goBack()
  await expect(gameList(page)).toBeVisible()
})

test('says which pasted move is wrong', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Paste PGN' }).click()
  await page.getByLabel('PGN', { exact: true }).fill('1. e4 e5 2. Ke3')
  await page.getByRole('button', { name: 'Review Game' }).click()
  await expect(page.getByRole('alert')).toContainText('"Ke3" is not a legal move')
})
