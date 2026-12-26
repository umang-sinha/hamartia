import { Chess } from 'chess.js'
import { PgnError } from './game'

/** The PGN headers a review uses; the others would only make links longer. */
const HEADERS = [
  'White',
  'Black',
  'WhiteElo',
  'BlackElo',
  'Result',
  'TimeControl',
  'Site',
  'Termination',
  'SetUp',
  'FEN',
]

/** Packs a game that is known to be valid into text short enough for a link. */
export async function encodeGame(pgn: string): Promise<string> {
  const chess = new Chess()
  chess.loadPgn(pgn.replace(/^\uFEFF/, '').trim())
  const headers = chess.getHeaders()
  const lines = HEADERS.filter((name) => !/^[?\s]*$/.test(headers[name] ?? '')).map(
    (name) => `[${name} "${headers[name]}"]`,
  )
  const text = `${lines.join('\n')}\n\n${chess.history().join(' ')}`
  const packed = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'))
  return btoa(String.fromCharCode(...packed))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

/** Turns the text from a link back into a PGN. */
export async function decodeGame(data: string): Promise<string> {
  try {
    const packed = atob(data.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(packed, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw')))
  } catch {
    throw new PgnError('This link is incomplete, so its game cannot be opened.')
  }
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) {
  const stream = new Blob([bytes]).stream().pipeThrough(through)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
