import { describe, expect, it } from 'vitest'
import { parseGame } from '../lib/game'
import { reviewMove } from './classifier'
import { findHamartia } from './hamartia'
import type { Score } from './score'

const MOVES = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6'

/** Finds the hamartia of a game whose positions have these scores, in centipawns for White. */
function hamartia(result: string, scores: (number | Score)[], termination = '') {
  const game = parseGame(`[Result "${result}"]\n[Termination "${termination}"]\n\n${MOVES} ${result}`)
  const evaluations = scores.map((s) => ({
    score: typeof s === 'number' ? ({ kind: 'cp', cp: s } as const) : s,
    bestMove: null,
    pv: [],
    depth: 1,
  }))
  const reviewed = game.moves.map((m, i) => reviewMove(m, evaluations[i], evaluations[i + 1]))
  return findHamartia(game, reviewed)
}

describe('findHamartia', () => {
  it('finds the mistake that lost the game, for either side', () => {
    expect(hamartia('0-1', [0, 0, 0, -500, -500, -500, -500])).toEqual({
      kind: 'move',
      player: 'w',
      ply: 3,
      before: 50,
      after: expect.closeTo(13.7, 1),
    })
    expect(hamartia('1-0', [0, 0, 500, 500, 500, 500, 500])).toMatchObject({
      kind: 'move',
      player: 'b',
      ply: 2,
    })
  })

  it('skips a mistake that the winner gave back', () => {
    const scores = [0, -600, 0, 0, 0, -500, -500]
    expect(hamartia('0-1', scores)).toMatchObject({ kind: 'move', ply: 5 })
  })

  it('ignores mistakes made once the game was already lost', () => {
    const mate = { kind: 'mate', moves: -2, winner: 'b' } as const
    expect(hamartia('0-1', [0, -300, -300, mate, mate, mate, mate])).toMatchObject({ ply: 1 })
  })

  it('names no culprit when the game slipped away in small steps', () => {
    expect(hamartia('0-1', [0, -40, -40, -90, -120, -200, -300])).toEqual({
      kind: 'slide',
      player: 'w',
      ply: 3,
      before: expect.closeTo(46.3, 1),
    })
  })

  it('says when the loser was still in the game at the end', () => {
    const scores = [0, 0, 0, 0, 0, 400, 400]
    expect(hamartia('0-1', scores, 'Bo won on time')).toEqual({
      kind: 'unlost',
      player: 'w',
      chance: expect.closeTo(81.3, 1),
    })
  })

  it('finds the move that threw away a win in a draw, for either side', () => {
    expect(hamartia('1/2-1/2', [0, 0, 500, 500, 500, 0, 0])).toEqual({
      kind: 'move',
      player: 'w',
      ply: 5,
      before: expect.closeTo(86.3, 1),
      after: 50,
    })
    // Both had a win; Black threw theirs away last.
    expect(hamartia('1/2-1/2', [600, -600, -600, -600, -600, -600, 0])).toMatchObject({
      player: 'b',
      ply: 6,
    })
  })

  it('has nothing to say about a draw without a win thrown away', () => {
    expect(hamartia('1/2-1/2', [0, 0, -200, 0, 0, 0, 0])).toBeNull()
    expect(hamartia('1/2-1/2', [0, 0, 500, 500, 500, 500, 500])).toBeNull()
    expect(hamartia('1/2-1/2', [0, 400, 400, 330, 250, 170, 90])).toBeNull()
  })

  it('has nothing to say about an unfinished game', () => {
    expect(hamartia('*', [0, 0, 0, -500, -500, -500, -500])).toBeNull()
  })

  it('has nothing to say when the loser never had a chance', () => {
    expect(hamartia('0-1', [-600, -600, -600, -600, -600, -600, -600])).toBeNull()
  })
})
