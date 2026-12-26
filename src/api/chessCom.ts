import type { EndReason } from '../lib/ending'

const API = 'https://api.chess.com/pub/player'

export interface ChessComPlayer {
  username: string
  rating: number
  /** `win`, or how the player lost or drew: `resigned`, `timeout`, `agreed`... */
  result: string
}

export interface ChessComGame {
  url: string
  pgn: string
  time_control: string
  time_class: string
  /** Unix seconds. */
  end_time: number
  rules: string
  white: ChessComPlayer
  black: ChessComPlayer
}

export class ChessComError extends Error {}

async function getJson<T>(url: string, notFound: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, { signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ChessComError(
      'Could not reach Chess.com. Check your connection, or wait a minute in case it is limiting requests.',
    )
  }
  if (response.status === 404 || response.status === 410) throw new ChessComError(notFound)
  if (response.status === 429) {
    throw new ChessComError('Chess.com is limiting requests. Wait a moment and try again.')
  }
  if (!response.ok) throw new ChessComError(`Chess.com returned an error (${response.status}).`)
  try {
    return (await response.json()) as T
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ChessComError('Chess.com sent a response that could not be read.')
  }
}

/** Monthly archive URLs, newest first. */
export async function fetchArchives(username: string, signal?: AbortSignal): Promise<string[]> {
  const name = username.trim().toLowerCase()
  if (!/^[\w-]+$/.test(name)) throw new ChessComError('Enter a valid Chess.com username.')
  const { archives } = await getJson<{ archives: string[] }>(
    `${API}/${name}/games/archives`,
    `No Chess.com player named "${username.trim()}".`,
    signal,
  )
  if (!archives?.length) throw new ChessComError(`${username.trim()} has not finished any games yet.`)
  return [...archives].reverse()
}

/** Standard-chess games in one monthly archive, newest first. Variants are left out. */
export async function fetchGames(archiveUrl: string, signal?: AbortSignal): Promise<ChessComGame[]> {
  const { games } = await getJson<{ games: ChessComGame[] }>(
    archiveUrl,
    'That month is not available on Chess.com.',
    signal,
  )
  return (games ?? []).filter((g) => g.rules === 'chess' && g.pgn).reverse()
}

/** `.../games/2024/01` becomes `January 2024`. */
export function archiveLabel(archiveUrl: string): string {
  const [year, month] = archiveUrl.split('/').slice(-2).map(Number)
  return new Date(year, month - 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })
}

const END_REASON_BY_CODE = new Map<string, EndReason>([
  ['checkmated', 'checkmate'],
  ['resigned', 'resignation'],
  ['timeout', 'timeout'],
  ['abandoned', 'abandonment'],
  ['agreed', 'agreement'],
  ['repetition', 'repetition'],
  ['stalemate', 'stalemate'],
  ['insufficient', 'insufficient material'],
  ['50move', '50-move rule'],
  ['timevsinsufficient', 'timeout vs insufficient material'],
])

/** Why a game ended, or null for a result code this app does not know. */
export function endReason({ white, black }: ChessComGame): EndReason | null {
  // The winner's code is only `win`, so the loser's holds the reason. A draw has it on both.
  const { result } = white.result === 'win' ? black : white
  return END_REASON_BY_CODE.get(result) ?? null
}
