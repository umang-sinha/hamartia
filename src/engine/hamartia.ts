import type { Game } from '../lib/game'
import { isSerious, type ReviewedMove } from './classifier'
import { winProbability, type Score } from './score'

/** Below this winning chance (0-100) a player counts as losing rather than still in the game. */
const IN_THE_GAME = 40
/** From this winning chance (0-100) on, a game counts as won. */
export const WINNING = 80

/**
 * Why a player lost, or only drew. Chances are the player's own, 0-100; `ply` is one of their
 * moves. After a draw, the only kind is `move`.
 */
export type Hamartia = { player: 'w' | 'b' } & (
  | { kind: 'move'; ply: number; before: number; after: number }
  /** Lost in small steps; `ply` is the last move with a real chance. */
  | { kind: 'slide'; ply: number; before: number }
  /** Still in the game at the end: lost on time or by resigning, not by a move. */
  | { kind: 'unlost'; chance: number }
)

const chanceOf = (player: 'w' | 'b', score: Score) =>
  player === 'w' ? winProbability(score) : 100 - winProbability(score)

/**
 * Finds the move that lost the game: the last one the loser made while still in it, if that
 * was a real mistake. Earlier mistakes do not count, because the winner gave them back.
 * In a draw, it is the last move that threw away a win.
 */
export function findHamartia({ result }: Pick<Game, 'result'>, reviewed: ReviewedMove[]): Hamartia | null {
  if (reviewed.length === 0) return null
  if (result === '1/2-1/2') return findThrownWin(reviewed)
  const player: 'w' | 'b' | null = result === '1-0' ? 'b' : result === '0-1' ? 'w' : null
  if (!player) return null
  const chance = (score: Score) => chanceOf(player, score)

  const atTheEnd = chance(reviewed[reviewed.length - 1].after)
  if (atTheEnd >= IN_THE_GAME) return { kind: 'unlost', player, chance: atTheEnd }

  const index = reviewed.findLastIndex(
    (r) => r.move.color === player && chance(r.before) >= IN_THE_GAME,
  )
  if (index < 0) return null
  const { classification, before, after } = reviewed[index]
  const last = { player, ply: index + 1, before: chance(before) }
  return isSerious(classification)
    ? { kind: 'move', ...last, after: chance(after) }
    : { kind: 'slide', ...last }
}

function findThrownWin(reviewed: ReviewedMove[]): Hamartia | null {
  const index = reviewed.findLastIndex((r) => chanceOf(r.move.color, r.before) >= WINNING)
  if (index < 0) return null
  const { classification, move, ...scores } = reviewed[index]
  const before = chanceOf(move.color, scores.before)
  const after = chanceOf(move.color, scores.after)
  if (!isSerious(classification) || after >= WINNING) return null
  return { kind: 'move', player: move.color, ply: index + 1, before, after }
}
