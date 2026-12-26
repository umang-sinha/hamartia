# Hamartia

<img src="public/favicon.svg" width="96" alt="Logo: a Greek tragedy mask wearing a chess king's cross">

Chess game review that runs entirely in your browser. Import a game by
Chess.com username or PGN; a local Stockfish build evaluates every position.

## Why "Hamartia"?

In a Greek tragedy, *hamartia* (ἁμαρτία, "ha-mar-TEE-a") is the mistake that brings the
hero down. The word comes from a verb meaning "to miss the mark", and Aristotle uses it in
his *Poetics*. Chess games often follow the same plot: a decent position, one bad move, a
fallen king. This app finds that move.

The logo is a tragedy mask wearing a king's cross.

## Run it

```sh
npm install      # also copies Stockfish into public/stockfish/
npm run dev
npm test
npm run build
```

## Code

- `src/api/chessCom.ts`: Chess.com public API
- `src/engine/`: worker controller, UCI parsing, analysis loop, move classification
- `src/lib/`: PGN parsing, game endings, time controls and material count
- `src/hooks/`, `src/components/`: UI

The engine is the single-threaded lite build, so no COOP/COEP headers are needed.
It is loaded from `/stockfish/stockfish.js`, so the app must be served from the
domain root. Stockfish is GPL-3.0; its licence is copied next to the engine files.
