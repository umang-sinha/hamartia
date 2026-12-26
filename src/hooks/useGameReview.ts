import { useCallback, useEffect, useRef, useState } from 'react'
import { analyzePositions } from '../engine/analyzer'
import { reviewMove, type ReviewedMove } from '../engine/classifier'
import { isAbortError, type EngineEvaluation } from '../engine/stockfishWorker'
import type { Game } from '../lib/game'

interface ReviewState {
  game: Game | null
  /** One per position analyzed so far; index 0 is the starting position. */
  evaluations: EngineEvaluation[]
  /** One per move analyzed so far. */
  reviewed: ReviewedMove[]
  status: 'idle' | 'analyzing' | 'done'
}

const EMPTY: ReviewState = { game: null, evaluations: [], reviewed: [], status: 'idle' }

/** Owns the loaded game and its full-game engine analysis. */
export function useGameReview(onError: (message: string) => void) {
  const [state, setState] = useState<ReviewState>(EMPTY)
  const running = useRef<AbortController | null>(null)

  const cancel = useCallback(() => {
    running.current?.abort()
    running.current = null
    setState((s) => (s.status === 'analyzing' ? { ...s, status: 'idle' } : s))
  }, [])

  const analyze = useCallback(
    async (game: Game, depth: number) => {
      running.current?.abort()
      const controller = new AbortController()
      running.current = controller
      setState({ game, evaluations: [], reviewed: [], status: 'analyzing' })

      let previous: EngineEvaluation | null = null
      try {
        await analyzePositions(game.fens, {
          depth,
          signal: controller.signal,
          endsInDraw: game.endsInDraw,
          onPosition: (index, evaluation) => {
            const review = previous && reviewMove(game.moves[index - 1], previous, evaluation)
            previous = evaluation
            setState((s) => ({
              ...s,
              evaluations: [...s.evaluations, evaluation],
              reviewed: review ? [...s.reviewed, review] : s.reviewed,
            }))
          },
        })
        setState((s) => ({ ...s, status: 'done' }))
      } catch (error) {
        if (isAbortError(error)) return
        setState((s) => ({ ...s, status: 'idle' }))
        onError(error instanceof Error ? error.message : 'The analysis failed.')
      }
    },
    [onError],
  )

  const clear = useCallback(() => {
    cancel()
    setState(EMPTY)
  }, [cancel])

  useEffect(() => () => running.current?.abort(), [])

  return { ...state, analyze, cancel, clear }
}
