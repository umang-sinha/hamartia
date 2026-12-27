import { Check, Star, ThumbsUp } from 'lucide-react'
import type { Classification } from '../engine/classifier'
import { CLASSIFICATION_STYLE } from './classificationStyle'

const GLYPH: Partial<Record<Classification, string>> = {
  brilliant: '!!',
  great: '!',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
}

interface Props {
  classification: Classification
  /** Any CSS length. */
  size?: string
  className?: string
}

export function ClassificationIcon({ classification, size = '1.125rem', className = '' }: Props) {
  const { label, color } = CLASSIFICATION_STYLE[classification]
  const icon = { width: '62%', height: '62%', 'aria-hidden': true } as const
  const dark = classification === 'inaccuracy' || classification === 'excellent'
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{ width: size, height: size, backgroundColor: color, color: dark ? '#191a1c' : '#fff' }}
    >
      {classification === 'best' && <Star {...icon} fill="currentColor" />}
      {classification === 'excellent' && <ThumbsUp {...icon} fill="currentColor" />}
      {classification === 'good' && <Check {...icon} strokeWidth={4} />}
      {GLYPH[classification] && (
        <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
          <text x="10" y="14.8" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="currentColor">
            {GLYPH[classification]}
          </text>
        </svg>
      )}
    </span>
  )
}
