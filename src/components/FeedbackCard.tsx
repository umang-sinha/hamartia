import { useMemo } from 'react'
import type { ReviewedMove } from '../engine/classifier'
import { explainMove } from '../engine/explain'
import { formatScore, type Score } from '../engine/score'
import { numberLine } from '../lib/game'
import { ClassificationIcon } from './ClassificationIcon'
import { CLASSIFICATION_STYLE } from './classificationStyle'

export function ScoreChip({ score }: { score: Score }) {
  const whiteAhead = score.kind === 'mate' ? score.winner === 'w' : score.cp >= 0
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-xs font-bold tabular-nums ${whiteAhead ? 'bg-[#f1f0ee] text-[#191a1c]' : 'bg-[#101113] text-white'}`}
    >
      {formatScore(score)}
    </span>
  )
}

export function FeedbackCard({ review }: { review: ReviewedMove | null }) {
  const reason = useMemo(() => review && explainMove(review), [review])
  if (!review) {
    return (
      <div className="rounded-lg bg-app p-3 text-sm text-muted" data-testid="feedback">
        Step through the game to see feedback on each move.
      </div>
    )
  }
  const { move, classification, before, after, bestLine, bestMove } = review
  const playedBest = bestMove === move.uci
  return (
    <div className="space-y-2 rounded-lg bg-app p-3" data-testid="feedback">
      <div className="flex items-center gap-2">
        <ClassificationIcon classification={classification} size="1.5rem" />
        <span className="min-w-0 flex-1 truncate font-bold">
          {move.san} {CLASSIFICATION_STYLE[classification].phrase}
        </span>
        <span className="flex items-center gap-1 text-xs text-muted">
          <ScoreChip score={before} />
          <span aria-label="to">→</span>
          <ScoreChip score={after} />
        </span>
      </div>
      {reason && (
        <p className="text-sm" data-testid="reason">
          {reason}
        </p>
      )}
      {bestLine.length > 0 && (
        <div className="text-sm">
          {!playedBest && (
            <p>
              {classification === 'best' || classification === 'brilliant' ? 'Engine’s pick:' : 'Best was'}{' '}
              <strong>{bestLine[0]}</strong> ({formatScore(before)})
            </p>
          )}
          <p className="truncate text-muted" title={numberLine(move.before, bestLine)}>
            {numberLine(move.before, bestLine)}
          </p>
        </div>
      )}
    </div>
  )
}
