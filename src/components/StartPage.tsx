import { useState, type ReactNode } from 'react'
import type { Route, Site } from '../lib/route'
import { count } from '../lib/usage'
import { About } from './About'
import { Brand } from './Brand'
import { Credits } from './Credits'
import { DepthPicker } from './DepthPicker'
import { InlineError } from './InlineError'
import { PlayerSearch, SITE_NAMES, type OpenGame } from './PlayerSearch'

const SITES: Site[] = ['chess.com', 'lichess']
const TABS = [...SITES, 'pgn'] as const

export type StartRoute = Exclude<Route, { view: 'review' }>

interface Props {
  hidden: boolean
  route: StartRoute
  depth: number
  onDepthChange: (depth: number) => void
  /** Opens a game; returns an error message if the PGN cannot be used. */
  onOpen: OpenGame
}

/** Where a review begins: find a player's games, or paste a PGN. */
export function StartPage({ hidden, route, depth, onDepthChange, onOpen }: Props) {
  const player = route.view === 'games' ? route : null
  const [tab, setTab] = useState<(typeof TABS)[number]>(player?.site ?? 'chess.com')
  // Switches tabs only for another player, not on the way back from a pasted game.
  const address = player && `${player.site}/${player.name}`
  const [shown, setShown] = useState(address)
  if (address !== shown) {
    setShown(address)
    if (player) setTab(player.site)
  }
  const depthPicker = <DepthPicker depth={depth} onChange={onDepthChange} />
  // Once there are games to show, the introduction makes way for them.
  const layout = player ? 'h-dvh min-h-144 gap-3' : 'gap-6 pt-[10dvh] sm:pt-[14dvh]'

  const panel = (id: string, content: ReactNode) => (
    <div
      key={id}
      role="tabpanel"
      id={`tabpanel-${id}`}
      aria-labelledby={`tab-${id}`}
      className={tab === id ? 'flex min-h-0 flex-1 flex-col gap-3' : 'hidden'}
    >
      {content}
    </div>
  )

  return (
    <div className={hidden ? 'hidden' : `mx-auto flex max-w-2xl flex-col p-2 sm:p-4 ${layout}`}>
      {player ? <Brand /> : <About />}
      <section
        aria-label="Choose a game"
        className="flex min-h-0 flex-1 flex-col gap-4 rounded-xl bg-panel p-4 sm:p-5"
      >
        <div role="tablist" aria-label="Import a game" className="flex border-b border-line">
          {TABS.map((id) => (
            <button
              key={id}
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`tabpanel-${id}`}
              onClick={() => setTab(id)}
              className={`-mb-px flex-1 border-b-2 pb-2.5 text-sm font-semibold transition-colors ${tab === id ? 'border-cta text-ink' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {id === 'pgn' ? 'Paste PGN' : SITE_NAMES[id]}
            </button>
          ))}
        </div>
        {SITES.map((site) =>
          panel(
            site,
            <PlayerSearch
              site={site}
              route={player?.site === site ? player : null}
              depthPicker={depthPicker}
              onOpen={onOpen}
              onPastePgn={() => {
                setTab('pgn')
                document.getElementById('tab-pgn')?.focus()
              }}
            />,
          ),
        )}
        {panel('pgn', <PgnImport depthPicker={depthPicker} onOpen={onOpen} />)}
      </section>
      {!player && <Credits />}
    </div>
  )
}

function PgnImport({ depthPicker, onOpen }: { depthPicker: ReactNode; onOpen: OpenGame }) {
  const [pgn, setPgn] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        const problem = onOpen(pgn, 'white')
        count(problem === null ? 'open-game/pgn' : 'pgn-failed')
        setError(problem)
      }}
    >
      <textarea
        className="field min-h-36 flex-1 resize-none font-mono sm:text-sm"
        value={pgn}
        onChange={(e) => setPgn(e.target.value)}
        placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6"
        aria-label="PGN"
        spellCheck={false}
      />
      <InlineError message={error} />
      {depthPicker}
      <button className="btn-primary" disabled={!pgn.trim()}>
        Review Game
      </button>
    </form>
  )
}
