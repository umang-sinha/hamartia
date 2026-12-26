/**
 * An evaluation, always from White's perspective.
 * `mate.moves` is signed the same way; it is 0 once checkmate is on the board,
 * which is why the winner is stored separately.
 */
export type Score =
  | { kind: 'cp'; cp: number }
  | { kind: 'mate'; moves: number; winner: 'w' | 'b' }

/** Turns a side-to-move UCI score into a White-perspective score. */
export function normalizeScore(unit: 'cp' | 'mate', value: number, turn: 'w' | 'b'): Score {
  const v = turn === 'b' ? 0 - value : value
  return unit === 'cp' ? { kind: 'cp', cp: v } : { kind: 'mate', moves: v, winner: v > 0 ? 'w' : 'b' }
}

/** White's win probability, 0-100. */
export function winProbability(score: Score): number {
  if (score.kind === 'mate') return score.winner === 'w' ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.cp)) - 1)
}

/** `+1.4`, `-0.3`, `0.0`, `M3`, `-M3`, or the result once checkmate is on the board. */
export function formatScore(score: Score): string {
  if (score.kind === 'mate') {
    if (score.moves === 0) return score.winner === 'w' ? '1-0' : '0-1'
    return `${score.winner === 'b' ? '-' : ''}M${Math.abs(score.moves)}`
  }
  const pawns = (Math.abs(score.cp) / 100).toFixed(1)
  if (pawns === '0.0') return pawns
  return `${score.cp > 0 ? '+' : '-'}${pawns}`
}

/** Short form for the narrow eval bar, where a number like `+12.4` would be cut off. */
export function formatBarScore(score: Score): string {
  if (score.kind === 'mate') return formatScore(score).replace('-M', 'M')
  if (Math.abs(score.cp) < 995) return formatScore(score)
  return `${score.cp > 0 ? '+' : '-'}${Math.round(Math.abs(score.cp) / 100)}`
}
