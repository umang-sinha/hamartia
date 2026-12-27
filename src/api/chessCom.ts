import type { EndReason } from '../lib/ending'
import { ApiError, load, normalizeName } from './http'
import type { OnlineGame } from './onlineGame'

const API = 'https://api.chess.com/pub/player'
const SITE = 'Chess.com'

interface ChessComPlayer {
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

/** Monthly archive URLs, newest first. */
export async function fetchArchives(username: string, signal?: AbortSignal): Promise<string[]> {
  const name = normalizeName(username, SITE)
  const { archives } = await load<{ archives?: string[] }>(
    `${API}/${name}/games/archives`,
    { site: SITE, notFound: `No Chess.com player named "${username.trim()}".`, signal },
    JSON.parse,
  )
  if (!archives?.length) {
    throw new ApiError(`${username.trim()} has not finished any games yet.`, 'no-games')
  }
  return [...archives].reverse()
}

/** Standard-chess games in one monthly archive, newest first. Variants are left out. */
export async function fetchGames(archiveUrl: string, signal?: AbortSignal): Promise<OnlineGame[]> {
  const { games } = await load<{ games?: ChessComGame[] }>(
    archiveUrl,
    { site: SITE, notFound: 'That month is not available on Chess.com.', signal },
    JSON.parse,
  )
  return (games ?? [])
    .filter((g) => g.rules === 'chess' && g.pgn)
    .map(toOnlineGame)
    .reverse()
}

/** A player's latest games, newest first. Months are read one at a time, as Chess.com asks. */
export async function fetchRecentGames(
  username: string,
  count: number,
  signal?: AbortSignal,
): Promise<OnlineGame[]> {
  const games: OnlineGame[] = []
  for (const url of await fetchArchives(username, signal)) {
    games.push(...(await fetchGames(url, signal)))
    if (games.length >= count) break
  }
  return games.slice(0, count)
}

/** `.../games/2024/01` becomes `January 2024`. */
export function archiveLabel(archiveUrl: string): string {
  const [year, month] = archiveUrl.split('/').slice(-2).map(Number)
  return new Date(year, month - 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })
}

function toOnlineGame(game: ChessComGame): OnlineGame {
  const { white, black } = game
  return {
    url: game.url,
    pgn: game.pgn,
    white: { name: white.username, rating: white.rating },
    black: { name: black.username, rating: black.rating },
    result: white.result === 'win' ? '1-0' : black.result === 'win' ? '0-1' : '1/2-1/2',
    endReason: endReason(game),
    timeControl: game.time_control,
    speed: game.time_class,
    endedAt: game.end_time * 1000,
  }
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
