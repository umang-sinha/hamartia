import { Chess } from 'chess.js'
import { readEnding, type EndReason } from './ending'
import { describeTimeControl, startingClock } from './timeControl'

export interface GameMove {
  san: string
  uci: string
  from: string
  to: string
  color: 'w' | 'b'
  moveNumber: number
  /** FEN before the move. */
  before: string
  /** FEN after the move. */
  after: string
  /** Seconds the player had left after the move; null when the PGN does not say. */
  clockLeft: number | null
}

export interface Player {
  name: string
  rating: string | null
}

export interface Game {
  white: Player
  black: Player
  /** `1-0`, `0-1`, `1/2-1/2`, or `*` when unknown. */
  result: string
  /** Null when neither the PGN nor the final position gives a reason. */
  endReason: EndReason | null
  /** `10 min Rapid`; null when the PGN has no usable time control. */
  timeControl: string | null
  /** Seconds each player started with; null for daily games and unknown clocks. */
  startClock: number | null
  moves: GameMove[]
  /** Positions by ply; index 0 is the starting position. */
  fens: string[]
  /** Drawn by repetition or the 50-move rule, which the last FEN alone cannot show. */
  endsInDraw: boolean
}

export class PgnError extends Error {}

const known = (value: string | undefined) => (value && !/^[?\-0]*$/.test(value) ? value : null)

export function parseGame(pgn: string): Game {
  const text = pgn.replace(/^\uFEFF/, '').trim()
  if (!text) throw new PgnError('Paste a PGN first.')

  const chess = new Chess()
  try {
    chess.loadPgn(text)
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const badMove = /^Invalid move in PGN: (.+)$/.exec(message)
    throw new PgnError(
      badMove
        ? `Invalid PGN: "${badMove[1]}" is not a legal move there.`
        : 'Invalid PGN: the text could not be read as a chess game.',
    )
  }

  const history = chess.history({ verbose: true })
  if (history.length === 0) throw new PgnError('This PGN has no moves to review.')

  const headers = chess.getHeaders()
  const comments = new Map(chess.getComments().map(({ fen, comment }) => [fen, comment]))
  return {
    white: { name: known(headers.White) ?? 'White', rating: known(headers.WhiteElo) },
    black: { name: known(headers.Black) ?? 'Black', rating: known(headers.BlackElo) },
    ...readEnding(chess),
    timeControl: describeTimeControl(headers.TimeControl, headers.Site),
    startClock: startingClock(headers.TimeControl),
    moves: history.map((m) => ({
      san: m.san,
      uci: m.lan,
      from: m.from,
      to: m.to,
      color: m.color,
      moveNumber: Number(m.before.split(' ')[5]),
      before: m.before,
      after: m.after,
      clockLeft: readClock(comments.get(m.after)),
    })),
    fens: [history[0].before, ...history.map((m) => m.after)],
    endsInDraw: chess.isThreefoldRepetition() || chess.isDrawByFiftyMoves(),
  }
}

/** Seconds in a `[%clk 0:02:59.9]` comment. */
function readClock(comment = ''): number | null {
  const clock = /\[%clk (\d+):(\d+):([\d.]+)\]/.exec(comment)
  return clock && Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3])
}

/** How many moves of an engine line are shown. */
export const MAX_LINE = 8

/** Converts engine moves (UCI) to SAN, stopping at the first one that does not apply. */
export function pvToSan(fen: string, pv: string[], limit = MAX_LINE): string[] {
  const chess = new Chess(fen)
  const line: string[] = []
  for (const uci of pv.slice(0, limit)) {
    try {
      line.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san)
    } catch {
      break
    }
  }
  return line
}

/** Numbers a SAN line starting from `fen`: `3... Nf6 4. d3`. */
export function numberLine(fen: string, line: string[]): string {
  const [, turn, , , , fullmove] = fen.split(' ')
  let number = Number(fullmove)
  let white = turn === 'w'
  return line
    .map((san, i) => {
      const prefix = white ? `${number}. ` : i === 0 ? `${number}... ` : ''
      if (!white) number++
      white = !white
      return prefix + san
    })
    .join(' ')
}
