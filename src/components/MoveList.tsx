import { useEffect, useRef } from 'react'
import type { ReviewedMove } from '../engine/classifier'
import type { GameMove } from '../lib/game'
import { ClassificationIcon } from './ClassificationIcon'

interface Props {
  moves: GameMove[]
  reviewed: ReviewedMove[]
  ply: number
  result: string
  onSelect: (ply: number) => void
}

export function MoveList({ moves, reviewed, ply, result, onSelect }: Props) {
  const list = useRef<HTMLDivElement>(null)
  const active = useRef<HTMLButtonElement>(null)

  // Scrolls only this list; scrollIntoView would also move the page on mobile.
  useEffect(() => {
    if (!list.current) return
    if (!active.current) {
      list.current.scrollTop = 0
      return
    }
    const box = list.current.getBoundingClientRect()
    const item = active.current.getBoundingClientRect()
    if (item.top < box.top || item.bottom > box.bottom) {
      list.current.scrollTop += item.top - box.top - (box.height - item.height) / 2
    }
    // On a low screen the panel cuts off the end of the list. On a phone it does not scroll.
    const panel = list.current.parentElement
    if (!panel) return
    const hidden =
      active.current.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom
    if (hidden > 0) panel.scrollTop += hidden + 8
  }, [ply])

  // A game set up with Black to move starts on the right-hand column.
  const offset = moves[0].color === 'b' ? 1 : 0
  const rows = Array.from({ length: Math.ceil((moves.length + offset) / 2) }, (_, row) => row)

  const cell = (index: number) => {
    const move = moves[index]
    if (!move) return <span />
    const isActive = ply === index + 1
    const review = reviewed[index]
    return (
      <button
        ref={isActive ? active : undefined}
        aria-current={isActive ? 'step' : undefined}
        onClick={() => onSelect(index + 1)}
        className={`flex items-center gap-1.5 rounded px-1.5 py-1 text-left font-semibold -outline-offset-2 transition-colors ${isActive ? 'bg-[#55524e]' : 'hover:bg-[#3c3a37]'}`}
      >
        <span className="flex w-4 shrink-0">
          {review && <ClassificationIcon classification={review.classification} size="1rem" />}
        </span>
        {move.san}
      </button>
    )
  }

  return (
    <div
      ref={list}
      className="h-64 shrink-0 overflow-y-auto text-sm lg:h-auto lg:min-h-36 lg:flex-1"
      data-testid="move-list"
    >
      {rows.map((row) => (
        <div key={row} className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1 py-px">
          <span className="pl-1 text-muted tabular-nums">{moves[0].moveNumber + row}.</span>
          {cell(row * 2 - offset)}
          {cell(row * 2 + 1 - offset)}
        </div>
      ))}
      {result !== '*' && <p className="py-2 text-center font-semibold text-muted">{result}</p>}
    </div>
  )
}
