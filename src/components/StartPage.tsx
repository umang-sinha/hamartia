import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { archiveLabel, fetchArchives, fetchGames } from '../api/chessCom'
import { ApiError } from '../api/http'
import { sideOf, type OnlineGame } from '../api/onlineGame'
import { About } from './About'
import { Brand } from './Brand'
import { Credits } from './Credits'
import { DepthPicker } from './DepthPicker'
import { GameList } from './GameList'

interface Props {
  hidden: boolean
  depth: number
  onDepthChange: (depth: number) => void
  /** Opens a game; returns an error message if the PGN cannot be used. */
  onLoad: (pgn: string, side: 'white' | 'black') => string | null
}

/** Where a review begins: find a player's games, or paste a PGN. */
export function StartPage({ hidden, depth, onDepthChange, onLoad }: Props) {
  const [tab, setTab] = useState<'username' | 'pgn'>('username')
  /** Set by the first successful search; the introduction then makes way for the games. */
  const [searched, setSearched] = useState(false)
  const depthPicker = <DepthPicker depth={depth} onChange={onDepthChange} />
  const layout = searched ? 'h-dvh min-h-144 gap-3' : 'gap-6 pt-[10dvh] sm:pt-[14dvh]'

  return (
    <div className={hidden ? 'hidden' : `mx-auto flex max-w-2xl flex-col p-2 sm:p-4 ${layout}`}>
      {searched ? <Brand /> : <About />}
      <section
        aria-label="Choose a game"
        className="flex min-h-0 flex-1 flex-col gap-4 rounded-xl bg-panel p-4 sm:p-5"
      >
        <div role="tablist" aria-label="Import a game" className="flex border-b border-line">
          {(['username', 'pgn'] as const).map((id) => (
            <button
              key={id}
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`tabpanel-${id}`}
              onClick={() => setTab(id)}
              className={`-mb-px flex-1 border-b-2 pb-2.5 text-sm font-semibold transition-colors ${tab === id ? 'border-cta text-ink' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {id === 'username' ? 'Chess.com games' : 'Paste PGN'}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="tabpanel-username"
          aria-labelledby="tab-username"
          className={tab === 'username' ? 'flex min-h-0 flex-1 flex-col gap-3' : 'hidden'}
        >
          <UsernameImport
            searched={searched}
            depthPicker={depthPicker}
            onSearched={() => setSearched(true)}
            onLoad={onLoad}
          />
        </div>
        <div
          role="tabpanel"
          id="tabpanel-pgn"
          aria-labelledby="tab-pgn"
          className={tab === 'pgn' ? 'flex min-h-0 flex-1 flex-col gap-3' : 'hidden'}
        >
          <PgnImport depthPicker={depthPicker} onLoad={onLoad} />
        </div>
      </section>
      {!searched && <Credits />}
    </div>
  )
}

function InlineError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg bg-[#fa412d]/15 px-3 py-2 text-sm text-[#ff9d92]">
      {message}
    </p>
  ) : null
}

interface ImportProps {
  depthPicker: ReactNode
  onLoad: Props['onLoad']
}

interface UsernameImportProps extends ImportProps {
  searched: boolean
  onSearched: () => void
}

function UsernameImport({ searched, depthPicker, onSearched, onLoad }: UsernameImportProps) {
  const [input, setInput] = useState('')
  const [username, setUsername] = useState('')
  const [archives, setArchives] = useState<string[]>([])
  const [month, setMonth] = useState('')
  const [games, setGames] = useState<OnlineGame[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  /** Runs one request at a time; a newer one replaces an older one. */
  async function run(task: (signal: AbortSignal) => Promise<void>) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError(null)
    setGames(null)
    try {
      await task(controller.signal)
    } catch (e) {
      if (controller.signal.aborted) return
      setError(e instanceof ApiError ? e.message : 'Something went wrong loading games.')
    }
    if (!controller.signal.aborted) setLoading(false)
  }

  async function loadMonth(url: string, signal: AbortSignal) {
    setMonth(url)
    const found = await fetchGames(url, signal)
    if (!signal.aborted) setGames(found)
  }

  function search(event: FormEvent) {
    event.preventDefault()
    setArchives([])
    void run(async (signal) => {
      const found = await fetchArchives(input, signal)
      if (signal.aborted) return
      setUsername(input.trim().toLowerCase())
      setArchives(found)
      onSearched()
      await loadMonth(found[0], signal)
    })
  }

  function select(game: OnlineGame) {
    setError(onLoad(game.pgn, sideOf(game, username) === 'b' ? 'black' : 'white'))
  }

  return (
    <>
      <form onSubmit={search} className="flex gap-2">
        <input
          autoFocus
          className="field"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Chess.com username"
          aria-label="Chess.com username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button className="btn-primary" disabled={!input.trim() || loading}>
          {loading ? 'Loading…' : 'Search'}
        </button>
      </form>
      <InlineError message={error} />
      <div className={`grid gap-3 ${searched ? 'sm:grid-cols-[2fr_3fr]' : ''}`}>
        {searched && (
          <label>
            <span className="mb-1.5 block text-sm text-muted">Month</span>
            <select
              className="field h-10 py-0"
              value={month}
              disabled={archives.length === 0}
              onChange={(e) => {
                const url = e.target.value
                void run((signal) => loadMonth(url, signal))
              }}
            >
              {archives.map((url) => (
                <option key={url} value={url}>
                  {archiveLabel(url)}
                </option>
              ))}
            </select>
          </label>
        )}
        {depthPicker}
      </div>
      {games?.length === 0 && (
        <p className="py-6 text-center text-sm text-muted">
          No standard games in {archiveLabel(month)}. Pick another month.
        </p>
      )}
      {games && games.length > 0 && (
        <GameList games={games} username={username} onSelect={select} />
      )}
    </>
  )
}

function PgnImport({ depthPicker, onLoad }: ImportProps) {
  const [pgn, setPgn] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        setError(onLoad(pgn, 'white'))
      }}
    >
      <textarea
        className="field min-h-48 flex-1 resize-none font-mono text-sm"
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
