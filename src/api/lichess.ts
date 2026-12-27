import type { EndReason } from '../lib/ending'
import { ApiError, load, normalizeName } from './http'
import type { OnlineGame, OnlinePlayer } from './onlineGame'

const SITE = 'Lichess'
/** Lichess sends about 25 games a second, so a page takes two seconds. */
const PAGE = 50
/** Every speed of standard chess, which leaves out the variants. */
const STANDARD = 'ultraBullet,bullet,blitz,rapid,classical,correspondence'

interface LichessPlayer {
  /** Missing for computers and for people without an account. */
  user?: { name: string }
  rating?: number
  aiLevel?: number
}

interface LichessGame {
  id: string
  variant: string
  speed: string
  /** Milliseconds since 1970. */
  createdAt: number
  lastMoveAt: number
  status: string
  players: { white: LichessPlayer; black: LichessPlayer }
  winner?: 'white' | 'black'
  moves?: string
  pgn?: string
  clock?: { initial: number; increment: number }
  daysPerTurn?: number
}

export interface LichessPage {
  games: OnlineGame[]
  /** Pass as `before` to get the next page; null when there are no older games. */
  older: number | null
}

/** A page of a player's games, newest first. */
export async function fetchLichessGames(
  username: string,
  { max = PAGE, before, signal }: { max?: number; before?: number; signal?: AbortSignal } = {},
): Promise<LichessPage> {
  const name = normalizeName(username, SITE)
  const query = new URLSearchParams({
    max: `${max}`,
    perfType: STANDARD,
    pgnInJson: 'true',
    clocks: 'true',
  })
  if (before !== undefined) query.set('until', `${before}`)

  const found = await load(
    `https://lichess.org/api/games/user/${name}?${query}`,
    {
      site: SITE,
      notFound: `No Lichess player named "${username.trim()}".`,
      signal,
      accept: 'application/x-ndjson',
    },
    (body) =>
      body
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line) as LichessGame),
  )
  if (found.length === 0 && before === undefined) {
    throw new ApiError(
      `${username.trim()} has not finished any standard games on Lichess yet.`,
      'no-games',
    )
  }
  return {
    games: found.flatMap(toOnlineGame),
    older: found.length === max ? found[found.length - 1].createdAt - 1 : null,
  }
}

/** A player's latest games, newest first. */
export async function fetchRecentLichessGames(
  username: string,
  count: number,
  signal?: AbortSignal,
): Promise<OnlineGame[]> {
  return (await fetchLichessGames(username, { max: count, signal })).games
}

function toOnlineGame(game: LichessGame): OnlineGame[] {
  const { variant, pgn, moves, winner, clock, daysPerTurn } = game
  if (!pgn || !moves || (variant !== 'standard' && variant !== 'fromPosition')) return []
  return [
    {
      url: `https://lichess.org/${game.id}`,
      pgn,
      white: toPlayer(game.players.white),
      black: toPlayer(game.players.black),
      result: winner === 'white' ? '1-0' : winner === 'black' ? '0-1' : '1/2-1/2',
      endReason: endReason(game),
      timeControl: clock
        ? `${clock.initial}+${clock.increment}`
        : daysPerTurn
          ? `1/${daysPerTurn * 86400}`
          : null,
      speed: game.speed,
      endedAt: game.lastMoveAt,
    },
  ]
}

function toPlayer({ user, rating, aiLevel }: LichessPlayer): OnlinePlayer {
  const computer = aiLevel ? `Stockfish level ${aiLevel}` : 'Anonymous'
  return { name: user?.name ?? computer, rating: rating ?? null }
}

const END_REASON_BY_STATUS = new Map<string, EndReason>([
  ['mate', 'checkmate'],
  ['resign', 'resignation'],
  ['stalemate', 'stalemate'],
  // On Lichess this is a player who left; running out of time is `outoftime`.
  ['timeout', 'abandonment'],
  ['noStart', 'abandonment'],
  ['cheat', 'rules infraction'],
  ['insufficientMaterialClaim', 'insufficient material'],
])

/** Why a game ended. `draw` does not say which kind, so it gives null. */
function endReason({ status, winner }: LichessGame): EndReason | null {
  if (status === 'outoftime') return winner ? 'timeout' : 'timeout vs insufficient material'
  return END_REASON_BY_STATUS.get(status) ?? null
}
