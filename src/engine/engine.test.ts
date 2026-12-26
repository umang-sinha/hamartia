import { describe, expect, it } from 'vitest'
import { terminalEvaluation } from './analyzer'
import { formatBarScore, formatScore, normalizeScore, winProbability } from './score'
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
