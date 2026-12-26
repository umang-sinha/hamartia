import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchLichessGames, fetchRecentLichessGames } from './lichess'

const player = (name: string, rating = 1500) => ({ user: { name, id: name.toLowerCase() }, rating })
const game = (extra: object = {}) => ({
  id: 'abcd1234',
  variant: 'standard',
  speed: 'blitz',
  createdAt: 1_700_000_000_000,
  lastMoveAt: 1_700_000_300_000,
  status: 'resign',
  players: { white: player('Ann'), black: player('Bo', 1600) },
  winner: 'black',
  moves: 'e4 e5',
  pgn: '1. e4 e5 0-1',
  clock: { initial: 180, increment: 2, totalTime: 260 },
  ...extra,
})

function serve(games: object[], init?: ResponseInit) {
  const fetch = vi.fn(
    async (_url: string, _init?: RequestInit) =>
      new Response(games.map((g) => JSON.stringify(g) + '\n').join(''), init),
  )
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

describe('fetchLichessGames', () => {
  it('reads games into the common form', async () => {
    serve([game()])
    const { games, older } = await fetchLichessGames('ann')
    expect(games).toEqual([
      {
        url: 'https://lichess.org/abcd1234',
        pgn: '1. e4 e5 0-1',
        white: { name: 'Ann', rating: 1500 },
        black: { name: 'Bo', rating: 1600 },
        result: '0-1',
        endReason: 'resignation',
        timeControl: '180+2',
        speed: 'blitz',
        endedAt: 1_700_000_300_000,
      },
    ])
    expect(older).toBeNull()
  })

  it('names computers and anonymous players', async () => {
    serve([game({ players: { white: { aiLevel: 3 }, black: {} }, clock: undefined, daysPerTurn: 2 })])
    const [found] = (await fetchLichessGames('ann')).games
    expect(found.white).toEqual({ name: 'Stockfish level 3', rating: null })
    expect(found.black).toEqual({ name: 'Anonymous', rating: null })
    expect(found.timeControl).toBe('1/172800')
  })

  it.each([
    ['outoftime', 'white', '1-0', 'timeout'],
    ['outoftime', undefined, '1/2-1/2', 'timeout vs insufficient material'],
    ['timeout', 'white', '1-0', 'abandonment'],
    ['draw', undefined, '1/2-1/2', null],
    ['mate', 'black', '0-1', 'checkmate'],
  ])('reads the ending "%s" with winner %s', async (status, winner, result, endReason) => {
    serve([game({ status, winner })])
    expect((await fetchLichessGames('ann')).games[0]).toMatchObject({ result, endReason })
  })

  it('leaves out variants and games without moves', async () => {
    serve([game({ variant: 'atomic' }), game({ moves: '' }), game({ id: 'ok' })])
    expect((await fetchLichessGames('ann')).games.map((g) => g.url)).toEqual(['https://lichess.org/ok'])
  })

  it('continues where the last page ended', async () => {
    const page = Array.from({ length: 50 }, (_, i) => game({ id: `g${i}`, createdAt: 5000 - i }))
    const fetch = serve(page)
    const { older } = await fetchLichessGames('Ann')
    expect(older).toBe(5000 - 50)
    await fetchLichessGames('Ann', { before: older! })
    const url = new URL(fetch.mock.calls[1][0])
    expect(url.pathname).toBe('/api/games/user/ann')
    expect(url.searchParams.get('until')).toBe('4950')
  })

  it('explains what went wrong', async () => {
    await expect(fetchLichessGames('a b')).rejects.toThrow('Enter a valid Lichess username.')
    serve([], { status: 404 })
    await expect(fetchLichessGames('nobody')).rejects.toThrow('No Lichess player named "nobody".')
    serve([], { status: 429 })
    await expect(fetchLichessGames('ann')).rejects.toThrow('limiting requests')
    serve([])
    await expect(fetchLichessGames('ann')).rejects.toThrow('has not finished any standard games')
  })
})

it('asks for exactly the latest games', async () => {
  const fetch = serve([game()])
  await fetchRecentLichessGames('ann', 20)
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('max')).toBe('20')
})
