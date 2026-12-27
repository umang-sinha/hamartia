import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { replaceAddress } from './hooks/useRoute'
import './index.css'
import { recallPlayer } from './lib/lastPlayer'
import { isInstalled, setUpOffline } from './lib/offline'
import { parseRoute } from './lib/route'
import { count, countVisit } from './lib/usage'

const player = recallPlayer()
countVisit(player !== null)
const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
if (parseRoute(window.location.hash).view === 'review' && visit?.type === 'navigate') {
  count('open-game/link')
}

if (isInstalled()) count('opened-as-app')
setUpOffline().catch(() => {
  // Private windows and old browsers: the app then needs a connection, as any page does.
})

// Returning visitors start with their own games, unless they followed a link to something else.
if (player && parseRoute(window.location.hash).view === 'start') replaceAddress(player)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
