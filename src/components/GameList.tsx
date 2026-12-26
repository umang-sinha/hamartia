import { useState } from 'react'
import { sideOf, type OnlineGame, type OnlinePlayer } from '../api/onlineGame'
import { formatTimeControl } from '../lib/timeControl'

const PAGE = 50

interface Props {
  games: OnlineGame[]
  username: string
  loading: boolean
  onSelect: (game: OnlineGame) => void
  /** Missing when all games are here. */
  onLoadOlder?: () => void
}

export function GameList({ games, username, loading, onSelect, onLoadOlder }: Props) {
  const [shown, setShown] = useState(PAGE)

  function showMore() {
    if (shown >= games.length) onLoadOlder?.()
    setShown(Math.min(shown, games.length) + PAGE)
  }

  return (
    <ul className="-mx-2 -mb-4 min-h-0 flex-1 overflow-y-auto pb-2 sm:-mb-5" data-testid="game-list">
      {games.slice(0, shown).map((game) => (
        <li key={game.url}>
          <button
            onClick={() => onSelect(game)}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left -outline-offset-2 transition-colors hover:bg-[#323338]"
          >
            <Outcome game={game} username={username} />
            <span className="min-w-0 flex-1 text-sm">
              <PlayerLine player={game.white} color="w" won={game.result === '1-0'} />
              <PlayerLine player={game.black} color="b" won={game.result === '0-1'} />
              <span className="block truncate text-xs text-muted first-letter:uppercase">
                {game.endReason}
              </span>
            </span>
            <span className="shrink-0 text-right text-xs leading-5 text-muted">
              <span className="block">
                {game.timeControl && formatTimeControl(game.timeControl)}{' '}
                <span className="capitalize">{game.speed}</span>
              </span>
              <span className="block">
                {new Date(game.endedAt).toLocaleDateString('en', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </span>
          </button>
        </li>
      ))}
      {(shown < games.length || onLoadOlder) && (
        <li className="p-2">
          <button className="btn-secondary w-full text-sm" disabled={loading} onClick={showMore}>
            {shown < games.length
              ? `Show more (${games.length - shown} left)`
              : loading
                ? 'Loading…'
                : 'Load older games'}
          </button>
        </li>
      )}
    </ul>
  )
}

interface PlayerLineProps {
  player: OnlinePlayer
  color: 'w' | 'b'
  won: boolean
}

function PlayerLine({ player, color, won }: PlayerLineProps) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        role="img"
        aria-label={color === 'w' ? 'White' : 'Black'}
        className={`size-2.5 shrink-0 rounded-xs border ${color === 'w' ? 'border-white bg-white' : 'border-[#75777e] bg-[#101113]'}`}
      />
      <span className={`truncate ${won ? 'font-semibold' : ''}`}>{player.name}</span>
      {player.rating !== null && <span className="text-muted">({player.rating})</span>}
    </span>
  )
}

function Outcome({ game, username }: { game: OnlineGame; username: string }) {
  const win = sideOf(game, username) === 'w' ? '1-0' : '0-1'
  const [outcome, style] =
    game.result === win
      ? ['Won', 'bg-best text-[#08201a]']
      : game.result === '1/2-1/2'
        ? ['Draw', 'bg-[#42444a] text-ink']
        : ['Lost', 'bg-[#fa412d]/20 text-[#ff9d92]']
  return (
    <span className={`w-11 shrink-0 rounded py-1 text-center text-xs font-bold ${style}`}>
      <span className="block">{outcome}</span>
      <span className="block font-medium opacity-80">{game.result.replaceAll('1/2', '½')}</span>
    </span>
  )
}
