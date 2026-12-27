import { Chess } from 'chess.js'
import type { Game, GameMove } from '../lib/game'
import { mayBeSpecial, reviewMove, SPECIAL_GAP, winProbabilityDrop, type ReviewedMove } from './classifier'
import { isObvious } from './sacrifice'
import { winProbability } from './score'
import {
  abortError,
  StockfishEngine,
  type EngineEvaluation,
  type EvaluateOptions,
} from './stockfishWorker'

export const DEPTHS = [
  { label: 'Fast', depth: 12 },
  { label: 'Balanced', depth: 15 },
  { label: 'Deep', depth: 18 },
] as const

export const DEFAULT_DEPTH = 15
/** Phones are several times slower than computers. */
export const PHONE_DEPTH = 12

/** Scores finished positions directly: the engine has no move to search there. */
export function terminalEvaluation(fen: string): EngineEvaluation | null {
  const chess = new Chess(fen)
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? 'b' : 'w'
    return { score: { kind: 'mate', moves: 0, winner }, bestMove: null, pv: [], depth: 0 }
  }
  if (chess.isStalemate() || chess.isInsufficientMaterial()) return drawEvaluation()
  return null
}

const drawEvaluation = (): EngineEvaluation => ({
  score: { kind: 'cp', cp: 0 },
  bestMove: null,
  pv: [],
  depth: 0,
})

export async function evaluatePosition(
  engine: StockfishEngine,
  fen: string,
  options: EvaluateOptions,
): Promise<EngineEvaluation> {
  return terminalEvaluation(fen) ?? engine.evaluate(fen, options)
}

/**
 * The most positions searched for one evaluation. A few positions would otherwise take as long
 * as half the game, for hardly any difference in the ratings.
 */
const maxNodes = (depth: number) => (depth > DEFAULT_DEPTH ? 1_000_000 : 200_000)

/** Enough to see whether a second-best move deserves a full search. */
const GLANCE_NODES = 20_000

/** Positions an engine takes on at a time. Neighbors go together, as one search helps the next. */
const BLOCK = 8

/** How many engines to run at once: all cores but one, within reason. */
export function engineCount(cores: number | undefined): number {
  return Math.min(4, Math.max(2, (cores ?? 0) - 1))
}

export interface AnalyzeOptions {
  depth: number
  /** Engines to share the work between. The evaluations are the same for any number. */
  engines: number
  signal: AbortSignal
  /** The last position is a draw by rule (repetition, 50 moves) that its FEN alone cannot show. */
  endsInDraw?: boolean
  /** The moves of the game. With them, great and brilliant moves can be told from the best. */
  moves?: GameMove[]
  /** Called for each position in order; `index` 0 is the starting position. */
  onPosition: (index: number, evaluation: EngineEvaluation) => void
}

/** Evaluates every position of a game. Rejects with an AbortError when cancelled. */
export async function analyzePositions(fens: string[], options: AnalyzeOptions) {
  const { depth, signal, endsInDraw, moves, onPosition } = options
  if (signal.aborted) throw abortError()
  const limits = { depth, nodes: maxNodes(depth) }
  const running: StockfishEngine[] = []
  const evaluations: EngineEvaluation[] = []
  let next = 0
  let reported = 0

  const start = () => {
    const engine = new StockfishEngine()
    running.push(engine)
    return engine
  }
  const stop = () => running.forEach((engine) => engine.terminate())

  async function work(engine: StockfishEngine) {
    while (next < fens.length) {
      const from = next
      next += BLOCK
      // Forgets the previous block, so that it makes no difference which engine had it.
      await engine.newGame()
      for (let i = from; i < Math.min(from + BLOCK, fens.length); i++) {
        evaluations[i] =
          endsInDraw && i === fens.length - 1
            ? drawEvaluation()
            : await evaluate(engine, i)
        if (signal.aborted) throw abortError()
        for (; evaluations[reported]; reported++) onPosition(reported, evaluations[reported])
      }
    }
  }

  async function evaluate(engine: StockfishEngine, i: number): Promise<EngineEvaluation> {
    const best = await evaluatePosition(engine, fens[i], limits)
    const move = moves?.[i]
    if (!move || best.bestMove !== move.uci || signal.aborted) return best
    if (!mayBeSpecial(best.score, move.color) || isObvious(move, moves[i - 1])) return best
    const searchMoves = new Chess(fens[i])
      .moves({ verbose: true })
      .map(({ lan }) => lan)
      .filter((uci) => uci !== move.uci)
    const glance = await engine.evaluate(fens[i], { depth, nodes: GLANCE_NODES, searchMoves })
    const gap = winProbabilityDrop(winProbability(best.score), winProbability(glance.score), move.color)
    // A smaller gap still matters for a sacrifice, but then a rough score will do.
    const { score } = gap < SPECIAL_GAP / 2 ? glance : await engine.evaluate(fens[i], { ...limits, searchMoves })
    return { ...best, secondBest: score }
  }

  /** Joins in if it can: a phone may lack the memory for another engine. */
  async function help() {
    const engine = start()
    const ready = await engine.newGame().then(() => true, () => false)
    if (ready) await work(engine)
  }

  signal.addEventListener('abort', stop, { once: true })
  try {
    // Once the first engine runs, the others find its files in the browser's cache.
    const first = start()
    await first.newGame()
    const helpers = Math.min(options.engines, Math.ceil(fens.length / BLOCK)) - 1
    await Promise.all([work(first), ...Array.from({ length: helpers }, help)])
    return evaluations
  } finally {
    signal.removeEventListener('abort', stop)
    stop()
  }
}

export interface AnalyzeGamesOptions {
  depth: number
  signal: AbortSignal
  /** Called with the share of positions done, 0-1. */
  onProgress: (progress: number) => void
}

/**
 * Reviews many games, several at a time. Ratings are the same as in a single review of the same
 * depth, except that it does not look for great moves and may miss brilliant ones.
 */
export async function analyzeGames(
  games: Game[],
  { depth, signal, onProgress }: AnalyzeGamesOptions,
): Promise<ReviewedMove[][]> {
  const failure = new AbortController()
  const either = AbortSignal.any([signal, failure.signal])
  const total = games.reduce((sum, game) => sum + game.fens.length, 0)
  const reviews: ReviewedMove[][] = []
  let done = 0
  let next = 0

  async function work() {
    while (next < games.length) {
      const index = next++
      const { fens, moves, endsInDraw } = games[index]
      const onPosition = () => onProgress(++done / total)
      const evaluations = await analyzePositions(fens, {
        depth,
        engines: 1,
        signal: either,
        endsInDraw,
        onPosition,
      })
      reviews[index] = moves.map((move, i) => reviewMove(move, evaluations[i], evaluations[i + 1]))
    }
  }

  const engines = engineCount(navigator.hardwareConcurrency)
  try {
    await Promise.all(Array.from({ length: engines }, work))
  } catch (error) {
    failure.abort() // One engine failed, so the others have nothing left to work for.
    throw error
  }
  return reviews
}
