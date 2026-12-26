import { normalizeScore, type Score } from './score'

export interface UciInfo {
  depth: number
  score: Score
  pv: string[]
}

/** Parses a UCI `info` line. Returns null for lines without an exact score and a line of play. */
export function parseInfo(line: string, turn: 'w' | 'b'): UciInfo | null {
  if (!line.startsWith('info ') || /\b(lowerbound|upperbound)\b/.test(line)) return null
  const depth = /\bdepth (\d+)/.exec(line)
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line)
  const pv = /\bpv (.+)$/.exec(line)
  if (!depth || !score || !pv) return null
  return {
    depth: Number(depth[1]),
    score: normalizeScore(score[1] as 'cp' | 'mate', Number(score[2]), turn),
    pv: pv[1].trim().split(/\s+/),
  }
}

/** Parses `bestmove e2e4 ponder e7e5`. Returns undefined if it is another line, null if there is no move. */
export function parseBestMove(line: string): string | null | undefined {
  const match = /^bestmove (\S+)/.exec(line)
  if (!match) return undefined
  return match[1] === '(none)' ? null : match[1]
}
