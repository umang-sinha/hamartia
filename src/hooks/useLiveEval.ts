import { useEffect, useRef, useState } from 'react'
import { evaluatePosition } from '../engine/analyzer'
import { isAbortError, StockfishEngine, type EngineEvaluation } from '../engine/stockfishWorker'

const LIVE_DEPTH = 18

/** Evaluates one position at a time as it changes, updating as the search deepens. */
export function useLiveEval(fen: string | null, onError: (message: string) => void) {
  const engine = useRef<StockfishEngine | null>(null)
  const [result, setResult] = useState<{ fen: string; evaluation: EngineEvaluation } | null>(null)

  useEffect(() => {
    if (!fen) return
    const controller = new AbortController()
    const update = (evaluation: EngineEvaluation) => {
      if (!controller.signal.aborted) setResult({ fen, evaluation })
    }
    engine.current ??= new StockfishEngine()
    evaluatePosition(engine.current, fen, {
      depth: LIVE_DEPTH,
      signal: controller.signal,
      onUpdate: update,
    }).then(update, (error: unknown) => {
      if (controller.signal.aborted || isAbortError(error)) return
      engine.current?.terminate()
      engine.current = null // Start fresh on the next position.
      onError(error instanceof Error ? error.message : 'The live evaluation failed.')
    })
    return () => controller.abort()
  }, [fen, onError])

  useEffect(
    () => () => {
      engine.current?.terminate()
      engine.current = null
    },
    [],
  )

  return result && result.fen === fen ? result.evaluation : null
}
