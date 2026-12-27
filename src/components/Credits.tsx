const link = 'underline underline-offset-2 hover:text-ink'

/** Where the source code is, for this app and for the engine it ships. */
export function Credits() {
  return (
    <footer className="px-2 pb-2 text-center text-xs text-balance text-muted">
      Free software under GPL-3.0:{' '}
      <a className={link} href="https://github.com/umang-sinha/hamartia">
        source code
      </a>
      . Analysis by{' '}
      <a className={link} href="https://github.com/nmrugg/stockfish.js">
        Stockfish
      </a>
      , on your own device. Visits and features used are{' '}
      <a className={link} href="https://github.com/umang-sinha/hamartia#privacy">
        counted
      </a>{' '}
      without cookies, names or games. Not affiliated with Chess.com or Lichess.
    </footer>
  )
}
