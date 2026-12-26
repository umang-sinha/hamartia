// Copies the single-threaded lite Stockfish build into /public so it is served
// as a plain static file (never bundled) and needs no COOP/COEP headers.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = join(root, 'node_modules', 'stockfish')
const out = join(root, 'public', 'stockfish')

const script = readdirSync(join(pkg, 'bin')).find((f) => /^stockfish-.*lite-single\.js$/.test(f))
if (!script) throw new Error('No lite single-threaded Stockfish build found in node_modules/stockfish/bin')

mkdirSync(out, { recursive: true })
// The script finds its WASM by swapping .js for .wasm in its own URL, so the names must match.
copyFileSync(join(pkg, 'bin', script), join(out, 'stockfish.js'))
copyFileSync(join(pkg, 'bin', script.replace(/\.js$/, '.wasm')), join(out, 'stockfish.wasm'))
copyFileSync(join(pkg, 'Copying.txt'), join(out, 'COPYING.txt'))
console.log(`Copied ${script} to public/stockfish/`)
