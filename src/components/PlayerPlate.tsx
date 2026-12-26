import type { Player } from '../lib/game'
import type { Material } from '../lib/material'
import { CapturedPieces } from './CapturedPieces'

interface Props {
  player: Player
  color: 'w' | 'b'
  material: Material
}

export function PlayerPlate({ player, color, material }: Props) {
  const lead = color === 'w' ? material.delta : -material.delta
  return (
    <div className="flex h-12 items-center gap-2.5" data-testid={`plate-${color}`}>
      <span
        aria-label={color === 'w' ? 'White' : 'Black'}
        role="img"
        className={`size-7 shrink-0 rounded border ${color === 'w' ? 'border-white bg-white' : 'border-[#5b5854] bg-[#1b1a18]'}`}
      />
      <div className="min-w-0 leading-tight">
        <div className="flex gap-1.5 text-sm">
          <span className="truncate font-semibold">{player.name}</span>
          {player.rating && <span className="text-muted">({player.rating})</span>}
        </div>
        <div className="flex h-6 items-center">
          <CapturedPieces color={color === 'w' ? 'b' : 'w'} pieces={material.captured[color]} />
          {lead > 0 && <span className="ml-1 text-xs font-semibold text-muted">+{lead}</span>}
        </div>
      </div>
    </div>
  )
}
