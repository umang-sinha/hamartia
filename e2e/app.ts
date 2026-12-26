import { test as base, expect, type BrowserContext, type Page } from '@playwright/test'

const headers = { 'access-control-allow-origin': '*' }

/** Made-up games. The first is over quickly: 3... Nf6 overlooks a mate in one. */
const GAMES = [
  { moves: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', loss: 'checkmated' },
  { moves: '1. d4 d5 2. c4 e6 3. Nc3 Nf6', loss: 'resigned' },
]

const chessComGames = GAMES.map(({ moves, loss }, i) => ({
  url: `https://www.chess.com/game/live/${i}`,
  pgn: `[White "Ann"]\n[Black "Ben"]\n[Result "1-0"]\n[TimeControl "180+2"]\n\n${moves} 1-0`,
  time_control: '180+2',
  time_class: 'blitz',
  end_time: 1_700_000_000 - i * 1000,
  rules: 'chess',
  white: { username: 'Ann', rating: 1500, result: 'win' },
  black: { username: 'Ben', rating: 1480, result: loss },
})).reverse() // Chess.com lists the oldest game first.

const lichessGame = (i: number) =>
  JSON.stringify({
    id: `game${i}`,
    variant: 'standard',
    speed: 'blitz',
    createdAt: 1_700_000_000_000 - i * 1000,
    lastMoveAt: 1_700_000_000_000 - i * 1000,
    status: 'outoftime',
    players: {
      white: { user: { name: `rival${i}` }, rating: 1500 },
      black: { user: { name: 'Cleo' }, rating: 1510 },
    },
    winner: 'black',
    moves: 'e4 c5',
    clock: { initial: 180, increment: 2 },
    pgn: `[White "rival${i}"]\n[Black "Cleo"]\n[Result "0-1"]\n[TimeControl "180+2"]\n[Termination "Time forfeit"]\n\n1. e4 c5 0-1`,
  })
const LICHESS_TOTAL = 60

/** Answers in place of both chess sites, and refuses every other request to the internet. */
export async function fakeInternet(context: BrowserContext) {
  await context.route(
    (url) => url.hostname !== 'localhost',
    (route) => route.abort(),
  )
  await context.route('https://api.chess.com/pub/player/**', (route) => {
    const url = route.request().url()
    if (url.includes('/nobody/')) return route.fulfill({ status: 404, headers, json: {} })
    if (url.endsWith('/archives')) {
      const months = url.replace('/archives', '')
      return route.fulfill({
        headers,
        json: { archives: [`${months}/2023/10`, `${months}/2023/11`] },
      })
    }
    return route.fulfill({ headers, json: { games: url.endsWith('/11') ? chessComGames : [] } })
  })
  await context.route('https://lichess.org/api/games/user/**', (route) => {
    const query = new URL(route.request().url()).searchParams
    const from = query.has('until') ? 50 : 0
    const count = Math.min(Number(query.get('max')), LICHESS_TOTAL - from)
    const body = Array.from({ length: count }, (_, i) => lichessGame(from + i)).join('\n')
    return route.fulfill({ headers, body })
  })
}

/** Fails a test when the page reports an error, whatever else the test looks at. */
export const test = base.extend({
  page: async ({ page, context }, use) => {
    await fakeInternet(context)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }

export const gameList = (page: Page) => page.getByTestId('game-list')

export async function search(page: Page, site: 'Chess.com' | 'Lichess', name: string) {
  await page.getByRole('tab', { name: site }).click()
  await page.getByLabel(`${site} username`).fill(name)
  await page.getByLabel(`${site} username`).press('Enter')
}

/** Opens Ann's lost-in-four game and waits for Stockfish to finish. */
export async function reviewGame(page: Page) {
  await page.goto('/')
  await search(page, 'Chess.com', 'Ann')
  await gameList(page).getByRole('button').first().click()
  await expect(page.getByTestId('accuracy')).toBeVisible({ timeout: 45_000 })
}
