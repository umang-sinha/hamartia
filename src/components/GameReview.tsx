import { Chess } from 'chess.js'
import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { isError, type ReviewedMove } from '../engine/classifier'
import type { EngineEvaluation } from '../engine/stockfishWorker'
import { useLiveEval } from '../hooks/useLiveEval'
import { useMoveSounds } from '../hooks/useMoveSounds'
import { markKings } from '../lib/ending'
import type { Game } from '../lib/game'
import { getMaterial } from '../lib/material'
import { formatRoute, type Route } from '../lib/route'
import { count } from '../lib/usage'
import { Brand } from './Brand'
import { Controls } from './Controls'
import { EvalBar } from './EvalBar'
import { ExploreCard } from './ExploreCard'
import { PlayerPlate } from './PlayerPlate'
import { ReviewBoard } from './ReviewBoard'
import { ReviewPanel } from './ReviewPanel'
import { ShareButton } from './ShareButton'

interface ExploreMove {
  san: string
  from: string
  to: string
  fen: string
}

type ReviewRoute = Extract<Route, { view: 'review' }>

interface Props {
  game: Game
  evaluations: EngineEvaluation[]
  reviewed: ReviewedMove[]
  status: 'idle' | 'analyzing' | 'done'
  /** Where the review opens: the move, and the color at the bottom of the board. */
  link: ReviewRoute
  depth: number
  showArrow: boolean
  onDepthChange: (depth: number) => void
  onToggleArrow: () => void
  onAnalyze: () => void
  onCancel: () => void
  onBack: () => void
  /** Reports what is on the board, a moment after it stops changing. */
  onMoved: (link: ReviewRoute) => void
  onError: (message: string) => void
}

/** The board and everything beside it, for one game. */
export function GameReview({ game, evaluations, reviewed, showArrow, ...props }: Props) {
  const [ply, setPly] = useState(Math.min(props.link.ply, game.moves.length))
  const [orientation, setOrientation] = useState(props.link.side)
  /** Moves tried from the current game position; empty when following the game. */
  const [explored, setExplored] = useState<ExploreMove[]>([])

  const gameFen = game.fens[ply]
  const exploring = explored.length > 0
  const fen = exploring ? explored[explored.length - 1].fen : gameFen
  const lastPly = game.moves.length
  const shownMove = exploring ? explored[explored.length - 1] : game.moves[ply - 1]
  const [soundOn, toggleSound] = useMoveSounds(fen, shownMove?.san ?? null)

  const liveEvaluation = useLiveEval(exploring ? fen : null, props.onError)
  const evaluation = exploring ? liveEvaluation : (evaluations[ply] ?? null)
  // Holds the last value while a new position is being searched, so the bar does not jump to 0.
  const [barScore, setBarScore] = useState(evaluation?.score ?? null)
  if (evaluation && evaluation.score !== barScore) setBarScore(evaluation.score)
  if (!evaluation && !exploring && barScore) setBarScore(null)

  // The start page may have been scrolled down on a small screen.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const link: ReviewRoute = { ...props.link, side: orientation, ply }
  const reportMove = useEffectEvent(() => props.onMoved(link))
  useEffect(() => {
    // Browsers refuse to change the address too often, as a held-down arrow key would.
    const timer = setTimeout(reportMove, 300)
    return () => clearTimeout(timer)
  }, [ply, orientation])

  const goTo = useCallback(
    (target: number) => {
      setExplored([])
      setPly(Math.max(0, Math.min(lastPly, target)))
    },
    [lastPly],
  )
  const previous = useCallback(() => {
    if (exploring) setExplored((moves) => moves.slice(0, -1))
    else goTo(ply - 1)
  }, [exploring, goTo, ply])
  const next = useCallback(() => {
    if (!exploring) goTo(ply + 1)
  }, [exploring, goTo, ply])
  const flip = useCallback(() => setOrientation((o) => (o === 'white' ? 'black' : 'white')), [])

  const shortcuts = useRef<Record<string, () => void>>({})
  useEffect(() => {
    shortcuts.current = {
      ArrowLeft: previous,
      ArrowRight: next,
      ArrowUp: () => goTo(0),
      ArrowDown: () => goTo(lastPly),
      f: flip,
      F: flip,
      m: toggleSound,
      M: toggleSound,
    }
  }, [previous, next, goTo, lastPly, flip, toggleSound])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select')) return
      const action = shortcuts.current[event.key]
      if (!action) return
      event.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function tryMove(from: string, to: string): boolean {
    const chess = new Chess(fen)
    try {
      // Promotions always become a queen; `promotion` is ignored for other moves.
      const move = chess.move({ from, to, promotion: 'q' })
      setExplored((moves) => [...moves, { san: move.san, from, to, fen: move.after }])
      count('try-move')
      return true
    } catch {
      return false
    }
  }

  const material = useMemo(() => getMaterial(fen), [fen])
  const kingMarks = useMemo(() => markKings(game), [game])
  const review = reviewed[ply - 1] ?? null
  const bestMove =
    !exploring && showArrow && review && isError(review.classification) ? review.bestMove : null

  const plate = (color: 'w' | 'b') => (
    <PlayerPlate color={color} material={material} player={color === 'w' ? game.white : game.black} />
  )

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-4 p-2 max-lg:pb-[calc(5rem+env(safe-area-inset-bottom))] sm:p-4 sm:max-lg:pb-[calc(5rem+env(safe-area-inset-bottom))] lg:h-dvh lg:flex-row lg:justify-center lg:gap-6">
      <section
        aria-label="Board"
        className="mx-auto w-full max-w-[calc(100dvh-7rem)] min-w-0 max-lg:max-w-[calc(100dvh-11.5rem-env(safe-area-inset-bottom))] self-start lg:mx-0"
      >
        <div className="pl-8 sm:pl-9">{plate(orientation === 'white' ? 'b' : 'w')}</div>
        <div className="my-1.5 flex gap-2">
          <EvalBar score={barScore} orientation={orientation} />
          <ReviewBoard
            fen={fen}
            orientation={orientation}
            lastMove={shownMove ?? null}
            badge={exploring ? null : (review?.classification ?? null)}
            kingMarks={!exploring && ply === lastPly ? kingMarks : []}
            bestMove={bestMove}
            onMove={tryMove}
          />
        </div>
        <div className="pl-8 sm:pl-9">{plate(orientation === 'white' ? 'w' : 'b')}</div>
      </section>

      <section
        aria-label="Game review"
        className="flex min-h-0 w-full flex-col overflow-hidden rounded-xl bg-panel lg:w-[420px] lg:shrink-0"
      >
        <header className="flex h-13 shrink-0 items-center border-b border-line px-3">
          <div className="flex-1">
            <button
              onClick={props.onBack}
              className="-ml-0.5 flex items-center gap-1 rounded px-1 py-1 text-sm text-muted hover:text-ink"
            >
              <ArrowLeft className="size-4" aria-hidden /> Games
            </button>
          </div>
          <Brand />
          <div className="flex flex-1 justify-end">
            <ShareButton
              link={() => new URL(formatRoute(link), window.location.href).href}
              onError={props.onError}
            />
          </div>
        </header>
        <ReviewPanel
          game={game}
          evaluations={evaluations}
          reviewed={reviewed}
          status={props.status}
          ply={ply}
          depth={props.depth}
          explore={
            exploring ? (
              <ExploreCard
                startFen={gameFen}
                line={explored.map((m) => m.san)}
                fen={fen}
                evaluation={liveEvaluation}
                onExit={() => setExplored([])}
              />
            ) : null
          }
          onDepthChange={props.onDepthChange}
          onAnalyze={props.onAnalyze}
          onCancel={props.onCancel}
          onSelect={goTo}
        />
        <Controls
          canGoBack={exploring || ply > 0}
          canGoForward={!exploring && ply < lastPly}
          showArrow={showArrow}
          soundOn={soundOn}
          onFirst={() => goTo(0)}
          onPrevious={previous}
          onNext={next}
          onLast={() => goTo(lastPly)}
          onFlip={flip}
          onToggleArrow={props.onToggleArrow}
          onToggleSound={toggleSound}
        />
      </section>
    </div>
  )
}
