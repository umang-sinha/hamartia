import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EngineEvaluation } from '../engine/stockfishWorker'
import { loadDepth, loadReview, saveDepth, saveReview } from './savedReviews'

const evaluation = (pv: string[] = []): EngineEvaluation => ({
  score: { kind: 'cp', cp: 12 },
  bestMove: pv[0] ?? null,
  pv,
  depth: 15,
})

describe('saved reviews', () => {
  let store: Map<string, string>
  beforeEach(() => {
    store = new Map()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('gives back a finished review', () => {
    saveReview('game1', 15, [evaluation(), evaluation(['e2e4'])])
    expect(loadReview('game1', 15, 2)).toEqual([evaluation(), evaluation(['e2e4'])])
    expect(loadReview('game2', 15, 2)).toBeNull()
  })

  it('counts a deeper review, but not a shallower one', () => {
    saveReview('game', 15, [evaluation()])
    expect(loadReview('game', 12, 1)).not.toBeNull()
    expect(loadReview('game', 18, 1)).toBeNull()
  })

  it('ignores anything damaged', () => {
    saveReview('game', 15, [evaluation()])
    expect(loadReview('game', 15, 2)).toBeNull()
    for (const key of store.keys()) store.set(key, '{"depth":')
    expect(loadReview('game', 15, 1)).toBeNull()
  })

  it('carries on when the browser refuses to store', () => {
    const refuse = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
    vi.stubGlobal('sessionStorage', { getItem: refuse, setItem: refuse })
    expect(() => saveReview('game', 15, [evaluation()])).not.toThrow()
    expect(loadReview('game', 15, 1)).toBeNull()
  })
  it('remembers the chosen depth', () => {
    expect(loadDepth(false)).toBe(15)
    expect(loadDepth(true)).toBe(12)
    saveDepth(18)
    expect(loadDepth(false)).toBe(18)
    expect(loadDepth(true)).toBe(18)
    store.set('depth', '99')
    expect(loadDepth(false)).toBe(15)
  })
})
