import type { CSSProperties } from 'react'
import { Chessboard, defaultArrowOptions } from 'react-chessboard'
import type { Classification } from '../engine/classifier'
import type { Loss } from '../lib/ending'
import { ClassificationIcon } from './ClassificationIcon'
import { LossBadge } from './LossBadge'
import { SquareBadge } from './SquareBadge'

const HIGHLIGHT: CSSProperties = { backgroundColor: 'rgba(255, 255, 51, 0.45)' }
const ARROW_COLOR = '#81b64c'
// On a phone the usual size would run into the pieces.
const NOTATION: CSSProperties = { fontSize: 'clamp(9px, 2.4vw, 13px)' }

interface Props {
  fen: string
  orientation: 'white' | 'black'
  lastMove: { from: string; to: string } | null
  badge: Classification | null
  /** Marks the losing king; null while the game is still going at this position. */
  loss: Loss | null
  /** Recommended move in UCI notation. */
  bestMove: string | null
  /** Returns whether the move was legal. */
  onMove: (from: string, to: string) => boolean
}

export function ReviewBoard(props: Props) {
  const { fen, orientation, lastMove, badge, loss, bestMove, onMove } = props
  const turn = fen.split(' ')[1]
  return (
    <div className="relative min-w-0 flex-1" data-testid="board" data-fen={fen}>
      <Chessboard
        options={{
          id: 'review',
          position: fen,
          boardOrientation: orientation,
          boardStyle: { borderRadius: 4, overflow: 'hidden' },
          lightSquareStyle: { backgroundColor: '#ebecd0' },
          darkSquareStyle: { backgroundColor: '#779556' },
          lightSquareNotationStyle: { color: '#779556', fontWeight: 600 },
          darkSquareNotationStyle: { color: '#ebecd0', fontWeight: 600 },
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
      {loss && (
        <LossBadge
          loss={loss}
          orientation={orientation}
          // The move badge has the right corner when the loser's last move was with the king.
          corner={loss.square === lastMove?.to ? 'left' : 'right'}
        />
      )}
    </div>
  )
}
