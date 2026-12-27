import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseGame } from '../lib/game'
import { analyzePositions, engineCount } from './analyzer'
import { isAbortError } from './stockfishWorker'

const fen = (n: number) => `4k3/8/8/8/8/8/4P3/4K3 w - - 0 ${n + 1}`
const fens = Array.from({ length: 30 }, (_, n) => fen(n))

/** Stands in for Stockfish: scores each position with its move number, later ones faster. */
class FakeWorker {
  static all: FakeWorker[] = []
  static silent = false
  onmessage: ((event: { data: string }) => void) | null = null
  sent: string[] = []
  terminated = false
  private move = 0

  constructor() {
    FakeWorker.all.push(this)
  }

  postMessage(command: string) {
    this.sent.push(command)
    if (command === 'uci') this.reply('uciok')
    if (command === 'isready') this.reply('readyok')
    if (command.startsWith('position')) this.move = Number(command.split(' ').at(-1))
    if (command.startsWith('go') && !FakeWorker.silent) {
      const line = `info depth 12 score cp ${this.move} nodes 1 pv e2e4\nbestmove e2e4`
      this.reply(line, 40 - this.move)
    }
  }

  terminate() {
    this.terminated = true
  }

  private reply(data: string, delay = 0) {
    setTimeout(() => !this.terminated && this.onmessage?.({ data }), delay)
  }
}

beforeEach(() => {
  FakeWorker.all = []
  FakeWorker.silent = false
  vi.stubGlobal('Worker', FakeWorker)
})
afterEach(() => vi.unstubAllGlobals())

describe('analyzePositions', () => {
  const analyze = (engines: number, onPosition = (_: number) => {}, signal = new AbortController().signal) =>
    analyzePositions(fens, { depth: 12, engines, signal, onPosition })

  it('shares the work, yet reports every position in order', async () => {
    const seen: number[] = []
    const evaluations = await analyze(3, (index) => seen.push(index))
    expect(evaluations.map((e) => e.score)).toEqual(fens.map((_, n) => ({ kind: 'cp', cp: n + 1 })))
    expect(seen).toEqual(fens.map((_, n) => n))
    expect(FakeWorker.all).toHaveLength(3)
    expect(FakeWorker.all.every((w) => w.terminated && w.sent.some((c) => c.startsWith('go')))).toBe(true)
  })

  it('splits a game the same way for any number of engines, so ratings do not differ', async () => {
    const blocks = () =>
      FakeWorker.all
        .flatMap((w) => w.sent.join('\n').split('ucinewgame').slice(1))
        .map((block) => block.match(/position .*/g)?.join('\n'))
        .filter(Boolean)
        .sort()
    await analyze(1)
    const alone = blocks()
    FakeWorker.all = []
    await analyze(4)
    expect(blocks()).toEqual(alone)
    expect(alone.length).toBeGreaterThan(1)
  })

  it('limits the work spent on one position', async () => {
    await analyze(1)
    expect(FakeWorker.all[0].sent).toContain('go depth 12 nodes 200000')
  })

  it('looks for a second-best move only where the best one was played, and briefly at first', async () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const { fens, moves } = parseGame('1. e4 e5 2. Nf3 *')
    await analyzePositions(fens, {
      depth: 12,
      engines: 1,
      signal: new AbortController().signal,
      moves,
      onPosition: () => {},
    })
    // The fake engine always answers e2e4, the first move of this game.
    const searches = FakeWorker.all[0].sent.filter((command) => command.includes('searchmoves'))
    expect(fens[0]).toBe(start)
    expect(searches).toHaveLength(1)
    expect(searches[0]).toMatch(/^go depth 12 nodes 20000 searchmoves /)
    expect(searches[0]).toContain('d2d4')
    expect(searches[0]).not.toContain('e2e4')
  })

  it('stops every engine when cancelled', async () => {
    FakeWorker.silent = true
    const controller = new AbortController()
    const result = analyze(3, undefined, controller.signal).catch((error: unknown) => error)
    await vi.waitFor(() => expect(FakeWorker.all).toHaveLength(3))
    controller.abort()
    expect(isAbortError(await result)).toBe(true)
    expect(FakeWorker.all.every((w) => w.terminated)).toBe(true)
  })
})

describe('engineCount', () => {
  it('leaves a core free, but uses two engines at least and four at most', () => {
    expect([undefined, 1, 2, 4, 6, 10].map(engineCount)).toEqual([2, 2, 2, 3, 4, 4])
  })
})
