import { DEFAULT_DEPTH, DEPTHS, PHONE_DEPTH } from '../engine/analyzer'
import type { EngineEvaluation } from '../engine/stockfishWorker'
import { MAX_LINE } from './game'

interface SavedReview {
  depth: number
  evaluations: EngineEvaluation[]
}

// Session storage lives as long as the browser tab, which is what a reload needs.
const keyOf = (game: string) => `review:${game}`

/** Keeps a finished review until the browser tab is closed. `game` is the text of its link. */
export function saveReview(game: string, depth: number, evaluations: EngineEvaluation[]): void {
  const shortened = evaluations.map((e) => ({ ...e, pv: e.pv.slice(0, MAX_LINE) }))
  const review: SavedReview = { depth, evaluations: shortened }
  try {
    sessionStorage.setItem(keyOf(game), JSON.stringify(review))
  } catch {
    // Storage is full or switched off. The review only has to be repeated after a reload.
  }
}

/** The saved evaluations of a game with `positions` positions, if they are at least as deep as asked. */
export function loadReview(game: string, depth: number, positions: number): EngineEvaluation[] | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(keyOf(game)) ?? 'null') as SavedReview | null
    if (!saved || saved.depth < depth || saved.evaluations.length !== positions) return null
    return saved.evaluations
  } catch {
    return null
  }
}

export function saveDepth(depth: number): void {
  try {
    sessionStorage.setItem('depth', `${depth}`)
  } catch {
    // Only the setting is lost.
  }
}

/** The depth last chosen in this tab, or else one that suits the device. */
export function loadDepth(isPhone: boolean): number {
  const fallback = isPhone ? PHONE_DEPTH : DEFAULT_DEPTH
  try {
    const saved = sessionStorage.getItem('depth')
    return DEPTHS.find(({ depth }) => `${depth}` === saved)?.depth ?? fallback
  } catch {
    return fallback
  }
}
