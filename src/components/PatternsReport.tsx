import { ArrowLeft } from 'lucide-react'
import type { Finding, Moment } from '../engine/patterns'
import { BATCH, type Patterns, type RecentGame } from '../hooks/usePatterns'
import { numberLine } from '../lib/game'

interface Props {
  progress: number | null
  patterns: Patterns | null
  onAddMore: () => void
  onCancel: () => void
  onBack: () => void
  onOpen: (game: RecentGame, ply: number) => void
}

/** What a player's latest games have in common. */
export function PatternsReport({ progress, patterns, onAddMore, onCancel, onBack, onOpen }: Props) {
  return (
    <div className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1" data-testid="patterns">
      <button
        className="-ml-0.5 flex items-center gap-1 rounded py-1 text-sm text-muted hover:text-ink"
        onClick={onBack}
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to games
      </button>
      {patterns && (
        <>
          <Score games={patterns.games} />
          {patterns.findings.map((finding) => (
            <FindingCard
              key={finding.kind + finding.title}
              finding={finding}
              games={patterns.games}
              onOpen={onOpen}
            />
          ))}
          {patterns.findings.length === 0 && (
            <p className="rounded-lg bg-app p-3 text-sm text-muted">
              Nothing clearly stands out in these games.
              {patterns.hasMore && ' With more games, smaller habits start to show.'}
            </p>
          )}
        </>
      )}
      {progress !== null ? (
        <Progress progress={progress} onCancel={onCancel} />
      ) : (
        patterns?.hasMore && (
          <button className="btn-secondary w-full text-sm" onClick={onAddMore}>
            Add {BATCH} more games
          </button>
        )
      )}
    </div>
  )
}

function Score({ games }: { games: RecentGame[] }) {
  const drawn = games.filter(({ game }) => game.result === '1/2-1/2').length
  const won = games.filter(({ game, side }) => game.result === (side === 'w' ? '1-0' : '0-1')).length
  return (
    <p className="text-sm text-muted">
      <span className="font-semibold text-ink">Last {games.length} games:</span> {won} won, {drawn}{' '}
      drawn, {games.length - won - drawn} lost
    </p>
  )
}

interface FindingCardProps {
  finding: Finding
  games: RecentGame[]
  onOpen: Props['onOpen']
}

function FindingCard({ finding, games, onOpen }: FindingCardProps) {
  return (
    <section className="rounded-lg bg-app p-3" data-testid="finding">
      <h2 className="font-bold">{finding.title}</h2>
      <p className="mt-0.5 text-sm text-[#d6d3cf]">{finding.detail}</p>
      <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Examples">
        {finding.moments.map((moment) => (
          <li key={moment.game} className="max-w-full">
            <button
              className="block max-w-full truncate rounded-md bg-[#3c3a37] px-2 py-1 text-xs transition-colors hover:bg-[#4a4743]"
              onClick={() => onOpen(games[moment.game], moment.ply)}
            >
              {describeMoment(games[moment.game], moment)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** `24. Bxg6 vs erik`, or `Final position vs erik`. */
function describeMoment({ game, side }: RecentGame, { ply }: Moment): string {
  const opponent = (side === 'w' ? game.black : game.white).name
  const { before, san } = game.moves[ply - 1]
  const what = ply === game.moves.length ? 'Final position' : numberLine(before, [san])
  return `${what} vs ${opponent}`
}

function Progress({ progress, onCancel }: { progress: number; onCancel: () => void }) {
  const percent = Math.round(progress * 100)
  return (
    <div className="space-y-2.5 rounded-lg bg-app p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold tabular-nums">
          {percent === 0 ? 'Loading games...' : `Analyzing games... ${percent}%`}
        </span>
        <button className="btn-secondary !py-1 text-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <div
        role="progressbar"
        aria-label="Analysis progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-[#4a4743]"
      >
        <div
          className="h-full rounded-full bg-cta transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
