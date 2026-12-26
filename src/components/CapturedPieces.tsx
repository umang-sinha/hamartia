import { describePieces, type CapturablePiece } from '../lib/material'
import { pieces as artwork } from './pieces'

interface Props {
  /** Color of the captured pieces, which is the opponent's. */
  color: 'w' | 'b'
  /** Sorted by type. */
  pieces: CapturablePiece[]
}

/** Captured pieces, drawn like those on the board and stacked by type. */
export function CapturedPieces({ color, pieces }: Props) {
  if (pieces.length === 0) return null
  return (
    // The artwork has empty space around it; the margin lines it up with the name above.
    <span role="img" aria-label={`Captured: ${describePieces(pieces)}`} className="-ml-1 flex">
      {pieces.map((type, i) => {
        const name = color + type.toUpperCase()
        const overlap = type === 'p' ? '-ml-3' : '-ml-[9px]'
        return (
          <span
            key={i}
            data-piece={name}
            className={`size-6 shrink-0 ${color === 'b' ? 'piece-outline' : ''} ${pieces[i - 1] === type ? overlap : ''}`}
          >
            {artwork[name]()}
          </span>
        )
      })}
    </span>
  )
}
