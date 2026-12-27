import { useCallback, useEffect, useRef, useState } from 'react'
import { analyzePositions, engineCount } from '../engine/analyzer'
import { reviewMove, type ReviewedMove } from '../engine/classifier'
import { findHamartia } from '../engine/hamartia'
import { isAbortError, type EngineEvaluation } from '../engine/stockfishWorker'
import type { Game } from '../lib/game'
import { loadReview, saveReview } from '../lib/savedReviews'
import { count, countHamartia, device, reviewTime } from '../lib/usage'

interface ReviewState {
  /** The text that stands for the game in its link. */
  id: string | null
  game: Game | null
  /** One per position analyzed so far; index 0 is the starting position. */
  evaluations: EngineEvaluation[]
  /** One per move analyzed so far. */
  reviewed: ReviewedMove[]
  status: 'idle' | 'analyzing' | 'done'
}

const EMPTY: ReviewState = {
  id: null,
  game: null,
  evaluations: [],
  reviewed: [],
  status: 'idle',
}

const reviewAll = (game: Game, evaluations: EngineEvaluation[]) =>
  game.moves.map((move, i) => reviewMove(move, evaluations[i], evaluations[i + 1]))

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
    async (id: string, game: Game, depth: number) => {
      running.current?.abort()
      const controller = new AbortController()
      running.current = controller
      setState({ id, game, evaluations: [], reviewed: [], status: 'analyzing' })
      count(`review-started/${device()}`)
      count(`review-depth/${depth}`)
      const start = performance.now()

      let previous: EngineEvaluation | null = null
      try {
        const evaluations = await analyzePositions(game.fens, {
          depth,
          engines: engineCount(navigator.hardwareConcurrency),
          signal: controller.signal,
          endsInDraw: game.endsInDraw,
          moves: game.moves,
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
        saveReview(id, depth, evaluations)
        setState((s) => ({ ...s, status: 'done' }))
        count(`review-finished/${device()}`)
        count(reviewTime(performance.now() - start, device()))
        countHamartia(findHamartia(game, reviewAll(game, evaluations)))
      } catch (error) {
        if (isAbortError(error)) return
        setState((s) => ({ ...s, status: 'idle' }))
        count(`review-failed/${device()}`)
        onError(error instanceof Error ? error.message : 'The analysis failed.')
      }
    },
    [onError],
  )

  /** Shows a game, with its earlier review if this browser tab still has one. */
  const open = useCallback(
    (id: string, game: Game, depth: number) => {
      const saved = loadReview(id, depth, game.fens.length)
      if (!saved) return void analyze(id, game, depth)
      running.current?.abort()
      setState({
        id,
        game,
        evaluations: saved,
        reviewed: reviewAll(game, saved),
        status: 'done',
      })
    },
    [analyze],
  )

  const clear = useCallback(() => {
    cancel()
    setState(EMPTY)
  }, [cancel])

  useEffect(() => () => running.current?.abort(), [])

  return { ...state, open, analyze, cancel, clear }
}
