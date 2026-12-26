import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recallPlayer, rememberPlayer } from './lastPlayer'

describe('last player', () => {
  let store: Map<string, string>
  beforeEach(() => {
    store = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('recalls the latest player and their site', () => {
    expect(recallPlayer()).toBeNull()
    rememberPlayer('chess.com', 'erik')
    rememberPlayer('lichess', 'some-one')
    expect(recallPlayer()).toEqual({
      view: 'games',
      site: 'lichess',
      name: 'some-one',
      patterns: false,
    })
  })

  it('ignores damaged data', () => {
    rememberPlayer('lichess', 'ann')
    for (const key of store.keys()) store.set(key, '#/nowhere')
    expect(recallPlayer()).toBeNull()
  })

  it('carries on when the browser refuses to store', () => {
    const refuse = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse })
    expect(() => rememberPlayer('lichess', 'ann')).not.toThrow()
    expect(recallPlayer()).toBeNull()
  })
})
