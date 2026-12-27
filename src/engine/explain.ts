import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js'
import { MAX_LINE } from '../lib/game'
import { isError, type ReviewedMove } from './classifier'
import { NAME, VALUE } from './pieces'
import { sacrificed } from './sacrifice'
import type { Score } from './score'

const PIECES: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']
/** Less than this, in pawns, is not worth naming: other things may matter more. */
const WORTH_NAMING = 2
/** Beyond this many moves, a checkmate is no use to a person. */
const MATE_IN_SIGHT = 5
/** What only happens later in a line, counted from the first move, is too uncertain. */
const LAST_PLY = 5
/** How much of the material, at least, must show in the engine's evaluation. */
const CONFIRMED = 0.6

/**
 * Says in one sentence what made a move special or a mistake, based on the engine's own lines.
 * Returns null for ordinary good moves, and whenever the reason is not plain to see: no reason beats a wrong one.
 */
export function explainMove(review: ReviewedMove): string | null {
  const { move, classification, before, after } = review
  if (classification === 'great') return 'The only good move: any other would have been a mistake.'
  if (classification === 'brilliant') {
    const piece = sacrificed(move)
    return piece && `Gives up a ${NAME[piece]}, and it works.`
  }
  if (!isError(classification)) return null
  const mover = move.color

  const reply = play(move.after, review.reply)
  if (after.kind === 'mate' && after.winner !== mover && inSight(after.moves) && reply.length) {
    return checkmate('Allows', after.moves, reply[0].san)
  }
  if (new Chess(move.after).isStalemate()) return 'Stalemate: a won game ends in a draw.'
  const best = play(move.before, review.bestPv)
  if (best.length === 0) return null
  if (before.kind === 'mate' && before.winner === mover && inSight(before.moves)) {
    return checkmate('Misses', before.moves, best[0].san)
  }

  const played = follow([...play(move.before, [move.uci]), ...reply], mover)
  const instead = follow(best, mover)
  const playedEnd = played.at(-1)
  const insteadEnd = instead.at(-1)
  if (!playedEnd || !insteadEnd || insteadEnd.gain - playedEnd.gain < WORTH_NAMING) return null

  const drop = Math.abs(toPawns(before) - toPawns(after))
  const fits = ({ gain, lost, won }: Stop) =>
    drop >= Math.abs(gain) * CONFIRMED &&
    // When everything falls apart, a few pawns are not the reason.
    (drop <= 3 || [...lost, ...won].some(({ type }) => type !== 'p'))

  const loss = lasting(played, (gain) => gain <= -WORTH_NAMING)
  if (loss) return fits(loss) ? describeLoss(loss, move.after, reply, mover) : null
  // Both took the same piece, so the difference is something else.
  if (best[0].captured && best[0].to === move.to) return null
  const win = lasting(instead, (gain) => gain >= WORTH_NAMING)
  return win && fits(win) ? describeMissed(win, best[0], mover) : null
}

const inSight = (moves: number) => Math.abs(moves) <= MATE_IN_SIGHT

const toPawns = (score: Score) =>
  score.kind === 'cp' ? score.cp / 100 : score.winner === 'w' ? 100 : -100

function checkmate(verb: string, moves: number, san: string): string {
  const count = Math.abs(moves)
  return count === 1
    ? `${verb} checkmate: ${san}.`
    : `${verb} checkmate in ${count}, starting with ${san}.`
}

function describeLoss(loss: Stop, fen: string, reply: Move[], mover: Color): string | null {
  const [first, , third] = reply
  if (!first) return null
  const { lost, won, mixed } = loss
  if (won.some(({ count }) => count < 0)) return `Lets a pawn promote, starting with ${first.san}.`
  if (lost.some(({ count }) => count < 0)) return null

  const position = new Chess(fen)
  const single = won.length === 0 && lost.length === 1 && lost[0].count === 1 ? lost[0].type : null
  if (
    loss.ply === 1 &&
    first.captured === single &&
    !first.isEnPassant() &&
    position.attackers(first.to, mover).length === 0
  ) {
    const name = NAME[single]
    return loss.line[0].to === first.to
      ? `Puts the ${name} where ${first.san} takes it.`
      : `Leaves the ${name} on ${first.to} undefended: ${first.san}.`
  }

  // A fork: one piece attacks two others, and takes one of them next.
  if (third?.captured && third.from === first.to) {
    const attacked = targets(first, mover)
    if (attacked.length > 1 && attacked.some(({ square }) => square === third.to)) {
      const names = attacked.slice(0, 2).map(({ type }) => NAME[type])
      const both = names[0] === names[1] ? `two ${names[0]}s` : `the ${names[0]} and the ${names[1]}`
      return `Allows ${first.san}, which attacks ${both} at once.`
    }
  }
  return `Loses ${list(lost, mixed)}${won.length ? ` for ${list(won, mixed)}` : ''}, starting with ${first.san}.`
}

function describeMissed({ lost, won, mixed }: Stop, first: Move, mover: Color): string | null {
  if (first.color !== mover) return null
  if (first.promotion) return `Misses promoting a pawn: ${first.san}.`
  if (lost.some(({ count }) => count < 0)) return `Misses ${first.san}, which gets a pawn promoted.`
  if (won.some(({ count }) => count < 0)) return null
  return `Misses ${first.san}, which wins ${list(won, mixed)}${lost.length ? ` for ${list(lost, mixed)}` : ''}.`
}

/** What the piece that just moved attacks: the king, and pieces it would gain by taking. */
function targets(move: Move, defender: Color) {
  const position = new Chess(move.after)
  return position
    .board()
    .flat()
    .filter((piece) => piece !== null)
    .filter(
      ({ square, type, color }) =>
        color === defender &&
        position.attackers(square, move.color).includes(move.to) &&
        (type === 'k' ||
          VALUE[type] > VALUE[move.piece] ||
          (type !== 'p' && position.attackers(square, defender).length === 0)),
    )
    .sort((a, b) => Number(b.type === 'k') - Number(a.type === 'k') || VALUE[b.type] - VALUE[a.type])
}

type Tally = { type: PieceSymbol; count: number }[]

/** A point in a line where no exchange is going on, compared with the start of the line. */
interface Stop {
  line: Move[]
  ply: number
  /** Material the player gained, in pawns. */
  gain: number
  /** Pieces the player gave up and got. A negative count is a pawn that became this piece. */
  lost: Tally
  won: Tally
  /** Knights or bishops were traded too, so it is unclear which one is left over. */
  mixed: boolean
}

/** The quiet points of a line. */
function follow(line: Move[], player: Color): Stop[] {
  if (line.length === 0) return []
  const start = countPieces(line[0].before)
  return line.flatMap((move, ply) => {
    if (!isQuiet(move, line[ply + 1])) return []
    const now = countPieces(move.after)
    const missing = (color: Color) =>
      Object.fromEntries(PIECES.map((p) => [p, start[color][p] - now[color][p]])) as Counts
    const lost = missing(player)
    const won = missing(player === 'w' ? 'b' : 'w')
    const gain = PIECES.reduce((sum, p) => sum + (won[p] - lost[p]) * VALUE[p], 0)
    const mixed = cancel(lost, won)
    return [{ line, ply, gain, lost: tally(lost), won: tally(won), mixed }]
  })
}

function isQuiet(move: Move, next: Move | undefined): boolean {
  if (/[+#]$/.test(move.san)) return false
  if (next) return !next.captured && !next.promotion
  // The line stops here, perhaps in the middle of an exchange.
  return (
    !(move.captured || move.promotion) ||
    new Chess(move.after).moves({ verbose: true }).every(({ to }) => to !== move.to)
  )
}

/** The first stop that passes the test, if every later one does too. */
function lasting(stops: Stop[], test: (gain: number) => boolean): Stop | undefined {
  const lastFailure = stops.findLastIndex(({ gain }) => !test(gain))
  const stop = stops[lastFailure + 1]
  return stop && stop.ply <= LAST_PLY ? stop : undefined
}

type Counts = Record<PieceSymbol, number>

function countPieces(fen: string): Record<Color, Counts> {
  const board = fen.split(' ')[0]
  const count = (symbol: string) => board.split(symbol).length - 1
  const side = (read: (p: string) => string) =>
    Object.fromEntries(PIECES.map((p) => [p, count(read(p))])) as Counts
  return { w: side((p) => p.toUpperCase()), b: side((p) => p) }
}

/** Leaves out even trades, and tells whether knights or bishops were among them. */
function cancel(lost: Counts, won: Counts): boolean {
  const trade = (a: PieceSymbol, b: PieceSymbol) => {
    const even = Math.max(0, Math.min(lost[a], won[b]))
    lost[a] -= even
    won[b] -= even
    return even > 0
  }
  for (const p of ['q', 'r', 'p'] as const) trade(p, p)
  const minor = [trade('b', 'b'), trade('n', 'n'), trade('b', 'n'), trade('n', 'b')]
  return minor.includes(true)
}

const tally = (counts: Counts): Tally =>
  PIECES.map((type) => ({ type, count: counts[type] })).filter(({ count }) => count !== 0)

/** `a rook and two pawns` */
function list(pieces: Tally, mixed: boolean): string {
  const words = pieces.map(({ type, count }) => {
    const name = mixed && (type === 'b' || type === 'n') ? 'piece' : NAME[type]
    return count === 1 ? `a ${name}` : `${['two', 'three'][count - 2] ?? count} ${name}s`
  })
  return [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' and ')
}

/** Plays engine moves, stopping at the first one that does not apply. */
function play(fen: string, moves: string[]): Move[] {
  const chess = new Chess(fen)
  const line: Move[] = []
  for (const uci of moves.slice(0, MAX_LINE)) {
    try {
      line.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }))
    } catch {
      break
    }
  }
  return line
}
