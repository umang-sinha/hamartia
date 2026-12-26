import type { Classification } from '../engine/classifier'

export const CLASSIFICATION_STYLE: Record<
  Classification,
  { label: string; phrase: string; color: string }
> = {
  best: { label: 'Best', phrase: 'is best', color: '#81b64c' },
  excellent: { label: 'Excellent', phrase: 'is excellent', color: '#a9d46f' },
  good: { label: 'Good', phrase: 'is good', color: '#7d9b69' },
  inaccuracy: { label: 'Inaccuracy', phrase: 'is an inaccuracy', color: '#f7c631' },
  mistake: { label: 'Mistake', phrase: 'is a mistake', color: '#ff9a4a' },
  blunder: { label: 'Blunder', phrase: 'is a blunder', color: '#fa412d' },
}
