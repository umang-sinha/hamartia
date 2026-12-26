import { describe, expect, it } from 'vitest'
import { parseGame } from './game'
import { describeTimeControl } from './timeControl'

describe('describeTimeControl', () => {
  it.each([
    ['30', '30 sec Bullet'],
    ['60', '1 min Bullet'],
    ['120+1', '2 | 1 Bullet'],
    ['180', '3 min Blitz'],
    ['180+2', '3 | 2 Blitz'],
    ['300+5', '5 | 5 Blitz'],
    ['600', '10 min Rapid'],
    ['900+10', '15 | 10 Rapid'],
    ['1/86400', '1 day Daily'],
    ['1/259200', '3 days Daily'],
  ])('names Chess.com games: %s', (timeControl, expected) => {
    expect(describeTimeControl(timeControl, 'Chess.com')).toBe(expected)
  })

  it.each([
    ['15+0', '15 sec UltraBullet'],
    ['60+0', '1 min Bullet'],
    ['180+2', '3 | 2 Blitz'],
    // Lichess draws its lines elsewhere: 8 minutes would still be blitz on Chess.com.
    ['480+0', '8 min Rapid'],
    ['1800+0', '30 min Classical'],
  ])('names Lichess games by its own limits: %s', (timeControl, expected) => {
    expect(describeTimeControl(timeControl, 'https://lichess.org/abcd1234')).toBe(expected)
  })

  it('gives only the clock when it does not know how the site sorts games', () => {
    expect(describeTimeControl('5400+30', 'Wijk aan Zee NED')).toBe('90 | 30')
    expect(describeTimeControl('600', undefined)).toBe('10 min')
  })

  it('returns null without a clock it can read', () => {
    expect(describeTimeControl(undefined, 'Chess.com')).toBeNull()
    expect(describeTimeControl('-', 'https://lichess.org/abcd1234')).toBeNull()
    expect(describeTimeControl('?', 'Chess.com')).toBeNull()
    expect(describeTimeControl('40/7200:3600', 'Oslo NOR')).toBeNull()
  })
})

it('reads the time control from a PGN', () => {
  const pgn = '[Site "Chess.com"]\n[TimeControl "600"]\n\n1. e4 e5 *'
  expect(parseGame(pgn)).toMatchObject({ timeControl: '10 min Rapid' })
  expect(parseGame('1. e4 e5')).toMatchObject({ timeControl: null })
})
