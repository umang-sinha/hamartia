import { Clock, Flag, LogOut } from 'lucide-react'
import type { ReactNode } from 'react'
import type { EndReason, Loss } from '../lib/ending'
import { SquareBadge } from './SquareBadge'

const icon = { width: '60%', height: '60%', strokeWidth: 3, 'aria-hidden': true } as const

/** Only the endings that the final position does not show by itself. */
const ICONS: Partial<Record<EndReason, ReactNode>> = {
  resignation: <Flag {...icon} fill="currentColor" />,
  timeout: <Clock {...icon} />,
  abandonment: <LogOut {...icon} />,
}

interface Props {
  loss: Loss
  orientation: 'white' | 'black'
  corner: 'left' | 'right'
}

/** Marks the losing king. Decorative: the review panel says the same in words. */
export function LossBadge({ loss, orientation, corner }: Props) {
  const reasonIcon = ICONS[loss.reason]
  if (!reasonIcon) return null
  return (
    <SquareBadge testId="king-badge" square={loss.square} orientation={orientation} corner={corner}>
      <span className="flex aspect-square w-full items-center justify-center rounded-full bg-[#fa412d] text-white shadow-[0_1px_4px_rgba(0,0,0,.45)]">
        {reasonIcon}
      </span>
    </SquareBadge>
  )
}
