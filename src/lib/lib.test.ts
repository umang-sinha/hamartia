import { afterEach, describe, expect, it, vi } from 'vitest'
import { archiveLabel, fetchRecentGames } from '../api/chessCom'
import { numberLine, parseGame, pvToSan } from './game'
import { describePieces, getMaterial } from './material'
import { formatTimeControl } from './timeControl'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('parseGame', () => {
  it('reads Chess.com PGN with clocks and ratings', () => {
    const game = parseGame(
      '[White "Ann"]\n[Black "Bo"]\n[WhiteElo "1500"]\n[BlackElo "?"]\n[Result "1-0"]\n\n' +
        '1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:59.9]} 2. Nf3 {[%clk 0:02:58]} 1-0',
    )
    expect(game.white).toEqual({ name: 'Ann', rating: '1500' })
    expect(game.black).toEqual({ name: 'Bo', rating: null })
    expect(game.moves.map((m) => m.uci)).toEqual(['e2e4', 'e7e5', 'g1f3'])
    expect(game.fens).toHaveLength(4)
    expect(game.fens[0]).toBe(START)
  })

  it('uses engine notation for promotions and castling', () => {
    const fen = '4k3/P7/8/8/8/8/8/4K2R w K - 0 1'
    const { moves } = parseGame(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. O-O Kd7 2. a8=N *`)
    expect(moves.map((m) => m.uci)).toEqual(['e1g1', 'e8d7', 'a7a8n'])
  })

  it('detects draws by repetition', () => {
    expect(parseGame('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 1/2-1/2').endsInDraw).toBe(true)
  })

  it('explains bad input', () => {
    expect(() => parseGame('  ')).toThrow('Paste a PGN')
    expect(() => parseGame('1. e4 e5 2. Ke3')).toThrow('"Ke3" is not a legal move')
    expect(() => parseGame('[White "a"]\n\n*')).toThrow('no moves')
    expect(() => parseGame('{{{ [')).toThrow('Invalid PGN')
  })
})

it('converts engine lines to SAN and numbers them', () => {
  expect(pvToSan(START, ['e2e4', 'e7e5', 'a1a8'])).toEqual(['e4', 'e5'])
  expect(numberLine(START, ['e4', 'e5', 'Nf3'])).toBe('1. e4 e5 2. Nf3')
  expect(numberLine(START.replace(' w ', ' b '), ['e5', 'Nf3'])).toBe('1... e5 2. Nf3')
})

it('counts material', () => {
  expect(getMaterial(START)).toEqual({ captured: { w: [], b: [] }, delta: 0 })
  const missingQueen = getMaterial(START.replace('rnbqkbnr', 'rnb1kbnr'))
  expect(missingQueen).toEqual({ captured: { w: ['q'], b: [] }, delta: 9 })
})

it('describes captured pieces in words', () => {
  expect(describePieces(['p', 'p', 'n', 'q'])).toBe('2 pawns, 1 knight, 1 queen')
  expect(describePieces([])).toBe('')
})

it('formats Chess.com values', () => {
  expect(formatTimeControl('180')).toBe('3 min')
  expect(formatTimeControl('180+2')).toBe('3 | 2')
  expect(formatTimeControl('30')).toBe('30 sec')
  expect(formatTimeControl('1/86400')).toBe('1 day')
  expect(archiveLabel('https://api.chess.com/pub/player/x/games/2024/01')).toBe('January 2024')
})

describe('clock times', () => {
  const read = (moves: string, timeControl = '180+2') => {
    const { startClock, moves: played } = parseGame(`[TimeControl "${timeControl}"]\n\n${moves} *`)
    return [startClock, ...played.map((m) => m.clockLeft)]
  }

  it('reads what each player had left', () => {
    expect(read('1. e4 {[%clk 0:02:59.9]} 1... e5 {[%eval 0.3] [%clk 1:00:01]}')).toEqual([
      180, 179.9, 3601,
    ])
  })

  it('leaves out what the PGN does not say', () => {
    expect(read('1. e4 {nice} 1... e5 {[%clk 0:01:00]}', '?')).toEqual([null, null, 60])
    expect(read('1. e4', '1/86400')).toEqual([null, null])
  })
})

describe('fetchRecentGames', () => {
  afterEach(() => vi.unstubAllGlobals())

  const player = { username: 'ann', rating: 1500, result: 'agreed' }
  const month = (...ids: number[]) =>
    ids.map((id) => ({ url: `${id}`, rules: 'chess', pgn: '1. e4 *', white: player, black: player }))
  const serve = (months: Record<string, unknown[]>) => {
    const fetch = vi.fn(async (url: string) =>
      Response.json(
        url.endsWith('/archives') ? { archives: Object.keys(months).reverse() } : { games: months[url] },
      ),
    )
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it('goes back month by month until it has enough', async () => {
    const fetch = serve({ dec: month(4, 5), nov: month(2, 3), oct: month(1) })
    const games = await fetchRecentGames('ann', 3)
    expect(games.map((g) => g.url)).toEqual(['5', '4', '3'])
    expect(fetch).not.toHaveBeenCalledWith('oct', expect.anything())
  })

  it('returns what there is when a player has few games', async () => {
    serve({ dec: month(1) })
    expect(await fetchRecentGames('ann', 20)).toHaveLength(1)
  })
})
