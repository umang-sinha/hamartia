// Builds public/openings.json from the public-domain list at
// https://github.com/lichess-org/chess-openings. Only needed to update that list:
// change the version below, then run `node scripts/build-openings.mjs`.
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const VERSION = '48a8c0e733facfdc9a3723fe882e51ec28014074'
const SOURCE = `https://raw.githubusercontent.com/lichess-org/chess-openings/${VERSION}`

const lines = []
for (const volume of ['a', 'b', 'c', 'd', 'e']) {
  const response = await fetch(`${SOURCE}/${volume}.tsv`)
  if (!response.ok) throw new Error(`${response.url} returned ${response.status}`)
  const [, ...rows] = (await response.text()).trim().split('\n')
  for (const row of rows) {
    const [, name, pgn] = row.split('\t')
    const chess = new Chess()
    chess.loadPgn(pgn)
    const position = chess.fen().split(' ').slice(0, 4).join(' ')
    lines.push(`${JSON.stringify(position)}: ${JSON.stringify(name)}`)
  }
}

const target = new URL('../public/openings.json', import.meta.url)
writeFileSync(target, `{\n${lines.join(',\n')}\n}\n`)
console.log(`Wrote ${lines.length} openings.`)
