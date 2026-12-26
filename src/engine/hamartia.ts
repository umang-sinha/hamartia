import type { Game } from '../lib/game'
import { isSerious, type ReviewedMove } from './classifier'
import { winProbability, type Score } from './score'

/** Below this winning chance (0-100) a player counts as losing rather than still in the game. */
const IN_THE_GAME = 40

/** Why the loser lost. Chances are the loser's own, 0-100; `ply` is a move by the loser. */
export type Hamartia = { loser: 'w' | 'b' } & (
  | { kind: 'move'; ply: number; before: number; after: number }
  /** Lost in small steps; `ply` is the last move with a real chance. */
  | { kind: 'slide'; ply: number; before: number }
  /** Still in the game at the end: lost on time or by resigning, not by a move. */
  | { kind: 'unlost'; chance: number }
)

/**
 * Finds the move that lost the game: the last one the loser made while still in it, if that
 * was a real mistake. Earlier mistakes do not count, because the winner gave them back.
 */
export function findHamartia({ result }: Pick<Game, 'result'>, reviewed: ReviewedMove[]): Hamartia | null {
  const loser: 'w' | 'b' | null = result === '1-0' ? 'b' : result === '0-1' ? 'w' : null
  if (!loser || reviewed.length === 0) return null
  const chance = (score: Score) =>
    loser === 'w' ? winProbability(score) : 100 - winProbability(score)

  const atTheEnd = chance(reviewed[reviewed.length - 1].after)
  if (atTheEnd >= IN_THE_GAME) return { kind: 'unlost', loser, chance: atTheEnd }

  const index = reviewed.findLastIndex(
    (r) => r.move.color === loser && chance(r.before) >= IN_THE_GAME,
  )
  if (index < 0) return null
  const { classification, before, after } = reviewed[index]
  const last = { loser, ply: index + 1, before: chance(before) }
  return isSerious(classification)
    ? { kind: 'move', ...last, after: chance(after) }
    : { kind: 'slide', ...last }
}
