import { describe, expect, it } from 'vitest'
import { parseGame } from '../lib/game'
import { terminalEvaluation } from './analyzer'
import { classify, moveAccuracy, reviewMove, summarize, winProbabilityDrop } from './classifier'
import { formatBarScore, formatScore, normalizeScore, winProbability, type Score } from './score'
import { parseBestMove, parseInfo } from './uci'

describe('score', () => {
  it('normalizes side-to-move scores to White', () => {
    expect(normalizeScore('cp', 120, 'w')).toEqual({ kind: 'cp', cp: 120 })
    expect(normalizeScore('cp', 120, 'b')).toEqual({ kind: 'cp', cp: -120 })
    expect(normalizeScore('cp', 0, 'b')).toEqual({ kind: 'cp', cp: 0 })
    expect(normalizeScore('mate', 3, 'b')).toEqual({ kind: 'mate', moves: -3, winner: 'b' })
    expect(normalizeScore('mate', -2, 'b')).toEqual({ kind: 'mate', moves: 2, winner: 'w' })
  })

  it('converts to win probability', () => {
    expect(winProbability({ kind: 'cp', cp: 0 })).toBe(50)
    expect(winProbability({ kind: 'cp', cp: 100 })).toBeCloseTo(59.1, 1)
    expect(winProbability({ kind: 'cp', cp: -100 })).toBeCloseTo(40.9, 1)
    expect(winProbability({ kind: 'mate', moves: 3, winner: 'w' })).toBe(100)
    expect(winProbability({ kind: 'mate', moves: 0, winner: 'b' })).toBe(0)
  })

  it('formats', () => {
    expect(formatScore({ kind: 'cp', cp: 140 })).toBe('+1.4')
    expect(formatScore({ kind: 'cp', cp: -3 })).toBe('0.0')
    expect(formatScore({ kind: 'mate', moves: 3, winner: 'w' })).toBe('M3')
    expect(formatScore({ kind: 'mate', moves: -2, winner: 'b' })).toBe('-M2')
    expect(formatScore({ kind: 'mate', moves: 0, winner: 'b' })).toBe('0-1')
  })
})

describe('formatBarScore', () => {
  const cp = (value: number) => formatBarScore({ kind: 'cp', cp: value })

  it('drops the decimal once the number would no longer fit the bar', () => {
    expect(cp(140)).toBe('+1.4')
    expect(cp(-994)).toBe('-9.9')
    expect(cp(999)).toBe('+10')
    expect(cp(-1240)).toBe('-12')
  })

  it('shows mates without a sign, since the number sits on the winning side', () => {
    expect(formatBarScore({ kind: 'mate', moves: -2, winner: 'b' })).toBe('M2')
    expect(formatBarScore({ kind: 'mate', moves: 0, winner: 'b' })).toBe('0-1')
    expect(formatBarScore({ kind: 'mate', moves: 0, winner: 'w' })).toBe('1-0')
  })
})

describe('uci', () => {
  it('parses info and bestmove lines', () => {
    const line =
      'info depth 12 seldepth 18 multipv 1 score cp 35 nodes 9 nps 9 time 9 pv e7e5 g1f3'
    expect(parseInfo(line, 'b')).toEqual({
      depth: 12,
      score: { kind: 'cp', cp: -35 },
      pv: ['e7e5', 'g1f3'],
    })
    expect(parseInfo('info depth 12 score cp 35 lowerbound pv e7e5', 'w')).toBeNull()
    expect(parseInfo('info string NNUE evaluation', 'w')).toBeNull()
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4')
    expect(parseBestMove('bestmove (none)')).toBeNull()
    expect(parseBestMove('readyok')).toBeUndefined()
  })
})

describe('classifier', () => {
  it('measures the drop from the mover', () => {
    expect(winProbabilityDrop(60, 45, 'w')).toBe(15)
    expect(winProbabilityDrop(60, 45, 'b')).toBe(0)
    expect(winProbabilityDrop(40, 65, 'b')).toBe(25)
  })

  it.each([
    [0, 'excellent'],
    [3.5, 'excellent'],
    [6.5, 'good'],
    [12, 'inaccuracy'],
    [22, 'mistake'],
    [22.01, 'blunder'],
  ])('classifies a drop of %d as %s', (drop, expected) => {
    expect(classify(drop, false)).toBe(expected)
  })

  it('always calls the engine move best', () => expect(classify(30, true)).toBe('best'))

  describe('special moves', () => {
    const cp = (value: number): Score => ({ kind: 'cp', cp: value })
    const rate = (pgn: string, before: Score, after: Score, secondBest?: Score, playedBest = true) => {
      const move = parseGame(pgn).moves.at(-1)!
      const best = playedBest ? move.uci : 'a2a3'
      return reviewMove(
        move,
        { score: before, bestMove: best, pv: [best], depth: 15, secondBest },
        { score: after, bestMove: null, pv: [], depth: 15 },
      ).classification
    }
    const quiet = '1. e4 e5 2. Nf3'
    const legal = '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5'

    it('calls the only good move great', () => {
      expect(rate(quiet, cp(50), cp(50), cp(-100))).toBe('great')
      expect(rate(quiet, cp(50), cp(50), cp(0))).toBe('best')
      expect(rate(quiet, cp(50), cp(50))).toBe('best')
    })

    it('does not call a move great that only slows down a loss', () => {
      expect(rate(quiet, cp(-300), cp(-300), cp(-900))).toBe('best')
    })

    it('calls a sound sacrifice brilliant', () => {
      expect(rate(legal, cp(300), cp(300), cp(100))).toBe('brilliant')
      expect(rate(legal, cp(300), cp(295), undefined, false)).toBe('brilliant')
    })

    it('does not call a sacrifice brilliant that was not needed or does not work', () => {
      expect(rate(legal, cp(900), cp(900), cp(800))).toBe('best')
      expect(rate(legal, cp(-200), cp(-200), cp(-250))).toBe('best')
      expect(rate(legal, cp(300), cp(100), undefined, false)).toBe('mistake')
    })

    it('calls a checkmate best that is as fast as the engine’s', () => {
      const mate = (moves: number): Score => ({ kind: 'mate', moves, winner: 'w' })
      expect(rate(quiet, mate(4), mate(3), undefined, false)).toBe('best')
      expect(rate(quiet, mate(4), mate(4), undefined, false)).toBe('excellent')
    })
  })

  it('computes accuracy', () => {
    expect(moveAccuracy(0)).toBeCloseTo(100, 2)
    expect(moveAccuracy(10)).toBeCloseTo(63.58, 1)
    expect(moveAccuracy(100)).toBe(0)
  })

  it('reviews and summarizes a game', () => {
    const { moves } = parseGame('1. f3 e5 2. g4 Qh4#')
    const cp = (value: number, bestMove: string) => ({
      score: { kind: 'cp', cp: value } as const,
      bestMove,
      pv: [bestMove],
      depth: 1,
    })
    const mate = { kind: 'mate', moves: -1, winner: 'b' } as const
    const evals = [
      cp(30, 'e2e4'),
      cp(-50, 'e7e5'),
      cp(-60, 'b1c3'),
      { score: mate, bestMove: 'd8h4', pv: ['d8h4'], depth: 1 },
      terminalEvaluation(moves[3].after)!,
    ]
    const reviewed = moves.map((m, i) => reviewMove(m, evals[i], evals[i + 1]))
    expect(reviewed.map((r) => r.classification)).toEqual([
      'inaccuracy',
      'best',
      'blunder',
      'best',
    ])
    expect(reviewed[0].bestLine).toEqual(['e4'])
    expect(reviewed[3].deltaW).toBe(0)
    expect(summarize(reviewed, 'w').counts).toMatchObject({ inaccuracy: 1, blunder: 1, best: 0 })
    expect(summarize(reviewed, 'b').accuracy).toBeCloseTo(100, 2)
    expect(summarize([], 'b').accuracy).toBeNull()
  })
})

describe('terminalEvaluation', () => {
  it('scores finished positions only', () => {
    expect(terminalEvaluation('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')?.score).toEqual({
      kind: 'cp',
      cp: 0,
    })
    expect(terminalEvaluation('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1')?.score).toEqual({
      kind: 'mate',
      moves: 0,
      winner: 'w',
    })
    expect(
      terminalEvaluation('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    ).toBeNull()
  })
})
