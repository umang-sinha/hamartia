import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { GameReview } from './components/GameReview'
import { StartPage, type StartRoute } from './components/StartPage'
import { Toast } from './components/Toast'
import { useGameReview } from './hooks/useGameReview'
import { goBack, navigate, replaceAddress, useRoute } from './hooks/useRoute'
import { parseGame, PgnError } from './lib/game'
import { recallPlayer } from './lib/lastPlayer'
import { loadDepth, saveDepth } from './lib/savedReviews'
import { decodeGame, encodeGame } from './lib/share'

export default function App() {
  const route = useRoute()
  const [toast, setToast] = useState<string | null>(null)
  const dismissToast = useCallback(() => setToast(null), [])
  const { id, game, evaluations, reviewed, status, open, analyze, cancel, clear } =
    useGameReview(setToast)

  // These settings outlive a single review.
  const [depth, setDepth] = useState(() => loadDepth(matchMedia('(pointer: coarse)').matches))
  const [showArrow, setShowArrow] = useState(true)

  /** What the start page shows, also while a review covers it. */
  const [startRoute, setStartRoute] = useState<StartRoute>({ view: 'start' })
  if (route.view !== 'review' && route !== startRoute) setStartRoute(route)

  const link = route.view === 'review' ? route : null
  const data = link?.data

  // The address decides which game is open, so reloading, sharing and going back all work alike.
  const openGame = useEffectEvent((id: string, pgn: string) => open(id, parseGame(pgn), depth))
  useEffect(() => {
    if (!data) return clear()
    let current = true
    decodeGame(data)
      .then((pgn) => current && openGame(data, pgn))
      .catch((error) => {
        if (!current) return
        setToast(error instanceof PgnError ? error.message : 'This game could not be opened.')
        navigate({ view: 'start' })
      })
    return () => {
      current = false
    }
  }, [data, clear])

  function review(pgn: string, side: 'white' | 'black', ply = 0): string | null {
    try {
      parseGame(pgn)
    } catch (error) {
      if (error instanceof PgnError) return error.message
      throw error
    }
    setToast(null)
    void encodeGame(pgn).then((data) => navigate({ view: 'review', data, side, ply }))
    return null
  }

  function changeDepth(depth: number) {
    setDepth(depth)
    saveDepth(depth)
  }

  return (
    <main>
      {/* Stays mounted so the game list is still there when the user comes back. */}
      <StartPage
        hidden={link !== null}
        route={startRoute}
        depth={depth}
        onDepthChange={changeDepth}
        onOpen={review}
      />
      {link && game && id === link.data && (
        <GameReview
          key={id}
          game={game}
          evaluations={evaluations}
          reviewed={reviewed}
          status={status}
          link={link}
          depth={depth}
          showArrow={showArrow}
          onDepthChange={changeDepth}
          onToggleArrow={() => setShowArrow((s) => !s)}
          onAnalyze={() => {
            setToast(null)
            void analyze(id, game, depth)
          }}
          onCancel={cancel}
          onBack={() => goBack(recallPlayer() ?? { view: 'start' })}
          onMoved={replaceAddress}
          onError={setToast}
        />
      )}
      <Toast message={toast} onDismiss={dismissToast} />
    </main>
  )
}
