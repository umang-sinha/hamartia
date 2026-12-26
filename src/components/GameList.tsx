import { useState } from 'react'
import { endReason, type ChessComGame, type ChessComPlayer } from '../api/chessCom'
import { formatTimeControl } from '../lib/timeControl'

const PAGE = 50

interface Props {
  games: ChessComGame[]
  username: string
  onSelect: (game: ChessComGame) => void
}

export function GameList({ games, username, onSelect }: Props) {
  const [shown, setShown] = useState(PAGE)
  return (
    <ul className="-mx-2 -mb-4 min-h-0 flex-1 overflow-y-auto pb-2 sm:-mb-5" data-testid="game-list">
      {games.slice(0, shown).map((game) => (
        <li key={game.url}>
          <button
            onClick={() => onSelect(game)}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[#3c3a37]"
          >
            <Outcome game={game} username={username} />
            <span className="min-w-0 flex-1 text-sm">
              <PlayerLine player={game.white} color="w" />
              <PlayerLine player={game.black} color="b" />
              <span className="block truncate text-xs text-muted first-letter:uppercase">
                {endReason(game)}
              </span>
            </span>
            <span className="shrink-0 text-right text-xs leading-5 text-muted">
              <span className="block">
                {formatTimeControl(game.time_control)} <span className="capitalize">{game.time_class}</span>
              </span>
              <span className="block">
                {new Date(game.end_time * 1000).toLocaleDateString('en', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </span>
          </button>
        </li>
      ))}
      {shown < games.length && (
        <li className="p-2">
          <button className="btn-secondary w-full text-sm" onClick={() => setShown(shown + PAGE)}>
            Show more ({games.length - shown} left)
          </button>
        </li>
      )}
    </ul>
  )
}

function PlayerLine({ player, color }: { player: ChessComPlayer; color: 'w' | 'b' }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        role="img"
        aria-label={color === 'w' ? 'White' : 'Black'}
        className={`size-2.5 shrink-0 rounded-xs border ${color === 'w' ? 'border-white bg-white' : 'border-[#77736e] bg-[#1b1a18]'}`}
      />
      <span className={`truncate ${player.result === 'win' ? 'font-semibold' : ''}`}>
        {player.username}
      </span>
      <span className="text-muted">({player.rating})</span>
    </span>
  )
}

function Outcome({ game, username }: { game: ChessComGame; username: string }) {
  const isBlack = game.black.username.toLowerCase() === username
  const [own, other] = isBlack ? [game.black, game.white] : [game.white, game.black]
  const [outcome, style] =
    own.result === 'win'
      ? ['Won', 'bg-cta text-[#1b2610]']
      : other.result === 'win'
        ? ['Lost', 'bg-[#fa412d]/20 text-[#ff9d92]']
        : ['Draw', 'bg-[#4a4743] text-ink']
  const score =
    game.white.result === 'win' ? '1-0' : game.black.result === 'win' ? '0-1' : '½-½'
  return (
    <span className={`w-11 shrink-0 rounded py-1 text-center text-xs font-bold ${style}`}>
      <span className="block">{outcome}</span>
      <span className="block font-medium opacity-80">{score}</span>
    </span>
  )
}
