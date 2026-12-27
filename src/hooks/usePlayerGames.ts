import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchArchives, fetchGames } from '../api/chessCom'
import { ApiError } from '../api/http'
import { fetchLichessGames } from '../api/lichess'
import type { OnlineGame } from '../api/onlineGame'
import type { Site } from '../lib/route'
import { count } from '../lib/usage'

interface PlayerGames {
  /** Whose games these are, in lower case; null before the first successful search. */
  name: string | null
  /** Chess.com sorts games into months: archive addresses, newest first. */
  months: string[]
  month: string
  games: OnlineGame[] | null
  /** Lichess has one long list instead: where its next page starts, if there is one. */
  older: number | null
}

const EMPTY: PlayerGames = { name: null, months: [], month: '', games: null, older: null }

/** Finds a player's games on one site. */
export function usePlayerGames(site: Site) {
  const [state, setState] = useState<PlayerGames>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const request = useRef<AbortController | null>(null)
  /** The player last searched for, known before the answer arrives. */
  const asked = useRef<string | null>(null)

  /** Runs one request at a time; a newer one replaces an older one. */
  const run = useCallback(async (task: (signal: AbortSignal) => Promise<void>) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError(null)
    try {
      await task(controller.signal)
    } catch (e) {
      if (controller.signal.aborted) return
      const known = e instanceof ApiError ? e : null
      count(`search-failed/${site}/${known?.reason ?? 'other'}`)
      setError(known?.message ?? 'Something went wrong loading games.')
    }
    if (!controller.signal.aborted) setLoading(false)
  }, [site])

  useEffect(
    () => () => {
      request.current?.abort()
      asked.current = null
    },
    [],
  )

  /** `onFound` runs once the player is known to exist. */
  function search(username: string, onFound?: (name: string) => void) {
    const name = username.trim().toLowerCase()
    asked.current = name
    setState(EMPTY)
    void run(async (signal) => {
      if (site === 'lichess') {
        const page = await fetchLichessGames(username, { signal })
        if (signal.aborted) return
        setState({ ...EMPTY, name, ...page })
        count(`search/${site}`)
        onFound?.(name)
      } else {
        const months = await fetchArchives(username, signal)
        if (signal.aborted) return
        setState({ ...EMPTY, name, months, month: months[0] })
        count(`search/${site}`)
        onFound?.(name)
        await loadMonth(months[0], signal)
      }
    })
  }

  async function loadMonth(month: string, signal: AbortSignal) {
    setState((s) => ({ ...s, month, games: null }))
    const games = await fetchGames(month, signal)
    if (!signal.aborted) setState((s) => ({ ...s, games }))
  }

  function loadOlder() {
    const { name, older } = state
    if (name === null || older === null) return
    void run(async (signal) => {
      const page = await fetchLichessGames(name, { before: older, signal })
      if (signal.aborted) return
      setState((s) => ({ ...s, games: [...(s.games ?? []), ...page.games], older: page.older }))
    })
  }

  return {
    ...state,
    loading,
    error,
    setError,
    asked,
    search,
    selectMonth: (month: string) => void run((signal) => loadMonth(month, signal)),
    loadOlder,
  }
}
