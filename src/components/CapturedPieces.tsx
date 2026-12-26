import { defaultPieces } from 'react-chessboard'
import { describePieces, type CapturablePiece } from '../lib/material'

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
            className={`relative size-6 shrink-0 ${pieces[i - 1] === type ? overlap : ''}`}
          >
            {color === 'b' && (
              <span className="piece-outline absolute inset-0">{defaultPieces[name]()}</span>
            )}
            <span className="absolute inset-0">{defaultPieces[name]()}</span>
          </span>
        )
      })}
    </span>
  )
}
