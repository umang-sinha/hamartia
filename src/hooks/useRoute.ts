import { useMemo, useSyncExternalStore } from 'react'
import { formatRoute, parseRoute, type Route } from '../lib/route'

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

/** What the address bar says to show; follows the browser's Back and Forward buttons. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return useMemo(() => parseRoute(hash), [hash])
}

/** Goes to a new page that the Back button can leave again. */
export function navigate(route: Route): void {
  window.history.pushState({ inApp: true }, '', formatRoute(route))
  // Browsers report only their own Back and Forward buttons.
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Does what the Back button does, or goes to `fallback` when that would leave the app. */
export function goBack(fallback: Route): void {
  if (window.history.state?.inApp) window.history.back()
  else navigate(fallback)
}

/** Corrects the address without a new page. */
export function replaceAddress(route: Route): void {
  window.history.replaceState(window.history.state, '', formatRoute(route))
}
