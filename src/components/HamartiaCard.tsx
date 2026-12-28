import { ChevronRight } from 'lucide-react'
import type { Hamartia } from '../engine/hamartia'
import type { EndReason } from '../lib/ending'
import { numberLine, type Game } from '../lib/game'
import { count } from '../lib/usage'

const LEFT_BY: Partial<Record<EndReason, string>> = {
  resignation: 'resigned',
  timeout: 'ran out of time',
  abandonment: 'left the game',
}

const percent = (chance: number) => `${Math.round(chance)}%`

function describe({ white, black, moves, endReason }: Game, hamartia: Hamartia) {
  const { name } = hamartia.player === 'w' ? white : black
  if (hamartia.kind === 'unlost') {
    const how = (endReason && LEFT_BY[endReason]) ?? 'lost'
    return {
      title: 'Not lost by a move',
      detail: `${name} ${how}, winning chance ${percent(hamartia.chance)}`,
    }
  }
  const { before, san } = moves[hamartia.ply - 1]
  const move = numberLine(before, [san])
  if (hamartia.kind === 'slide') {
    return {
      title: 'No single fatal move',
      detail: `${name} slipped away, last chance ${move} (${percent(hamartia.before)})`,
    }
  }
  return {
    title: `Hamartia: ${move}`,
    detail: `${name}, winning chance ${percent(hamartia.before)} → ${percent(hamartia.after)}`,
  }
}

interface Props {
  game: Game
  hamartia: Hamartia
  onSelect: (ply: number) => void
}

/** Says which move lost the game or threw away a win, and opens it. */
export function HamartiaCard({ game, hamartia, onSelect }: Props) {
  const { title, detail } = describe(game, hamartia)
  const style = 'flex w-full items-center gap-3 rounded-lg bg-[#c4532b]/20 px-3 py-2 text-left'
  const content = (
    <>
      <img src="/favicon.svg" alt="" className="size-8 shrink-0" />
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm text-[#d3d4d8]">{detail}</span>
      </span>
    </>
  )
  if (hamartia.kind === 'unlost') {
    return (
      <div className={style} data-testid="hamartia">
        {content}
      </div>
    )
  }
  return (
    <button
      className={`${style} transition-colors hover:bg-[#c4532b]/30`}
      data-testid="hamartia"
      onClick={() => {
        count('hamartia-opened')
        onSelect(hamartia.ply)
      }}
    >
      {content}
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
    </button>
  )
}
