export type Site = 'chess.com' | 'lichess'

/** What the address bar says to show. */
export type Route =
  | { view: 'start' }
  | { view: 'games'; site: Site; name: string; patterns: boolean }
  | { view: 'review'; data: string; side: 'white' | 'black'; ply: number }

/**
 * Reads the part of the address after `#`. It never reaches a server, so the page needs no
 * special hosting and nobody else learns which games are being reviewed.
 */
export function parseRoute(hash: string): Route {
  const [, kind, value = '', ...rest] = hash.split('/')
  if (/^[\w-]+$/.test(value)) {
    if (kind === 'chess.com' || kind === 'lichess') {
      return { view: 'games', site: kind, name: value.toLowerCase(), patterns: rest[0] === 'patterns' }
    }
    if (kind === 'game') {
      const [side, ply = ''] = rest
      return {
        view: 'review',
        data: value,
        side: side === 'black' ? 'black' : 'white',
        ply: /^\d{1,4}$/.test(ply) ? Number(ply) : 0,
      }
    }
  }
  return { view: 'start' }
}

export function formatRoute(route: Route): string {
  switch (route.view) {
    case 'start':
      return '#/'
    case 'games':
      return `#/${route.site}/${route.name}${route.patterns ? '/patterns' : ''}`
    case 'review':
      return `#/game/${route.data}/${route.side}/${route.ply}`
  }
}
