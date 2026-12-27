import { ChevronDown, Search } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react'
import { archiveLabel } from '../api/chessCom'
import { sideOf, type OnlineGame } from '../api/onlineGame'
import { BATCH, usePatterns } from '../hooks/usePatterns'
import { usePlayerGames } from '../hooks/usePlayerGames'
import { goBack, navigate } from '../hooks/useRoute'
import { rememberPlayer } from '../lib/lastPlayer'
import type { Route, Site } from '../lib/route'
import { count } from '../lib/usage'
import { GameList } from './GameList'
import { InlineError } from './InlineError'
import { PatternsReport } from './PatternsReport'

export type OpenGame = (pgn: string, side: 'white' | 'black', ply?: number) => string | null

export const SITE_NAMES: Record<Site, string> = { 'chess.com': 'Chess.com', lichess: 'Lichess' }

interface Props {
  site: Site
  /** The player the address asks for, unless that is someone on the other site. */
  route: Extract<Route, { view: 'games' }> | null
  depthPicker: ReactNode
  onOpen: OpenGame
  onPastePgn: () => void
}

/** Finds a player's games on one site, to review one of them or to compare the latest. */
export function PlayerSearch({ site, route, depthPicker, onOpen, onPastePgn }: Props) {
  const label = SITE_NAMES[site]
  const [input, setInput] = useState('')
  const list = usePlayerGames(site)
  const { games, months, setError } = list
  const wanted = route?.name ?? null
  const page = (name: string, patterns = false): Route => ({ view: 'games', site, name, patterns })
  const leaveReport = () => goBack(wanted ? page(wanted) : { view: 'start' })
  const report = usePatterns(site, wanted ?? '', (message, hasReport) => {
    setError(message)
    if (!hasReport) leaveReport()
  })

  const found = wanted !== null && list.name === wanted
  const showReport = found && route !== null && route.patterns

  function search(name: string, onFound?: (name: string) => void) {
    report.reset()
    list.search(name, onFound)
  }

  // The address can name a player before anyone has searched: after a reload, or from a link.
  const followAddress = useEffectEvent((name: string) => {
    if (list.asked.current === name) return
    setInput(name)
    search(name)
  })
  useEffect(() => {
    if (wanted) followAddress(wanted)
  }, [wanted])

  const followReport = useEffectEvent(() => {
    if (!showReport) report.cancel()
    else if (!report.patterns) void report.find(BATCH)
  })
  useEffect(() => followReport(), [showReport])

  function submit(event: FormEvent) {
    event.preventDefault()
    search(input, (name) => {
      rememberPlayer(site, name)
      if (name !== wanted || route?.patterns) navigate(page(name))
    })
  }

  function openGame(game: OnlineGame) {
    count(`open-game/${site}`)
    setError(onOpen(game.pgn, sideOf(game, wanted ?? '') === 'b' ? 'black' : 'white'))
  }

  return (
    <>
      <form onSubmit={submit} className="flex gap-2">
        <input
          autoFocus
          className="field"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`${label} username`}
          aria-label={`${label} username`}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button className="btn-primary" disabled={!input.trim() || list.loading}>
          {list.loading ? 'Loading…' : 'Search'}
        </button>
      </form>
      <InlineError message={list.error} />
      {showReport && (report.progress !== null || report.patterns) ? (
        <PatternsReport
          progress={report.progress}
          patterns={report.patterns}
          onAddMore={() => {
            setError(null)
            void report.find((report.patterns?.count ?? 0) + BATCH)
          }}
          onCancel={() => {
            report.cancel()
            if (!report.patterns) leaveReport()
          }}
          onBack={leaveReport}
          onOpen={({ pgn, side }, ply) => {
            count('open-game/patterns')
            setError(onOpen(pgn, side === 'b' ? 'black' : 'white', ply))
          }}
        />
      ) : (
        <>
          <div className={`grid gap-3 ${months.length && found ? 'sm:grid-cols-[2fr_3fr]' : ''}`}>
            {found && months.length > 0 && (
              <label>
                <span className="mb-1.5 block text-sm text-muted">Month</span>
                <span className="relative block">
                  <select
                    className="field h-10 appearance-none py-0 pr-9 sm:text-sm"
                    value={list.month}
                    onChange={(e) => list.selectMonth(e.target.value)}
                  >
                    {months.map((url) => (
                      <option key={url} value={url}>
                        {archiveLabel(url)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted"
                    aria-hidden
                  />
                </span>
              </label>
            )}
            {depthPicker}
          </div>
          {found && games && (
            <button
              className="btn-secondary flex items-center justify-center gap-2 text-sm"
              onClick={() => {
                setError(null)
                navigate(page(wanted, true))
              }}
            >
              <Search className="size-4" aria-hidden />
              {report.patterns
                ? `Show patterns in the last ${report.patterns.count} games`
                : `Find patterns in the last ${BATCH} games`}
            </button>
          )}
          {/* Chess.com updates its public list of games only now and then. */}
          {found && games && site === 'chess.com' && list.month === months[0] && (
            <p className="text-center text-xs text-balance text-muted">
              Just played? Chess.com shares new games with a delay.{' '}
              <button
                className="underline underline-offset-2 transition-colors hover:text-ink"
                onClick={onPastePgn}
              >
                Paste its PGN
              </button>{' '}
              to review it now.
            </p>
          )}
          {found && games?.length === 0 && (
            <p className="py-6 text-center text-sm text-balance text-muted">
              No standard games in {archiveLabel(list.month)}. Pick another month.
            </p>
          )}
          {found && games && games.length > 0 && (
            <GameList
              games={games}
              username={wanted}
              loading={list.loading}
              onSelect={openGame}
              onLoadOlder={list.older === null ? undefined : list.loadOlder}
            />
          )}
        </>
      )}
    </>
  )
}
