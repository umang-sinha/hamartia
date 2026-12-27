import type { Reason } from '../api/http'
import type { Hamartia } from '../engine/hamartia'
import type { Site } from './route'

const LIVE_HOST = 'hamartia.umangsinha.in'
const COUNTER = 'https://hamartia.goatcounter.com/count'

type Device = 'phone' | 'laptop'
type TimeRange = 'under-5s' | '5-15s' | '15-30s' | '30-60s' | 'over-60s'

/**
 * Everything that can be counted. A fixed list, so that a username, a game or an address can
 * never end up in it.
 */
export type UsageEvent =
  | 'visit/new'
  | 'visit/returning'
  | `search/${Site}`
  | `search-failed/${Site}/${Reason}`
  | `open-game/${Site | 'patterns' | 'pgn' | 'link'}`
  | 'pgn-failed'
  | `review-started/${Device}`
  | `review-finished/${Device}`
  | `review-failed/${Device}`
  | `review-depth/${number}`
  | `review-time/${Device}/${TimeRange}`
  | `hamartia/${'found' | 'slide' | 'unlost' | 'none'}`
  | 'hamartia-opened'
  | 'patterns-started'
  | 'patterns-finished'
  | 'try-move'
  | 'share'
  | 'sounds-off'
  | 'opened-as-app'

/** GoatCounter drops what exceeds four requests a second, and some arrive bunched together. */
const GAP_MS = 500
let nextSlot = 0

const counted = new Set<UsageEvent>()

/** Counts an action, once per page load: the question is how many visitors use something. */
export function count(event: UsageEvent): void {
  if (counted.has(event)) return
  counted.add(event)
  send({ p: event, e: 'true' })
}

/**
 * Counts a visit, and names the site that linked here, though not the page on it. A visitor is
 * `returning` when this browser remembers a player from an earlier visit.
 */
export function countVisit(returning: boolean): void {
  const origin = /^https?:\/\/[^/]+/.exec(document.referrer)?.[0]
  send({ p: '/', ...(origin && origin !== `https://${LIVE_HOST}` && { r: origin }) })
  try {
    // Once per browser tab, or someone new would be returning after a reload.
    if (sessionStorage.getItem('visited')) return
    sessionStorage.setItem('visited', 'yes')
    count(returning ? 'visit/returning' : 'visit/new')
  } catch {
    // Without storage there is no telling.
  }
}

/** Counts what a finished review said about the loss; `none` is a game that nobody lost. */
export function countHamartia(hamartia: Hamartia | null): void {
  count(`hamartia/${hamartia?.kind === 'move' ? 'found' : (hamartia?.kind ?? 'none')}`)
}

export const device = (): Device => (matchMedia('(pointer: coarse)').matches ? 'phone' : 'laptop')

export function reviewTime(ms: number, on: Device): UsageEvent {
  const range: TimeRange =
    ms < 5_000
      ? 'under-5s'
      : ms < 15_000
        ? '5-15s'
        : ms < 30_000
          ? '15-30s'
          : ms < 60_000
            ? '30-60s'
            : 'over-60s'
  return `review-time/${on}/${range}`
}

/** Tells GoatCounter, without its script, so that nothing is sent but what is written here. */
function send(data: Record<string, string>): void {
  // Leaves out development, tests and copies of the site.
  if (location.hostname !== LIVE_HOST) return
  const random = Math.random().toString(36).slice(2, 7) // Keeps browsers from reusing an answer.
  const query = new URLSearchParams({ ...data, s: `${screen.width}`, rnd: random })
  const now = performance.now()
  const slot = Math.max(now, nextSlot)
  nextSlot = slot + GAP_MS
  setTimeout(() => {
    fetch(`${COUNTER}?${query}`, {
      mode: 'no-cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
    }).catch(() => {
      // Blocked or offline. The app works the same without being counted.
    })
  }, slot - now)
}
