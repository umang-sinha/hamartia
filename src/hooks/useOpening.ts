import { useEffect, useMemo, useState } from 'react'
import type { Game } from '../lib/game'
import { loadOpenings, nameOpening, type OpeningBook } from '../lib/openings'

/** The name of a game's opening; null until the names are loaded, or when it has none. */
export function useOpening(game: Game): string | null {
  const [book, setBook] = useState<OpeningBook | null>(null)

  useEffect(() => {
    let current = true
    loadOpenings().then(
      (loaded) => current && setBook(loaded),
      () => {}, // A review is complete enough without the name.
    )
    return () => {
      current = false
    }
  }, [])

  return useMemo(() => book && nameOpening(game.fens, book), [game, book])
}
