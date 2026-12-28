import { describe, expect, it } from 'vitest'
import type { EndReason } from '../lib/ending'
import type { Game, GameMove } from '../lib/game'
import type { ReviewedMove } from './classifier'
import { findHamartia } from './hamartia'
import { findPatterns, summarizeGames, type PlayedGame } from './patterns'
import type { Score } from './score'

const cp = (value: number): Score => ({ kind: 'cp', cp: value })

interface Options {
  side?: 'w' | 'b'
  result?: string
  endReason?: EndReason
  /** White's score after each move. */
  scores?: readonly number[]
  /** Which of the player's own moves, counted from 1, are blunders. */
  blunders?: readonly number[]
  moves?: number
  /** Seconds left after the player's own nth move. */
  clock?: (n: number) => number | null
}

/** A game by our player with even play unless told otherwise. */
function played(options: Options = {}): PlayedGame {
  const { side = 'w', result = '1/2-1/2', endReason = null, blunders = [], clock } = options
  const count = options.scores?.length ?? (options.moves ?? 30) * 2
  const scores = options.scores ?? Array.from({ length: count }, () => 0)
  const reviewed = scores.map((score, i): ReviewedMove => {
    const color = i % 2 === 0 ? 'w' : 'b'
    const moveNumber = Math.floor(i / 2) + 1
    const isBlunder = color === side && blunders.includes(moveNumber)
    const clockLeft = color === side ? (clock?.(moveNumber) ?? null) : null
    return {
      move: { color, moveNumber, clockLeft } as GameMove,
      classification: isBlunder ? 'blunder' : 'best',
      deltaW: isBlunder ? 20 + moveNumber : 0,
      accuracy: 100,
      before: cp(i === 0 ? 0 : scores[i - 1]),
      after: cp(score),
      bestLine: [],
      bestMove: null,
      bestPv: [],
      reply: [],
    }
  })
  return { game: { result, endReason, startClock: 600 } as Game, side, reviewed }
}

const repeat = (n: number, options?: Options) => Array.from({ length: n }, () => played(options))
const kinds = (games: PlayedGame[]) => findPatterns(games).map((f) => f.kind)

describe('findPatterns', () => {
  it('finds nothing in even, clean games', () => {
    expect(findPatterns([])).toEqual([])
    expect(findPatterns(repeat(20))).toEqual([])
  })

  it('spots won games that were thrown away', () => {
    const thrown = { result: '0-1', scores: [0, 0, 500, 500, -600, -600] }
    const clean = { result: '0-1', scores: [0, 0, -600, -600, -600, -600] }
    const [finding] = findPatterns([...repeat(3, thrown), ...repeat(3, clean)])
    expect(finding).toMatchObject({ kind: 'thrown', detail: expect.stringContaining('3 of 6 losses') })
    // Opens the move that let the win go.
    expect(finding.moments).toEqual([
      { game: 0, ply: 5 },
      { game: 1, ply: 5 },
      { game: 2, ply: 5 },
    ])
  })

  it('needs more than a couple of losses before calling it a habit', () => {
    const thrown = { result: '0-1', scores: [0, 0, 500, 500, -600, -600] }
    expect(kinds(repeat(2, thrown))).toEqual([])
    const clean = { result: '0-1', scores: [0, 0, -600, -600, -600, -600] }
    expect(kinds([...repeat(3, thrown), ...repeat(10, clean)])).toEqual([])
  })

  it('tells losing on time from resigning too early', () => {
    const level = { result: '1-0', side: 'b', scores: [0, 0, 0, 0] } as const
    expect(kinds(repeat(4, { ...level, endReason: 'timeout' }))).toEqual(['flagged'])
    expect(kinds(repeat(4, { ...level, endReason: 'resignation' }))).toEqual(['resigned'])
    expect(findPatterns(repeat(4, { ...level, endReason: 'timeout' }))[0].moments[0]).toEqual({
      game: 0,
      ply: 4,
    })
  })

  it('spots mistakes made with little time left', () => {
    const clock = (n: number) => 600 - n * 19
    const games = repeat(20, { clock, blunders: [27, 29] })
    const finding = findPatterns(games).find((f) => f.kind === 'lowTime')
    expect(finding?.detail).toContain('40%')
    // The worst examples, one per game.
    expect(finding?.moments).toHaveLength(5)
    expect(finding?.moments[0]).toEqual({ game: 0, ply: 57 })
  })

  it('ignores the clock when a game has none', () => {
    expect(kinds(repeat(20, { blunders: [27, 29] }))).not.toContain('lowTime')
  })

  it('compares colors', () => {
    const games = [...repeat(10, { side: 'w', blunders: [5, 12, 20, 28] }), ...repeat(10, { side: 'b' })]
    const finding = findPatterns(games).find((f) => f.kind === 'color')
    expect(finding).toMatchObject({ title: 'You play worse as White' })
    expect(finding?.detail).toBe('13% of your moves as White are mistakes, 0% as Black.')
  })

  it('compares the middlegame with later moves', () => {
    expect(kinds(repeat(20, { blunders: [12, 18, 24], moves: 40 }))).toEqual(['phase'])
    expect(findPatterns(repeat(20, { blunders: [30, 35], moves: 40 }))[0].title).toContain('late')
  })

  it('does not read a pattern into a small difference', () => {
    const games = [...repeat(10, { side: 'w', blunders: [5, 15] }), ...repeat(10, { side: 'b', blunders: [5] })]
    expect(kinds(games)).toEqual([])
  })

  it('reports three findings at most', () => {
    const bad = {
      result: '0-1',
      endReason: 'resignation',
      blunders: [27, 28, 29, 30],
      clock: (n: number) => 600 - n * 19,
      scores: Array.from({ length: 60 }, (_, i) => (i < 40 ? 500 : -600)),
    } as const
    expect(findPatterns([...repeat(10, bad), ...repeat(10, { side: 'b' })])).toHaveLength(3)
  })
})

describe('summarizeGames', () => {
  it('counts mistakes per 100 moves, by color and stage of the game', () => {
    const { accuracy, colors, stages } = summarizeGames([
      ...repeat(5, { side: 'w', moves: 40, blunders: [5, 20, 30, 35] }),
      ...repeat(5, { side: 'b', moves: 40 }),
    ])
    expect(accuracy).toBe(100)
    expect(colors).toEqual([
      { label: 'White', rate: 10 },
      { label: 'Black', rate: 0 },
    ])
    expect(stages.map((s) => s.label)).toEqual(['Opening', 'Middle', 'Late'])
    expect(stages[0].rate).toBeCloseTo(5) // 5 of 100 moves
    expect(stages[1].rate).toBeCloseTo(100 / 30) // 5 of 150
    expect(stages[2].rate).toBeCloseTo(100 / 15) // 10 of 150
  })

  it('gives no rate for a handful of moves', () => {
    const { colors, stages } = summarizeGames(repeat(1, { side: 'w', moves: 12 }))
    expect([...colors, ...stages].every((s) => s.rate === null)).toBe(true)
    expect(summarizeGames([]).accuracy).toBeNull()
  })

  it('does not count a win thrown away for a draw as a loss', () => {
    const drawn = played({ scores: [0, 0, 500, 500, 0, 0], blunders: [3] })
    expect(findHamartia(drawn.game, drawn.reviewed)).toMatchObject({ player: 'w', ply: 5 })
    expect(summarizeGames([drawn]).losses).toEqual([])
  })

  it('points at the turning point of the latest losses only', () => {
    const lost = { result: '0-1', scores: [0, 0, -600, -600, -600, -600] }
    const flagged = { result: '0-1', endReason: 'timeout', moves: 10 } as const
    const won = { result: '1-0', scores: [0, 0, 600, 600] }
    expect(summarizeGames([played(won), played(lost), played(flagged)]).losses).toEqual([
      { game: 1, ply: 3 },
      { game: 2, ply: 20 },
    ])
    expect(summarizeGames(repeat(9, lost)).losses).toHaveLength(5)
  })
})
