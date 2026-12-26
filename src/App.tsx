import { useCallback, useState } from 'react'
import { GameReview } from './components/GameReview'
import { StartPage } from './components/StartPage'
import { Toast } from './components/Toast'
import { DEFAULT_DEPTH } from './engine/analyzer'
import { useGameReview } from './hooks/useGameReview'
import { parseGame, PgnError } from './lib/game'

export default function App() {
  const [toast, setToast] = useState<string | null>(null)
  const dismissToast = useCallback(() => setToast(null), [])
  const { game, evaluations, reviewed, status, analyze, cancel, clear } = useGameReview(setToast)

  // These settings outlive a single review.
  const [depth, setDepth] = useState<number>(DEFAULT_DEPTH)
  const [showArrow, setShowArrow] = useState(true)
  const [side, setSide] = useState<'white' | 'black'>('white')

  function load(pgn: string, side: 'white' | 'black'): string | null {
    try {
      const parsed = parseGame(pgn)
      setSide(side)
      setToast(null)
      void analyze(parsed, depth)
      return null
    } catch (error) {
      if (error instanceof PgnError) return error.message
      throw error
    }
  }

  return (
    <main>
      {/* Stays mounted so the game list is still there when the user comes back. */}
      <StartPage hidden={game !== null} depth={depth} onDepthChange={setDepth} onLoad={load} />
      {game && (
        <GameReview
          game={game}
          evaluations={evaluations}
          reviewed={reviewed}
          status={status}
          side={side}
          depth={depth}
          showArrow={showArrow}
          onDepthChange={setDepth}
          onToggleArrow={() => setShowArrow((s) => !s)}
          onAnalyze={() => {
            setToast(null)
            void analyze(game, depth)
          }}
          onCancel={cancel}
          onBack={clear}
          onError={setToast}
        />
      )}
      <Toast message={toast} onDismiss={dismissToast} />
    </main>
  )
}
