import { Chess } from 'chess.js'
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

export interface AnalyzeOptions {
  depth: number
  signal: AbortSignal
  /** The last position is a draw by rule (repetition, 50 moves) that its FEN alone cannot show. */
  endsInDraw?: boolean
  /** Called after each position; `index` 0 is the starting position. */
  onPosition: (index: number, evaluation: EngineEvaluation) => void
}

/** Evaluates every position of a game in order. Rejects with an AbortError when cancelled. */
export async function analyzePositions(fens: string[], options: AnalyzeOptions) {
  const { depth, signal, endsInDraw, onPosition } = options
  if (signal.aborted) throw abortError()
  const engine = new StockfishEngine()
  const cancel = () => engine.terminate()
  signal.addEventListener('abort', cancel, { once: true })
  try {
    await engine.newGame()
    const evaluations: EngineEvaluation[] = []
    for (const [index, fen] of fens.entries()) {
      const evaluation =
        endsInDraw && index === fens.length - 1
          ? drawEvaluation()
          : await evaluatePosition(engine, fen, { depth })
      if (signal.aborted) throw abortError()
      evaluations.push(evaluation)
      onPosition(index, evaluation)
    }
    return evaluations
  } finally {
    signal.removeEventListener('abort', cancel)
    engine.terminate()
  }
}
