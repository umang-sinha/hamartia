import { describe, expect, it } from 'vitest'
import { formatRoute, parseRoute, type Route } from './route'

describe('routes', () => {
  it.each<[string, Route]>([
    ['#/', { view: 'start' }],
    ['#/chess.com/erik', { view: 'games', site: 'chess.com', name: 'erik', patterns: false }],
    ['#/lichess/some-one', { view: 'games', site: 'lichess', name: 'some-one', patterns: false }],
    ['#/chess.com/erik/patterns', { view: 'games', site: 'chess.com', name: 'erik', patterns: true }],
    ['#/game/aB-_9/black/31', { view: 'review', data: 'aB-_9', side: 'black', ply: 31 }],
  ])('reads and writes %s', (hash, route) => {
    expect(parseRoute(hash)).toEqual(route)
    expect(formatRoute(route)).toBe(hash)
  })

  it('treats player names as case-insensitive', () => {
    expect(parseRoute('#/lichess/DrNykterstein')).toMatchObject({ name: 'drnykterstein' })
  })

  it('opens a game link that lost its ending', () => {
    expect(parseRoute('#/game/abc')).toEqual({ view: 'review', data: 'abc', side: 'white', ply: 0 })
    expect(parseRoute('#/game/abc/black/x')).toMatchObject({ side: 'black', ply: 0 })
  })

  it.each(['', '#', '#/nowhere', '#/chess.com', '#/chess.com/a%20b', '#/game/', '#/game/a.b'])(
    'falls back to the start page for "%s"',
    (hash) => expect(parseRoute(hash)).toEqual({ view: 'start' }),
  )
})
