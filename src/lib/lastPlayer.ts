import { formatRoute, parseRoute, type Route, type Site } from './route'

const KEY = 'hamartia:player'

/** Remembers on this device whose games to show on the next visit. */
export function rememberPlayer(site: Site, name: string): void {
  try {
    localStorage.setItem(KEY, formatRoute({ view: 'games', site, name, patterns: false }))
  } catch {
    // Storage is switched off, so the next visit starts with an empty search.
  }
}

export function recallPlayer(): Extract<Route, { view: 'games' }> | null {
  try {
    const route = parseRoute(localStorage.getItem(KEY) ?? '')
    return route.view === 'games' ? route : null
  } catch {
    return null
  }
}
