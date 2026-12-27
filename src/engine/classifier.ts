import { pvToSan, type GameMove } from '../lib/game'
import { sacrificed } from './sacrifice'
import { winProbability, type Score } from './score'
import type { EngineEvaluation } from './stockfishWorker'

export const CLASSIFICATIONS = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
] as const
export type Classification = (typeof CLASSIFICATIONS)[number]

export interface ReviewedMove {
  move: GameMove
  classification: Classification
  /** Win probability lost by the mover, 0-100. */
  deltaW: number
  accuracy: number
  before: Score
  after: Score
  /** The engine's line from the position before the move, in SAN. */
  bestLine: string[]
  bestMove: string | null
  /** The engine's lines without this move and after it, in UCI. */
  bestPv: string[]
  reply: string[]
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Win probability the mover lost. Both inputs are White's win probability. */
export function winProbabilityDrop(before: number, after: number, mover: 'w' | 'b'): number {
  return Math.max(0, mover === 'w' ? before - after : after - before)
}

/** The rating by winning chance alone, which special moves then rise above. */
export function classify(deltaW: number, playedBestMove: boolean): Classification {
  if (playedBestMove) return 'best'
  if (deltaW <= 3.5) return 'excellent'
  if (deltaW <= 6.5) return 'good'
  if (deltaW <= 12) return 'inaccuracy'
  if (deltaW <= 22) return 'mistake'
  return 'blunder'
}

/** A great move is this much better than any other, which makes all others at least mistakes. */
export const SPECIAL_GAP = 12
/** The least winning chance a special move must keep: finding it was worth something. */
const WORTH_FINDING = 45
/** With a chance like this and no need for the move, it is not special. */
const ALREADY_WINNING = 85
/** How much worse than the best move a brilliant one may be. */
const NEARLY_BEST = 1.5

const chanceOf = (score: Score, player: 'w' | 'b') =>
  player === 'w' ? winProbability(score) : 100 - winProbability(score)

/** Whether a best move with this score can be great or brilliant at all. */
export const mayBeSpecial = (score: Score, player: 'w' | 'b') => chanceOf(score, player) >= WORTH_FINDING

function special(move: GameMove, before: EngineEvaluation, after: EngineEvaluation, deltaW: number) {
  const playedBest = before.bestMove === move.uci
  if (playedBest ? !before.secondBest : deltaW > NEARLY_BEST) return null
  if (!mayBeSpecial(after.score, move.color)) return null
  // Without this move, the player would have had this chance.
  const otherwise = chanceOf(playedBest ? before.secondBest! : before.score, move.color)
  if (otherwise <= ALREADY_WINNING && sacrificed(move)) return 'brilliant'
  const gap = chanceOf(before.score, move.color) - otherwise
  return playedBest && gap > SPECIAL_GAP ? 'great' : null
}

/** A checkmate that comes as fast as the engine's own is just as good. */
const matesAsFast = (before: Score, after: Score, player: 'w' | 'b') =>
  before.kind === 'mate' &&
  after.kind === 'mate' &&
  before.winner === player &&
  after.winner === player &&
  Math.abs(after.moves) < Math.abs(before.moves)

export function moveAccuracy(deltaW: number): number {
  return clamp(103.1668 * Math.exp(-0.04354 * deltaW) - 3.1669, 0, 100)
}

export function reviewMove(
  move: GameMove,
  before: EngineEvaluation,
  after: EngineEvaluation,
): ReviewedMove {
  const deltaW = winProbabilityDrop(
    winProbability(before.score),
    winProbability(after.score),
    move.color,
  )
  return {
    move,
    classification:
      special(move, before, after, deltaW) ??
      classify(
        deltaW,
        before.bestMove === move.uci || matesAsFast(before.score, after.score, move.color),
      ),
    deltaW,
    accuracy: moveAccuracy(deltaW),
    before: before.score,
    after: after.score,
    bestLine: pvToSan(move.before, before.pv),
    bestMove: before.bestMove,
    bestPv: before.pv,
    reply: after.pv,
  }
}

export interface PlayerSummary {
  /** Average move accuracy, or null if the player made no moves. */
  accuracy: number | null
  counts: Record<Classification, number>
}

export function summarize(moves: ReviewedMove[], color: 'w' | 'b'): PlayerSummary {
  const own = moves.filter((m) => m.move.color === color)
  const counts = Object.fromEntries(CLASSIFICATIONS.map((c) => [c, 0])) as PlayerSummary['counts']
  for (const m of own) counts[m.classification]++
  const total = own.reduce((sum, m) => sum + m.accuracy, 0)
  return { accuracy: own.length ? total / own.length : null, counts }
}

export const isError = (c: Classification) =>
  c === 'inaccuracy' || c === 'mistake' || c === 'blunder'

export const isSerious = (c: Classification) => c === 'mistake' || c === 'blunder'
