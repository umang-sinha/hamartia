# Hamartia

<img src="public/favicon.svg" width="96" alt="Logo: a Greek tragedy mask wearing a chess king's cross">

Free chess game review in your browser. Load a game from Chess.com or Lichess, or paste a
PGN, and Stockfish rates every move on your own device. No account, and nothing is uploaded.

**Try it at [hamartia.umangsinha.in](https://hamartia.umangsinha.in)**

![A reviewed game. White's bishop move is marked as a blunder, an arrow shows the better move, and a panel shows both players' accuracy, a graph of who was ahead, and the list of moves.](docs/screenshot.png)

*Game 23 of the 1892 World Championship. Chigorin is a piece up, moves the bishop that
guards h2, and loses the match.*

## What it does

- **Finds your games.** Enter a Chess.com or Lichess username and pick a game, or paste a
  PGN from any site. Your username is remembered on your device for the next visit.
- **Names the move that lost the game**, or tells you when no single move did.
- **Finds your patterns.** Reviews your last 20 games together and reports habits that
  clearly stand out, such as letting won games slip or losing your way in time trouble.
- **Rates every move**, from best to blunder, and shows what to play instead.
- **Sums up the game** with an accuracy score for each player and a graph of who was ahead.
- **Lets you try other moves.** Drag a piece in any position to see what Stockfish thinks.
- **Shows how it ended**, with a badge on the king that was mated, resigned, ran out of time
  or left.
- **Shares a review with a link.** The link holds the whole game, in the part of the address
  that browsers do not send to any server.

Arrow keys step through the game, and <kbd>F</kbd> flips the board. Only standard chess is
supported, not variants such as Chess960.

## How moves are rated

Stockfish scores the position before and after each move. Each score is turned into a
chance of winning, from 0 to 100%. The rating depends on how much of that chance the move
gave away:

| Rating | Winning chance lost |
| --- | --- |
| Best | up to 1.5 points, or the move is Stockfish's own choice |
| Excellent | up to 3.5 |
| Good | up to 6.5 |
| Inaccuracy | up to 12 |
| Mistake | up to 22 |
| Blunder | more than 22 |

The hamartia is the last mistake or blunder the loser made while still in the game, meaning
with a winning chance of at least 40%. Some games have none: the loser slipped away in small
steps, or ran out of time in a good position.

Winning chance and move accuracy use the
[formulas Lichess publishes](https://lichess.org/page/accuracy). A player's accuracy is
the average over their moves. Chess.com has its own method, so its numbers will differ.

## Run it yourself

You need an LTS version of [Node.js](https://nodejs.org), 22.12 or newer.

```sh
git clone https://github.com/umang-sinha/hamartia.git
cd hamartia
npm install
npm run dev
```

Then open <http://localhost:5173>.

`npm test` runs the unit tests. `npm run test:e2e` tries the finished site in Google Chrome,
which must be installed, with made-up games. `npm run build` writes the finished site to
`dist/`, which any static host can serve from the root of a domain. Every push to `main` is tested and
published to GitHub Pages by [`deploy.yml`](.github/workflows/deploy.yml).

## Code

- `src/api/`: the public APIs of Chess.com and Lichess
- `src/engine/`: Stockfish worker, analysis of whole games, move ratings, patterns
- `src/lib/`: PGN parsing, links, opening names, game endings, time controls
- `src/hooks/`, `src/components/`: user interface

The engine is the "lite" single-threaded build of Stockfish 19. It is a 2 MB download and
needs no special server headers. `npm install` copies it to `public/stockfish/`. Up to four
engines share the work on a game. Phones start with the "Fast" analysis depth, computers
with "Balanced".

Issues and pull requests are welcome. GitHub runs all tests on every pull request.

## Why "Hamartia"?

In a Greek tragedy, *hamartia* (ἁμαρτία, "ha-mar-TEE-a") is the mistake that brings the
hero down. The word comes from a verb meaning "to miss the mark", and Aristotle uses it in
his *Poetics*. Chess games often follow the same plot: a decent position, one bad move, a
fallen king. This app finds that move.

The logo is a tragedy mask wearing a king's cross.

## License

Hamartia is free software under the [GNU General Public License v3.0](LICENSE). It includes
[Stockfish.js](https://github.com/nmrugg/stockfish.js), a browser build of
[Stockfish](https://stockfishchess.org) under the same license. Opening names come from the
public-domain [chess-openings](https://github.com/lichess-org/chess-openings) list. The chess
pieces are Merida by Armando Hernandez Marroquin, under the GPL v2 or later.

Not affiliated with Chess.com or Lichess.
