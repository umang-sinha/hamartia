import type { CSSProperties } from 'react'
import { Chessboard, defaultArrowOptions } from 'react-chessboard'
import type { Classification } from '../engine/classifier'
import type { KingMark } from '../lib/ending'
import { ClassificationIcon } from './ClassificationIcon'
import { KingBadge } from './KingBadge'
import { pieces } from './pieces'
import { SquareBadge } from './SquareBadge'

const HIGHLIGHT: CSSProperties = { backgroundColor: 'rgba(255, 190, 60, 0.6)' }
const ARROW_COLOR = '#2fa58a'
// On a phone the usual size would run into the pieces.
const NOTATION: CSSProperties = { fontSize: 'clamp(9px, 2.4vw, 13px)' }

interface Props {
  fen: string
  orientation: 'white' | 'black'
  lastMove: { from: string; to: string } | null
  badge: Classification | null
  /** How the game ended for each king; empty while it is still going at this position. */
  kingMarks: KingMark[]
  /** Recommended move in UCI notation. */
  bestMove: string | null
  /** Returns whether the move was legal. */
  onMove: (from: string, to: string) => boolean
}

export function ReviewBoard(props: Props) {
  const { fen, orientation, lastMove, badge, kingMarks, bestMove, onMove } = props
  const turn = fen.split(' ')[1]
  return (
    <div className="relative min-w-0 flex-1" data-testid="board" data-fen={fen}>
      <Chessboard
        options={{
          id: 'review',
          position: fen,
          pieces,
          boardOrientation: orientation,
          boardStyle: { borderRadius: 4, overflow: 'hidden' },
          lightSquareStyle: { backgroundColor: '#e6e9ee' },
          darkSquareStyle: { backgroundColor: '#6f87a6' },
          lightSquareNotationStyle: { color: '#6f87a6', fontWeight: 600 },
          darkSquareNotationStyle: { color: '#e6e9ee', fontWeight: 600 },
          alphaNotationStyle: { ...NOTATION, right: 2 },
          numericNotationStyle: NOTATION,
          squareStyles: lastMove ? { [lastMove.from]: HIGHLIGHT, [lastMove.to]: HIGHLIGHT } : {},
          animationDurationInMs: 180,
          arrows: bestMove
            ? [{ startSquare: bestMove.slice(0, 2), endSquare: bestMove.slice(2, 4), color: ARROW_COLOR }]
            : [],
          arrowOptions: { ...defaultArrowOptions, opacity: 0.8 },
          canDragPiece: ({ piece }) => piece.pieceType[0] === turn,
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare !== null && sourceSquare !== targetSquare && onMove(sourceSquare, targetSquare),
        }}
      />
      {badge && lastMove && (
        <SquareBadge testId="move-badge" square={lastMove.to} orientation={orientation}>
          <ClassificationIcon
            classification={badge}
            size="100%"
            className="aspect-square shadow-[0_1px_4px_rgba(0,0,0,.45)]"
          />
        </SquareBadge>
      )}
      {kingMarks.map((mark) => (
        <KingBadge
          key={mark.square}
          mark={mark}
          orientation={orientation}
          // The move badge has the right corner when the last move was with this king.
          corner={mark.square === lastMove?.to ? 'left' : 'right'}
        />
      ))}
    </div>
  )
}
