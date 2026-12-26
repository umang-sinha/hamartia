import { Undo2 } from 'lucide-react'
import type { EngineEvaluation } from '../engine/stockfishWorker'
import { numberLine, pvToSan } from '../lib/game'
import { ScoreChip } from './FeedbackCard'

interface Props {
  startFen: string
  /** Moves tried so far, in SAN. */
  line: string[]
  fen: string
  evaluation: EngineEvaluation | null
  onExit: () => void
}

export function ExploreCard({ startFen, line, fen, evaluation, onExit }: Props) {
  const continuation = evaluation ? pvToSan(fen, evaluation.pv) : []
  return (
    <div className="space-y-2 rounded-lg border border-cta/50 bg-app p-3 text-sm" data-testid="explore">
      <div className="flex items-center gap-2">
        <span className="flex-1 font-bold">Exploring</span>
        {evaluation ? (
          <>
            {evaluation.depth > 0 && (
              <span className="text-xs text-muted">depth {evaluation.depth}</span>
            )}
            <ScoreChip score={evaluation.score} />
          </>
        ) : (
          <span className="text-xs text-muted">Evaluating…</span>
        )}
      </div>
      <p className="font-semibold">{numberLine(startFen, line)}</p>
      <p className="h-5 truncate text-muted">
        {continuation.length > 0 && `Engine: ${numberLine(fen, continuation)}`}
      </p>
      <button className="btn-primary flex w-full items-center justify-center gap-2" onClick={onExit}>
        <Undo2 className="size-4" aria-hidden />
        Return to Game
      </button>
    </div>
  )
}
