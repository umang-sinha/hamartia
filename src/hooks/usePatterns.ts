import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRecentGames } from '../api/chessCom'
import { ApiError } from '../api/http'
import { fetchRecentLichessGames } from '../api/lichess'
import { sideOf, type OnlineGame } from '../api/onlineGame'
import { analyzeGames, DEPTHS } from '../engine/analyzer'
import {
  findPatterns,
  summarizeGames,
  type Finding,
  type Overview,
  type PlayedGame,
} from '../engine/patterns'
import { isAbortError } from '../engine/stockfishWorker'
import { parseGame, PgnError } from '../lib/game'
import type { Site } from '../lib/route'
import { count as countUsage } from '../lib/usage'

export const BATCH = 20

export interface RecentGame extends PlayedGame {
  pgn: string
}

export interface Patterns {
  games: RecentGame[]
  overview: Overview
  findings: Finding[]
  /** How many of the latest games were asked for; a few may have had no moves. */
  count: number
  /** The player has older games that could be added. */
  hasMore: boolean
}

interface State {
  /** Share of the work done, 0-1, or null when nothing is running. */
  progress: number | null
  patterns: Patterns | null
}

const IDLE: State = { progress: null, patterns: null }

/**
 * Reviews a player's latest games and looks for habits in them. When that fails, `onError` also
 * learns whether an earlier report is still there to show.
 */
export function usePatterns(
  site: Site,
  username: string,
  onError: (message: string, hasReport: boolean) => void,
) {
  const [state, setState] = useState<State>(IDLE)
  const running = useRef<AbortController | null>(null)
  /** Games already reviewed, by address, so that adding more only costs the new ones. */
  const reviewed = useRef(new Map<string, RecentGame>())

  const cancel = useCallback(() => {
    running.current?.abort()
    setState((s) => ({ ...s, progress: null }))
  }, [])

  const reset = useCallback(() => {
    running.current?.abort()
    reviewed.current.clear()
    setState(IDLE)
  }, [])

  useEffect(() => () => running.current?.abort(), [])

  async function find(count: number) {
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller
    const { signal } = controller
    setState((s) => ({ ...s, progress: 0 }))
    countUsage('patterns-started')
    try {
      const fetchRecent = site === 'lichess' ? fetchRecentLichessGames : fetchRecentGames
      const recent = await fetchRecent(username, count, signal)
      const added = recent
        .filter(({ url }) => !reviewed.current.has(url))
        .flatMap((source) => read(source, username))
      const reviews = await analyzeGames(
        added.map(({ game }) => game),
        {
          depth: DEPTHS[0].depth,
          signal,
          onProgress: (progress) => setState((s) => ({ ...s, progress })),
        },
      )
      added.forEach(({ url, ...game }, i) =>
        reviewed.current.set(url, { ...game, reviewed: reviews[i] }),
      )
      const games = recent.flatMap(({ url }) => reviewed.current.get(url) ?? [])
      setState({
        progress: null,
        patterns: {
          games,
          overview: summarizeGames(games),
          findings: findPatterns(games),
          count: recent.length,
          hasMore: recent.length === count,
        },
      })
      countUsage('patterns-finished')
    } catch (error) {
      if (signal.aborted || isAbortError(error)) return
      setState((s) => ({ ...s, progress: null }))
      const message = error instanceof ApiError ? error.message : 'The games could not be analyzed.'
      onError(message, state.patterns !== null)
    }
  }

  return { ...state, find, cancel, reset }
}

/** Reads one game, or nothing when it ended before the first move. */
function read(source: OnlineGame, username: string) {
  const { url, pgn } = source
  try {
    return [{ url, pgn, side: sideOf(source, username), game: parseGame(pgn) } as const]
  } catch (error) {
    if (error instanceof PgnError) return []
    throw error
  }
}
