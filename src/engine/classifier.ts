import { pvToSan, type GameMove } from '../lib/game'
import { winProbability, type Score } from './score'
import type { EngineEvaluation } from './stockfishWorker'

export const CLASSIFICATIONS = [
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

export function classify(deltaW: number, playedBestMove: boolean): Classification {
  if (playedBestMove) return 'best'
  if (deltaW <= 3.5) return 'excellent'
  if (deltaW <= 6.5) return 'good'
  if (deltaW <= 12) return 'inaccuracy'
  if (deltaW <= 22) return 'mistake'
  return 'blunder'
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
    classification: classify(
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
