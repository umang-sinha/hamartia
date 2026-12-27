import type { Score } from './score'
import { parseBestMove, parseInfo } from './uci'

const ENGINE_URL = '/stockfish/stockfish.js'
const INIT_TIMEOUT_MS = 30_000

export interface EngineEvaluation {
  /** White's perspective. */
  score: Score
  /** UCI move, or null when the game is over. */
  bestMove: string | null
  /** Principal variation as UCI moves. */
  pv: string[]
  depth: number
  /** The score without the best move, where that was worth knowing. */
  secondBest?: Score
}

export interface EvaluateOptions {
  depth: number
  /** Ends the search early once this many positions were looked at. */
  nodes?: number
  /** Looks at these moves only, in UCI. */
  searchMoves?: string[]
  signal?: AbortSignal
  /** Called as the search deepens. */
  onUpdate?: (evaluation: EngineEvaluation) => void
}

export const abortError = () => new DOMException('Analysis cancelled', 'AbortError')
export const isAbortError = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

/** Promise-based controller for one Stockfish Web Worker. Searches run one at a time. */
export class StockfishEngine {
  private readonly worker: Worker
  private readonly lineListeners = new Set<(line: string) => void>()
  private readonly failureListeners = new Set<(error: Error) => void>()
  private failure: Error | null = null
  private queue: Promise<unknown>

  constructor() {
    this.worker = new Worker(ENGINE_URL)
    this.worker.onmessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data !== 'string') return
      for (const line of event.data.split('\n')) {
        for (const listener of [...this.lineListeners]) listener(line.trim())
      }
    }
    this.worker.onerror = (event) => {
      event.preventDefault()
      this.fail(new Error(`Stockfish failed to run${event.message ? `: ${event.message}` : ''}`))
    }
    this.queue = this.init()
    this.queue.catch(() => {}) // Reported by whichever call waits on the queue.
  }

  /** Resolves once the engine has started; clears state left over from a previous game. */
  newGame(): Promise<void> {
    return this.enqueue(async () => {
      this.send('ucinewgame')
      await this.request('isready', (line) => line === 'readyok')
    })
  }

  evaluate(fen: string, options: EvaluateOptions): Promise<EngineEvaluation> {
    return this.enqueue(() => this.search(fen, options))
  }

  /** Kills the worker. Pending calls reject with an AbortError. */
  terminate() {
    this.fail(abortError())
  }

  private async init() {
    const timer = setTimeout(
      () => this.fail(new Error('Stockfish did not start in time')),
      INIT_TIMEOUT_MS,
    )
    try {
      await this.request('uci', (line) => line === 'uciok')
      await this.request('isready', (line) => line === 'readyok')
    } finally {
      clearTimeout(timer)
    }
  }

  private async search(fen: string, { depth, nodes, searchMoves, signal, onUpdate }: EvaluateOptions) {
    if (signal?.aborted) throw abortError()
    const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w'
    let latest: EngineEvaluation | null = null
    let bestMove: string | null = null

    const stop = () => this.send('stop')
    signal?.addEventListener('abort', stop, { once: true })
    try {
      this.send(`position fen ${fen}`)
      const limits = `depth ${depth}${nodes ? ` nodes ${nodes}` : ''}`
      const only = searchMoves ? ` searchmoves ${searchMoves.join(' ')}` : ''
      await this.request(`go ${limits}${only}`, (line) => {
        const info = parseInfo(line, turn)
        if (info) {
          latest = { ...info, bestMove: info.pv[0] }
          if (!signal?.aborted) onUpdate?.(latest)
          return false
        }
        const best = parseBestMove(line)
        if (best === undefined) return false
        bestMove = best
        return true
      })
    } finally {
      signal?.removeEventListener('abort', stop)
    }

    if (signal?.aborted) throw abortError()
    const result = latest as EngineEvaluation | null
    if (!result) throw new Error('Stockfish returned no evaluation for this position')
    return { ...result, bestMove }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    // A failed search must not block the next one; a dead engine rejects in request().
    const run = this.queue.then(task, task)
    this.queue = run.catch(() => {})
    return run
  }

  private send(command: string) {
    if (!this.failure) this.worker.postMessage(command)
  }

  /** Sends a command and resolves when `isDone` accepts an output line. */
  private request(command: string, isDone: (line: string) => boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.failure) return reject(this.failure)
      const cleanup = () => {
        this.lineListeners.delete(onLine)
        this.failureListeners.delete(onFailure)
      }
      const onLine = (line: string) => {
        if (!isDone(line)) return
        cleanup()
        resolve()
      }
      const onFailure = (error: Error) => {
        cleanup()
        reject(error)
      }
      this.lineListeners.add(onLine)
      this.failureListeners.add(onFailure)
      this.send(command)
    })
  }

  private fail(error: Error) {
    if (this.failure) return
    this.failure = error
    this.worker.terminate()
    for (const listener of [...this.failureListeners]) listener(error)
  }
}
