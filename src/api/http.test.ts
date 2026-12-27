import { afterEach, expect, it, vi } from 'vitest'
import { load, normalizeName } from './http'

const request = () => load('https://example.com', { site: 'Chess', notFound: 'No player.' }, JSON.parse)

afterEach(() => vi.unstubAllGlobals())

it.each([
  [404, 'not-found'],
  [410, 'not-found'],
  [429, 'limited'],
  [500, 'other'],
])('tells why status %i is a problem', async (status, reason) => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status })))
  await expect(request()).rejects.toMatchObject({ reason })
})

it('tells a lost connection from an unreadable answer', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  await expect(request()).rejects.toMatchObject({ reason: 'unreachable' })
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('not JSON')))
  await expect(request()).rejects.toMatchObject({ reason: 'other' })
})

it('treats an impossible username as a player who does not exist', () => {
  expect(() => normalizeName('a b', 'Chess')).toThrow(expect.objectContaining({ reason: 'not-found' }))
})
