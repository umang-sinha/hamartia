import type { EndReason } from '../lib/ending'

export interface OnlinePlayer {
  name: string
  rating: number | null
}

/** A finished game as the sites' game lists describe it. */
export interface OnlineGame {
  url: string
  pgn: string
  white: OnlinePlayer
  black: OnlinePlayer
  result: '1-0' | '0-1' | '1/2-1/2'
  endReason: EndReason | null
  /** As in a PGN header, `180+2`; null for games without a clock. */
  timeControl: string | null
  /** `blitz`, `rapid`... */
  speed: string
  /** Milliseconds since 1970. */
  endedAt: number
}

/** The color a player had; `name` in lower case. */
export const sideOf = (game: OnlineGame, name: string) =>
  game.black.name.toLowerCase() === name ? 'b' : 'w'
