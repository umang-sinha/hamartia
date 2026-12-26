import { ArrowLeft } from 'lucide-react'
import type { Finding, MistakeRate, Moment, Overview } from '../engine/patterns'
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

/** From here on, more games are unlikely to bring out a habit. */
const ENOUGH_GAMES = 60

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
              No clear habit in these games.
              {patterns.hasMore && patterns.count < ENOUGH_GAMES && ' With more games, smaller habits start to show.'}
            </p>
          )}
          <OverviewCard overview={patterns.overview} games={patterns.games} onOpen={onOpen} />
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
      <p className="mt-0.5 text-sm text-[#d3d4d8]">{finding.detail}</p>
      <Moments label="Examples" moments={finding.moments} games={games} onOpen={onOpen} />
    </section>
  )
}

interface OverviewCardProps {
  overview: Overview
  games: RecentGame[]
  onOpen: Props['onOpen']
}

function OverviewCard({ overview, games, onOpen }: OverviewCardProps) {
  const { accuracy, colors, stages, losses } = overview
  return (
    <section className="rounded-lg bg-app p-3" data-testid="overview">
      <h2 className="font-bold">In numbers</h2>
      <dl className="mt-1.5 space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Average accuracy</dt>
          <dd className="font-semibold tabular-nums">
            {accuracy === null ? '–' : `${accuracy.toFixed(1)}%`}
          </dd>
        </div>
        <Rates label="Mistakes per 100 moves" rates={colors} />
        <Rates label="By stage of the game" rates={stages} />
      </dl>
      {losses.length > 0 && (
        <>
          <h3 className="mt-3 text-sm text-muted">
            {losses.length === 1
              ? 'Where your last loss was decided'
              : `Where your last ${losses.length} losses were decided`}
          </h3>
          <Moments label="Lost games" moments={losses} games={games} onOpen={onOpen} />
        </>
      )}
    </section>
  )
}

function Rates({ label, rates }: { label: string; rates: MistakeRate[] }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3">
      <dt className="text-muted">{label}</dt>
      <dd className="flex gap-3">
        {rates.map(({ label, rate }) => (
          <span key={label}>
            {label}{' '}
            <span className="font-semibold tabular-nums">
              {rate === null ? '–' : rate.toFixed(1)}
            </span>
          </span>
        ))}
      </dd>
    </div>
  )
}

interface MomentsProps {
  label: string
  moments: Moment[]
  games: RecentGame[]
  onOpen: Props['onOpen']
}

/** Buttons that open a game at the move in question. */
function Moments({ label, moments, games, onOpen }: MomentsProps) {
  return (
    <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label={label}>
      {moments.map((moment) => (
        <li key={moment.game} className="max-w-full">
          <button
            className="block max-w-full truncate rounded-md bg-[#323338] px-2 py-1 text-xs transition-colors hover:bg-[#42444a]"
            onClick={() => onOpen(games[moment.game], moment.ply)}
          >
            {describeMoment(games[moment.game], moment)}
          </button>
        </li>
      ))}
    </ul>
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
          {percent === 0 ? 'Loading games…' : `Analyzing games… ${percent}%`}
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
        className="h-2 overflow-hidden rounded-full bg-[#42444a]"
      >
        <div
          className="h-full rounded-full bg-cta transition-[width] duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
