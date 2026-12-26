import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react'
import { archiveLabel } from '../api/chessCom'
import { sideOf, type OnlineGame } from '../api/onlineGame'
import { usePlayerGames } from '../hooks/usePlayerGames'
import { navigate } from '../hooks/useRoute'
import type { Route, Site } from '../lib/route'
import { GameList } from './GameList'
import { InlineError } from './InlineError'

export type OpenGame = (pgn: string, side: 'white' | 'black', ply?: number) => string | null

export const SITE_NAMES: Record<Site, string> = { 'chess.com': 'Chess.com', lichess: 'Lichess' }

interface Props {
  site: Site
  /** The player the address asks for, unless that is someone on the other site. */
  route: Extract<Route, { view: 'games' }> | null
  depthPicker: ReactNode
  onOpen: OpenGame
}

/** Finds a player's games on one site. */
export function PlayerSearch({ site, route, depthPicker, onOpen }: Props) {
  const label = SITE_NAMES[site]
  const [input, setInput] = useState('')
  const list = usePlayerGames(site)
  const { games, months, setError } = list
  const wanted = route?.name ?? null
  const found = wanted !== null && list.name === wanted

  // The address can name a player before anyone has searched: after a reload, or from a link.
  const followAddress = useEffectEvent((name: string) => {
    if (list.asked.current === name) return
    setInput(name)
    list.search(name)
  })
  useEffect(() => {
    if (wanted) followAddress(wanted)
  }, [wanted])

  function submit(event: FormEvent) {
    event.preventDefault()
    list.search(input, (name) => {
      if (name !== wanted) navigate({ view: 'games', site, name, patterns: false })
    })
  }

  const openGame = (game: OnlineGame) =>
    setError(onOpen(game.pgn, sideOf(game, wanted ?? '') === 'b' ? 'black' : 'white'))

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
      <div className={`grid gap-3 ${months.length && found ? 'sm:grid-cols-[2fr_3fr]' : ''}`}>
        {found && months.length > 0 && (
          <label>
            <span className="mb-1.5 block text-sm text-muted">Month</span>
            <select
              className="field h-10 py-0"
              value={list.month}
              onChange={(e) => list.selectMonth(e.target.value)}
            >
              {months.map((url) => (
                <option key={url} value={url}>
                  {archiveLabel(url)}
                </option>
              ))}
            </select>
          </label>
        )}
        {depthPicker}
      </div>
      {found && games?.length === 0 && (
        <p className="py-6 text-center text-sm text-muted">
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
  )
}
