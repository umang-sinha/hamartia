import { expect, it } from 'vitest'
import { formatTimeControl } from './timeControl'

it('formats Chess.com values', () => {
  expect(formatTimeControl('180')).toBe('3 min')
  expect(formatTimeControl('180+2')).toBe('3 | 2')
  expect(formatTimeControl('30')).toBe('30 sec')
  expect(formatTimeControl('1/86400')).toBe('1 day')
})
