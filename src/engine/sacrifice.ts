import { Chess, type Move, type PieceSymbol } from 'chess.js'
import type { GameMove } from '../lib/game'
import { VALUE } from './pieces'

/** With this few legal moves there is hardly a choice. */
const FEW_MOVES = 3

/**
 * The piece a move gives up: the opponent can take it, and it cannot be won back right away.
 * Leaves out pieces that no move could have saved.
 */
export function sacrificed(move: GameMove): PieceSymbol | null {
  const position = new Chess(move.before)
  const legal = position.moves({ verbose: true })
  const played = legal.find(({ lan }) => lan === move.uci)
  const taking = played && worstLoss(played)
  if (!taking || taking.piece === 'p' || !isReal(taking)) return null
  // A pawn that became a queen is still only a pawn lost.
  if (played.promotion && taking.square === played.to) return null

  // Most often the piece itself can get away, so its moves go first.
  const origin = taking.square === played.to ? played.from : taking.square
  legal.sort((a, b) => Number(b.from === origin) - Number(a.from === origin))
  const avoidable = legal.some((other) => {
    const loss = worstLoss(other)
    return !loss || !isReal(loss)
  })
  return avoidable ? taking.piece : null
}

/** Whether anyone would find the move: it takes back, takes a piece for free, or is forced. */
export function isObvious(move: GameMove, previous?: GameMove): boolean {
  const legal = new Chess(move.before).moves({ verbose: true })
  if (legal.length <= FEW_MOVES) return true
  const played = legal.find(({ lan }) => lan === move.uci)
  if (!played?.captured) return false
  const tookThere = previous?.to === move.to && previous.san.includes('x')
  return tookThere || gainOf(played) >= 2
}

/** Two pawns do not make up for a knight, but a rook for a bishop and a pawn is a mere trade. */
const isReal = ({ loss, piece }: { loss: number; piece: PieceSymbol }) =>
  loss >= (VALUE[piece] > 3 ? 2 : 1)

/** The reply that costs the mover the most, in pawns, counting what they win before and after it. */
function worstLoss(move: Move) {
  const won = move.captured ? VALUE[move.captured] : 0
  let worst: { loss: number; piece: PieceSymbol; square: string } | null = null
  for (const reply of captures(move.after)) {
    const inReturn = Math.max(0, ...captures(reply.after).map(gainOf))
    const loss = VALUE[reply.captured!] - inReturn - won
    if (!worst || loss > worst.loss) worst = { loss, piece: reply.captured!, square: reply.to }
  }
  return worst
}

const captures = (fen: string) => new Chess(fen).moves({ verbose: true }).filter((m) => m.captured)

/** What a capture wins once all exchanges on its square are over. */
function gainOf(capture: Move): number {
  const back = captures(capture.after)
    .filter((m) => m.to === capture.to)
    .sort((a, b) => VALUE[a.piece] - VALUE[b.piece])[0]
  return VALUE[capture.captured!] - (back ? Math.max(0, gainOf(back)) : 0)
}
