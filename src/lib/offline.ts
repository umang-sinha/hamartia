/**
 * Keeps the app on the device, so that it can be installed and opens without a connection. A new
 * version waits until the next time the app is opened, so it never interrupts a review.
 */
export async function setUpOffline(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const { serviceWorker } = navigator
  const waiting = (await serviceWorker.getRegistration())?.waiting
  if (waiting) {
    serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
    return
  }

  // What the page itself needs goes first.
  if (document.readyState !== 'complete') {
    await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
  }
  await serviceWorker.register('/sw.js')

  // The engine is large, so it is kept from its first use on. An installed app gets it right away.
  if (!isInstalled()) return
  if (!serviceWorker.controller) {
    await new Promise((resolve) =>
      serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
    )
  }
  await Promise.all(['js', 'wasm'].map((type) => fetch(`/stockfish/stockfish.${type}`)))
}

export const isInstalled = () => matchMedia('(display-mode: standalone)').matches
