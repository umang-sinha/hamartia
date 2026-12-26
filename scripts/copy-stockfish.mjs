// Copies the single-threaded lite Stockfish build into /public so it is served
// as a plain static file (never bundled) and needs no COOP/COEP headers.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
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
// The GPL asks for directions to the exact source code next to the engine files.
const { version } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'))
writeFileSync(
  join(out, 'SOURCE.txt'),
  `${script} from Stockfish.js ${version}, unmodified.\nSource code: https://github.com/nmrugg/stockfish.js/tree/v${version}\n`,
)
console.log(`Copied ${script} to public/stockfish/`)
