import type { Classification } from '../engine/classifier'

export const CLASSIFICATION_STYLE: Record<
  Classification,
  { label: string; phrase: string; color: string }
> = {
  brilliant: { label: 'Brilliant', phrase: 'is brilliant', color: '#a672e8' },
  great: { label: 'Great', phrase: 'is great', color: '#4f8fe0' },
  best: { label: 'Best', phrase: 'is best', color: '#2fa58a' },
  excellent: { label: 'Excellent', phrase: 'is excellent', color: '#8ed1a0' },
  good: { label: 'Good', phrase: 'is good', color: '#6f9a86' },
  inaccuracy: { label: 'Inaccuracy', phrase: 'is an inaccuracy', color: '#f7c631' },
  mistake: { label: 'Mistake', phrase: 'is a mistake', color: '#ff9a4a' },
  blunder: { label: 'Blunder', phrase: 'is a blunder', color: '#fa412d' },
}
