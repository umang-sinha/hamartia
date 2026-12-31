import { describe, expect, it } from 'vitest'
import { endReason, type ChessComGame } from '../api/chessCom'
import { describeEnding, markKings } from './ending'
import { parseGame } from './game'

/** Describes a game between Ann (White) and Bo (Black). */
function ending(result: string, termination?: string, moves = '1. e4 e5') {
  const headers = ['[White "Ann"]', '[Black "Bo"]', `[Result "${result}"]`]
  if (termination) headers.push(`[Termination "${termination}"]`)
  return describeEnding(parseGame(`${headers.join('\n')}\n\n${moves} ${result}`))
}

describe('describeEnding', () => {
  it.each([
    ['1-0', 'Ann won by checkmate', 'Ann won by checkmate'],
    ['1-0', 'Ann won by resignation', 'Ann won by resignation'],
    ['0-1', 'Bo won on time', 'Bo won on time'],
    ['0-1', 'Bo won - game abandoned', 'Bo won by abandonment'],
    ['1/2-1/2', 'Game drawn by agreement', 'Draw by agreement'],
    ['1/2-1/2', 'Game drawn by repetition', 'Draw by repetition'],
    ['1/2-1/2', 'Game drawn by stalemate', 'Draw by stalemate'],
    ['1/2-1/2', 'Game drawn by insufficient material', 'Draw by insufficient material'],
    ['1/2-1/2', 'Game drawn by 50-move rule', 'Draw by 50-move rule'],
    [
      '1/2-1/2',
      'Game drawn by timeout vs insufficient material',
      'Draw by timeout vs insufficient material',
    ],
  ])('reads Chess.com wording: %s "%s"', (result, termination, expected) => {
    expect(ending(result, termination)).toBe(expected)
  })

  it('is not misled by the name in Chess.com wording', () => {
    expect(ending('1-0', 'checkmate-on-time won by resignation')).toBe('Ann won by resignation')
  })

  it.each([
    ['1-0', 'Time forfeit', 'Ann won on time'],
    ['0-1', 'Abandoned', 'Bo won by abandonment'],
    ['0-1', 'Rules infraction', 'Bo won by rules infraction'],
    ['1-0', 'adjudication', 'Ann won by adjudication'],
    // Only a side without enough material to mate can draw when the clock runs out.
    ['1/2-1/2', 'Time forfeit', 'Draw by timeout vs insufficient material'],
    // "Normal" covers every ending at the board, so the position tells which one it was.
    ['1-0', 'Normal', 'Ann won by resignation'],
    ['1/2-1/2', 'Normal', 'Draw by agreement'],
  ])('reads Lichess and standard PGN wording: %s "%s"', (result, termination, expected) => {
    expect(ending(result, termination)).toBe(expected)
  })

  it('reads "Normal" as checkmate when the king is mated', () => {
    expect(ending('0-1', 'Normal', '1. f3 e5 2. g4 Qh4#')).toBe('Bo won by checkmate')
  })

  it.each([
    ['0-1', '1. f3 e5 2. g4 Qh4#', 'Bo won by checkmate'],
    ['1/2-1/2', '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8', 'Draw by repetition'],
    [
      '1/2-1/2',
      '1. e3 a5 2. Qh5 Ra6 3. Qxa5 h5 4. h4 Rah6 5. Qxc7 f6 6. Qxd7+ Kf7 7. Qxb7 Qd3 8. Qxb8 Qh7 9. Qxc8 Kg6 10. Qe6',
      'Draw by stalemate',
    ],
  ])('uses the final position when the PGN gives no reason: %s %s', (result, moves, expected) => {
    expect(ending(result, undefined, moves)).toBe(expected)
  })

  it('reads checkmate from the board when the PGN has no result', () => {
    expect(ending('*', undefined, '1. f3 e5 2. g4 Qh4#')).toBe('Bo won by checkmate')
  })

  it('gives only the result when the reason is unknown', () => {
    expect(ending('1-0')).toBe('Ann won')
    expect(ending('1/2-1/2')).toBe('Draw')
    expect(ending('1-0', 'constructor')).toBe('Ann won')
  })

  it('says nothing about an unfinished game', () => {
    expect(ending('*')).toBeNull()
  })
})

describe('markKings', () => {
  const marks = (result: string, termination: string, moves = '1. e4 e5') =>
    markKings(parseGame(`[Result "${result}"]\n[Termination "${termination}"]\n\n${moves} ${result}`))

  it('marks the king of the side that lost', () => {
    expect(marks('1-0', 'Ann won by resignation')).toEqual([{ square: 'e8', sign: 'resignation' }])
    expect(marks('0-1', 'Bo won on time')).toEqual([{ square: 'e1', sign: 'timeout' }])
    expect(marks('0-1', 'Bo won - game abandoned')).toEqual([{ square: 'e1', sign: 'abandonment' }])
  })

  it('finds the king where it stood at the end', () => {
    const moves = '1. e4 e5 2. Nf3 Nf6 3. Bc4 Bc5 4. O-O Ke7'
    expect(marks('0-1', 'Bo won by resignation', moves)).toMatchObject([{ square: 'g1' }])
    expect(marks('1-0', 'Ann won by resignation', moves)).toMatchObject([{ square: 'e7' }])
  })

  it('marks both kings after a draw, whatever the reason', () => {
    const both = [
      { square: 'e1', sign: 'draw' },
      { square: 'e8', sign: 'draw' },
    ]
    expect(marks('1/2-1/2', 'Game drawn by agreement')).toEqual(both)
    expect(marks('1/2-1/2', 'Time forfeit')).toEqual(both)
    expect(marks('1/2-1/2', '?')).toEqual(both)
  })

  it('marks nothing in an unfinished game or when the reason is unknown', () => {
    expect(marks('*', 'Unterminated')).toEqual([])
    expect(marks('1-0', '?')).toEqual([])
  })
})

describe('endReason', () => {
  const played = (white: string, black: string) =>
    ({ white: { result: white }, black: { result: black } }) as ChessComGame

  it.each([
    ['win', 'checkmated', 'checkmate'],
    ['win', 'resigned', 'resignation'],
    ['timeout', 'win', 'timeout'],
    ['abandoned', 'win', 'abandonment'],
    ['agreed', 'agreed', 'agreement'],
    ['repetition', 'repetition', 'repetition'],
    ['stalemate', 'stalemate', 'stalemate'],
    ['insufficient', 'insufficient', 'insufficient material'],
    ['50move', '50move', '50-move rule'],
    ['timevsinsufficient', 'timevsinsufficient', 'timeout vs insufficient material'],
  ])('reads Chess.com result codes %s / %s', (white, black, expected) => {
    expect(endReason(played(white, black))).toBe(expected)
  })

  it('returns null for a code it does not know', () => {
    expect(endReason(played('win', 'lose'))).toBeNull()
    expect(endReason(played('win', 'constructor'))).toBeNull()
  })
})
