import { describe, expect, it } from 'vitest'
import openings from '../../public/openings.json?raw'
import { parseGame } from './game'
import { nameOpening } from './openings'

const book = JSON.parse(openings)
const name = (pgn: string) => nameOpening(parseGame(pgn).fens, book)

describe('nameOpening', () => {
  it('names the last known position of a game', () => {
    expect(name('1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. h4 *')).toBe(
      'Sicilian Defense: Najdorf Variation',
    )
  })

  it('recognizes an opening reached by another move order', () => {
    expect(name('1. Nf3 d5 2. d4 *')).toBe("Queen's Pawn Game: Zukertort Variation")
  })

  it('knows nothing about games that start elsewhere', () => {
    expect(name('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 *')).toBeNull()
  })
})
