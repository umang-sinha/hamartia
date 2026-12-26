import { lazy, Suspense, useMemo, type ReactNode } from 'react'
import { summarize, type ReviewedMove } from '../engine/classifier'
import { findHamartia } from '../engine/hamartia'
import type { EngineEvaluation } from '../engine/stockfishWorker'
import { useOpening } from '../hooks/useOpening'
import { describeEnding } from '../lib/ending'
import type { Game } from '../lib/game'
import { AccuracyHeader } from './AccuracyHeader'
import { BreakdownTable } from './BreakdownTable'
import { DepthPicker } from './DepthPicker'
import { FeedbackCard } from './FeedbackCard'
import { HamartiaCard } from './HamartiaCard'
import { MoveList } from './MoveList'

const AdvantageGraph = lazy(() => import('./AdvantageGraph'))

interface Props {
  game: Game
  evaluations: EngineEvaluation[]
  reviewed: ReviewedMove[]
  status: 'idle' | 'analyzing' | 'done'
  ply: number
  depth: number
  /** Replaces the feedback card while the user explores a side line. */
  explore: ReactNode
  onDepthChange: (depth: number) => void
  onAnalyze: () => void
  onCancel: () => void
  onSelect: (ply: number) => void
}

export function ReviewPanel(props: Props) {
  const { game, evaluations, reviewed, status, ply, explore, onSelect } = props
  const white = useMemo(() => summarize(reviewed, 'w'), [reviewed])
  const black = useMemo(() => summarize(reviewed, 'b'), [reviewed])
  const ending = describeEnding(game)
  const opening = useOpening(game)
  const hamartia = useMemo(
    () => (status === 'done' ? findHamartia(game, reviewed) : null),
    [game, reviewed, status],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
      {(ending || game.timeControl || opening) && (
        <div className="text-center text-sm text-balance text-muted">
          {ending && (
            <span className="font-semibold text-ink" data-testid="ending">
              {ending}
            </span>
          )}
          {ending && game.timeControl && ' · '}
          {game.timeControl && (
            <span className="whitespace-nowrap" data-testid="time-control">
              {game.timeControl}
            </span>
          )}
          {opening && <p data-testid="opening">{opening}</p>}
        </div>
      )}
      {status === 'analyzing' && (
        <Progress done={reviewed.length} total={game.moves.length} onCancel={props.onCancel} />
      )}
      {status === 'idle' && (
        <div className="space-y-3">
          <DepthPicker depth={props.depth} onChange={props.onDepthChange} />
          <button className="btn-primary w-full" onClick={props.onAnalyze}>
            Start Analysis
          </button>
        </div>
      )}
      {status === 'done' && (
        <>
          {hamartia && <HamartiaCard game={game} hamartia={hamartia} onSelect={onSelect} />}
          <AccuracyHeader game={game} white={white} black={black} />
          <Suspense fallback={<div className="h-24 shrink-0 rounded-lg bg-[#403d39]" />}>
            <AdvantageGraph
              evaluations={evaluations}
              reviewed={reviewed}
              ply={ply}
              onSelect={onSelect}
            />
          </Suspense>
        </>
      )}
      {explore ?? (status === 'done' && <FeedbackCard review={reviewed[ply - 1] ?? null} />)}
      <MoveList
        moves={game.moves}
        reviewed={reviewed}
        ply={ply}
        result={game.result}
        onSelect={onSelect}
      />
      {status === 'done' && <BreakdownTable white={white} black={black} />}
    </div>
  )
}

function Progress({ done, total, onCancel }: { done: number; total: number; onCancel: () => void }) {
  const current = Math.min(done + 1, total)
  return (
    <div className="space-y-2.5 rounded-lg bg-app p-3" data-testid="progress">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold tabular-nums">
          Analyzing move {current} / {total}...
        </span>
        <button className="btn-secondary !py-1 text-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <div
        role="progressbar"
        aria-label="Analysis progress"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        className="h-2 overflow-hidden rounded-full bg-[#4a4743]"
      >
        <div
          className="h-full rounded-full bg-cta transition-[width] duration-200"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
    </div>
  )
}
