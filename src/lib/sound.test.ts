import { afterEach, expect, it, vi } from 'vitest'
import { loadSoundOn, saveSoundOn, soundOf } from './sound'

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['Nf3', 'move'],
  ['O-O', 'move'],
  ['e8=Q', 'move'],
  ['exd5', 'capture'],
  ['Bb5+', 'check'],
  ['Bxb5+', 'check'],
  ['Qxf7#', 'checkmate'],
] as const)('gives %s the sound of a %s', (san, sound) => expect(soundOf(san)).toBe(sound))

it('is on until switched off, and remembers that', () => {
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
  expect(loadSoundOn()).toBe(true)
  saveSoundOn(false)
  expect(loadSoundOn()).toBe(false)
  saveSoundOn(true)
  expect(loadSoundOn()).toBe(true)
})

it('works without storage', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(() => saveSoundOn(false)).not.toThrow()
  expect(loadSoundOn()).toBe(true)
})
