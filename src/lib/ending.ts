import { Chess } from 'chess.js'

const END_REASONS = [
  'checkmate',
  'resignation',
  'timeout',
  'abandonment',
  'agreement',
  'repetition',
  'stalemate',
  'insufficient material',
  '50-move rule',
  'timeout vs insufficient material',
  'adjudication',
  'rules infraction',
] as const

export type EndReason = (typeof END_REASONS)[number]

/** `Termination` wording that differs from the names above. */
const SYNONYMS = new Map<string, EndReason>([
  ['on time', 'timeout'],
  ['time forfeit', 'timeout'],
  ['abandoned', 'abandonment'],
  ['game abandoned', 'abandonment'],
])

/**
 * Works out the result of a loaded PGN and why the game ended. The `Termination` header
 * decides; the final position fills in when the header is missing or vague.
 */
export function readEnding(chess: Chess): { result: string; endReason: EndReason | null } {
  const headers = chess.getHeaders()
  const mated = chess.isCheckmate()
  const result = mated ? (chess.turn() === 'w' ? '0-1' : '1-0') : (headers.Result ?? '*')
  const isDraw = result === '1/2-1/2'
  if (!isDraw && result !== '1-0' && result !== '0-1') return { result, endReason: null }

  // Chess.com writes "Ann won by resignation" or "Game drawn by agreement". Usernames have
  // no spaces, so cutting through " won " cannot mistake part of a name for the reason.
  const termination = (headers.Termination ?? '')
    .toLowerCase()
    .replace(/^(.* won (by |- )?|game drawn by )/, '')

  let endReason =
    SYNONYMS.get(termination) ?? END_REASONS.find((reason) => reason === termination) ?? null
  if (isDraw && endReason === 'timeout') endReason = 'timeout vs insufficient material'
  endReason ??= mated ? 'checkmate' : isDraw ? drawOnBoard(chess) : null
  // Lichess writes "Normal" for every ending that is not on time, abandoned or for cheating.
  if (termination === 'normal') endReason ??= isDraw ? 'agreement' : 'resignation'
  return { result, endReason }
}

function drawOnBoard(chess: Chess): EndReason | null {
  if (chess.isStalemate()) return 'stalemate'
  if (chess.isInsufficientMaterial()) return 'insufficient material'
  if (chess.isThreefoldRepetition()) return 'repetition'
  if (chess.isDrawByFiftyMoves()) return '50-move rule'
  return null
}
