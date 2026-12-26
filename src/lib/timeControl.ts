/**
 * How each site sorts its live games: upper limits in seconds, for the starting time
 * plus 40 increments.
 */
const CHESS_COM_LIMITS: [string, number][] = [
  ['Bullet', 180],
  ['Blitz', 600],
  ['Rapid', Infinity],
]
const LICHESS_LIMITS: [string, number][] = [
  ['UltraBullet', 30],
  ['Bullet', 180],
  ['Blitz', 480],
  ['Rapid', 1500],
  ['Classical', Infinity],
]

/** `180+2` becomes `3 | 2`, `600` becomes `10 min`, `1/86400` becomes `1 day`. */
export function formatTimeControl(timeControl: string): string {
  const daily = /^1\/(\d+)$/.exec(timeControl)
  if (daily) {
    const days = Math.round(Number(daily[1]) / 86400)
    return `${days} day${days === 1 ? '' : 's'}`
  }
  const [base, increment] = timeControl.split('+').map(Number)
  if (!Number.isFinite(base)) return timeControl
  const minutes = base < 60 ? `${base} sec` : `${+(base / 60).toFixed(1)}`
  if (increment) return `${minutes} | ${increment}`
  return base < 60 ? minutes : `${minutes} min`
}

/**
 * `10 min Rapid`, `3 | 2 Blitz` or `1 day Daily`, from a PGN's `TimeControl` and `Site`.
 * Only the clock for a site whose limits are unknown; null without a clock this app can read.
 */
export function describeTimeControl(timeControl = '', site = ''): string | null {
  const clock = /^(?:1\/\d+|(\d+)(?:\+(\d+))?)$/.exec(timeControl)
  if (!clock) return null
  const [, base, increment = '0'] = clock
  const kind = base ? liveKind(Number(base) + 40 * Number(increment), site) : 'Daily'
  return [formatTimeControl(timeControl), kind].filter(Boolean).join(' ')
}

/** Seconds each player starts with, or null for daily games and unknown clocks. */
export function startingClock(timeControl = ''): number | null {
  const clock = /^(\d+)(\+\d+)?$/.exec(timeControl)
  return clock && Number(clock[1])
}

function liveKind(seconds: number, site: string): string | undefined {
  const limits = /lichess\.org/i.test(site)
    ? LICHESS_LIMITS
    : /chess\.com/i.test(site)
      ? CHESS_COM_LIMITS
      : []
  return limits.find(([, limit]) => seconds < limit)?.[0]
}
