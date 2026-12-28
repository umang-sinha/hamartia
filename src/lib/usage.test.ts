import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const send = vi.fn((_url: string, _options?: RequestInit) => Promise.resolve(new Response()))

async function load({ hostname = 'hamartia.umangsinha.in', referrer = '' } = {}) {
  vi.stubGlobal('location', { hostname })
  vi.stubGlobal('document', { referrer })
  vi.stubGlobal('screen', { width: 390 })
  const stored = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
  vi.stubGlobal('fetch', send)
  vi.resetModules()
  return import('./usage')
}

const sent = () => {
  vi.runAllTimers()
  return requests()
}
const requests = () => send.mock.calls.map(([url]) => new URL(url).searchParams)

beforeEach(() => {
  vi.useFakeTimers()
  send.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('usage counts', () => {
  it('counts a visit with the site it came from, but not the page', async () => {
    const { countVisit } = await load({ referrer: 'https://www.reddit.com/user/someone?x=1' })
    countVisit(false)
    expect(sent()[0].get('p')).toBe('/')
    expect(send.mock.calls[0][0]).toMatch(/^https:\/\/hamartia\.goatcounter\.com\/count\?/)
    expect(sent()[0].get('r')).toBe('https://www.reddit.com')
    expect(sent()[0].has('e')).toBe(false)
  })

  it('does not name itself as the site a visit came from', async () => {
    const { countVisit } = await load({ referrer: 'https://hamartia.umangsinha.in/' })
    countVisit(false)
    expect(sent()[0].has('r')).toBe(false)
  })

  it.each([
    [true, 'visit/returning'],
    [false, 'visit/new'],
  ])('says once per tab whether a visitor returned: %s', async (returning, name) => {
    const { countVisit } = await load()
    countVisit(returning)
    countVisit(true)
    expect(sent().map((query) => query.get('p'))).toEqual(['/', name, '/'])
  })

  it('counts what a review said about the loss', async () => {
    const { countHamartia } = await load()
    countHamartia({ kind: 'move', player: 'w', ply: 1, before: 50, after: 10 })
    countHamartia({ kind: 'slide', player: 'w', ply: 1, before: 50 })
    countHamartia({ kind: 'unlost', player: 'w', chance: 50 })
    countHamartia(null)
    expect(sent().map((query) => query.get('p'))).toEqual([
      'hamartia/found',
      'hamartia/slide',
      'hamartia/unlost',
      'hamartia/none',
    ])
  })

  it('counts an action once per page load', async () => {
    const { count } = await load()
    count('try-move')
    count('try-move')
    count('share')
    expect(sent().map((query) => query.get('p'))).toEqual(['try-move', 'share'])
    expect(sent()[0].get('e')).toBe('true')
  })

  it.each(['localhost', 'someone.github.io'])('sends nothing from %s', async (hostname) => {
    const { count, countVisit } = await load({ hostname })
    countVisit(false)
    count('share')
    expect(sent()).toEqual([])
  })

  it('stays well under four requests a second, the most GoatCounter accepts', async () => {
    const { count } = await load()
    for (const site of ['chess.com', 'lichess', 'pgn', 'link', 'patterns'] as const) {
      count(`open-game/${site}`)
    }
    vi.advanceTimersByTime(999)
    expect(requests()).toHaveLength(2)
    vi.advanceTimersByTime(1500)
    expect(requests()).toHaveLength(5)
  })

  it('ignores a blocked request', async () => {
    const { count } = await load()
    send.mockReturnValueOnce(Promise.reject(new TypeError('blocked')))
    count('share')
    expect(sent()).toHaveLength(1)
    await vi.runAllTimersAsync()
  })

  it.each([
    [4_999, 'under-5s'],
    [5_000, '5-15s'],
    [29_999, '15-30s'],
    [59_999, '30-60s'],
    [60_000, 'over-60s'],
  ])('sorts a review of %i ms under %s', async (ms, range) => {
    const { reviewTime } = await load()
    expect(reviewTime(ms, 'phone')).toBe(`review-time/phone/${range}`)
    expect(reviewTime(ms, 'laptop')).toBe(`review-time/laptop/${range}`)
  })
})
