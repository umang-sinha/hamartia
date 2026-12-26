import type { PlayerSummary } from '../engine/classifier'
import type { Game } from '../lib/game'

interface Props {
  game: Game
  white: PlayerSummary
  black: PlayerSummary
}

const format = (accuracy: number | null) => (accuracy === null ? '–' : `${accuracy.toFixed(1)}%`)

export function AccuracyHeader({ game, white, black }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2" data-testid="accuracy">
      <div className="min-w-0 rounded-lg border border-[#f1f0ee] bg-[#f1f0ee] px-3 py-2 text-[#262421]">
        <div className="truncate text-xs">{game.white.name}</div>
        <div className="text-2xl font-extrabold">{format(white.accuracy)}</div>
        <div className="text-xs">White accuracy</div>
      </div>
      <div className="min-w-0 rounded-lg border border-line bg-[#1b1a18] px-3 py-2">
        <div className="truncate text-xs">{game.black.name}</div>
        <div className="text-2xl font-extrabold">{format(black.accuracy)}</div>
        <div className="text-xs">Black accuracy</div>
      </div>
    </div>
  )
}
