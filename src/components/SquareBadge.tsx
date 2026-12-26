import type { ReactNode } from 'react'

interface Props {
  square: string
  orientation: 'white' | 'black'
  corner?: 'left' | 'right'
  testId: string
  children: ReactNode
}

/** Places a badge over a top corner of a board square. */
export function SquareBadge({ square, orientation, corner = 'right', testId, children }: Props) {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const column = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  const isRight = corner === 'right'
  return (
    <span
      data-testid={testId}
      className="pointer-events-none absolute z-20 flex w-[5.4%]"
      style={{
        left: `${(isRight ? column + 1 : column) * 12.5}%`,
        top: `${row * 12.5}%`,
        transform: `translate(${isRight ? -62 : -38}%, -38%)`,
      }}
    >
      {children}
    </span>
  )
}
