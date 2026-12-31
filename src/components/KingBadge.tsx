import { Clock, Flag, Hash, LogOut } from 'lucide-react'
import type { ReactNode } from 'react'
import type { KingMark } from '../lib/ending'
import { SquareBadge } from './SquareBadge'

const icon = { width: '60%', height: '60%', strokeWidth: 3, 'aria-hidden': true } as const

const ICONS: Partial<Record<KingMark['sign'], ReactNode>> = {
  checkmate: <Hash {...icon} />,
  resignation: <Flag {...icon} fill="currentColor" />,
  timeout: <Clock {...icon} />,
  abandonment: <LogOut {...icon} />,
  draw: (
    <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
      <text x="10" y="15" textAnchor="middle" fontSize="14.5" fontWeight="800" fill="currentColor">
        ½
      </text>
    </svg>
  ),
}

interface Props {
  mark: KingMark
  orientation: 'white' | 'black'
  corner: 'left' | 'right'
}

/** Shows on a king how the game ended for it. Decorative: the review panel says the same in words. */
export function KingBadge({ mark, orientation, corner }: Props) {
  const sign = ICONS[mark.sign]
  if (!sign) return null
  return (
    <SquareBadge testId="king-badge" square={mark.square} orientation={orientation} corner={corner}>
      <span
        className={`flex aspect-square w-full items-center justify-center rounded-full text-white shadow-[0_1px_4px_rgba(0,0,0,.45)] ${mark.sign === 'draw' ? 'bg-[#6b6e76]' : 'bg-[#fa412d]'}`}
      >
        {sign}
      </span>
    </SquareBadge>
  )
}
