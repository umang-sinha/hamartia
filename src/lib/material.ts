const START = { p: 8, n: 2, b: 2, r: 2, q: 1 }
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }
export type CapturablePiece = keyof typeof START
const PIECES = Object.keys(START) as CapturablePiece[]

export interface Material {
  /** Enemy pieces each side has captured. */
  captured: Record<'w' | 'b', CapturablePiece[]>
  /** Material balance in pawns; positive favours White. */
  delta: number
}

export function getMaterial(fen: string): Material {
  const board = fen.split(' ')[0]
  const count = (symbol: string) => board.split(symbol).length - 1
  const captured: Material['captured'] = { w: [], b: [] }
  let delta = 0
  for (const p of PIECES) {
    const white = count(p.toUpperCase())
    const black = count(p)
    delta += (white - black) * VALUE[p]
    // Promotions can push a count above its starting value.
    captured.w.push(...Array<CapturablePiece>(Math.max(0, START[p] - black)).fill(p))
    captured.b.push(...Array<CapturablePiece>(Math.max(0, START[p] - white)).fill(p))
  }
  return { captured, delta }
}

/** `2 pawns, 1 knight` */
export function describePieces(pieces: CapturablePiece[]): string {
  return PIECES.map((type) => ({ type, count: pieces.filter((p) => p === type).length }))
    .filter(({ count }) => count > 0)
    .map(({ type, count }) => `${count} ${NAME[type]}${count > 1 ? 's' : ''}`)
    .join(', ')
}
