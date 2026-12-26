/** Opening names by position. */
export type OpeningBook = Record<string, string>

let book: Promise<OpeningBook> | null = null

/** Loads the opening names once, when the first game is opened. */
export function loadOpenings(): Promise<OpeningBook> {
  book ??= fetch(`${import.meta.env.BASE_URL}openings.json`).then((response) => {
    if (!response.ok) throw new Error('The opening names could not be loaded.')
    return response.json()
  })
  book.catch(() => (book = null))
  return book
}

/** Names the last position of a game that has a name, however the moves were ordered. */
export function nameOpening(fens: string[], openings: OpeningBook): string | null {
  const known = fens.map(positionKey).findLast((key) => Object.hasOwn(openings, key))
  return known ? openings[known] : null
}

/** A FEN without its move counters; `scripts/build-openings.mjs` writes the same keys. */
const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
