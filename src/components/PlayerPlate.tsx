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
  const captured = material.captured[color]
  return (
    <div className="flex h-12 items-center gap-2.5" data-testid={`plate-${color}`}>
      <span
        aria-label={color === 'w' ? 'White' : 'Black'}
        role="img"
        className={`size-7 shrink-0 rounded border ${color === 'w' ? 'border-white bg-white' : 'border-[#5a5c63] bg-[#101113]'}`}
      />
      <div className="min-w-0 leading-tight">
        <div className="flex gap-1.5 text-sm">
          <span className="truncate font-semibold">{player.name}</span>
          {player.rating && <span className="text-muted">({player.rating})</span>}
        </div>
        {/* Without captures this row closes, which centers the name. */}
        <div
          className={`flex items-center transition-[height] duration-200 ${captured.length > 0 || lead > 0 ? 'h-6' : 'h-0'}`}
        >
          <CapturedPieces color={color === 'w' ? 'b' : 'w'} pieces={captured} />
          {lead > 0 && <span className="ml-1 text-xs font-semibold text-muted">+{lead}</span>}
        </div>
      </div>
    </div>
  )
}
