# Hamartia

<img src="public/favicon.svg" width="96" alt="Logo: a Greek tragedy mask wearing a chess king's cross">

Free chess game review in your browser. Load a game from Chess.com or Lichess, or paste a
PGN, and Stockfish rates every move on your own device. No account, and your games are never
uploaded.

**Try it at [hamartia.umangsinha.in](https://hamartia.umangsinha.in)**

![A reviewed game. White's rook move is marked as a blunder, an arrow shows the better move, and a panel shows both players' accuracy, a graph of who was ahead, and the list of moves.](docs/screenshot.png)

*The last game of the 2024 World Championship. Ding Liren is heading for a draw, offers a
rook trade, and loses the title to Gukesh.*

## What it does

- **Finds your games.** Enter a Chess.com or Lichess username and pick a game, or paste a
  PGN from any site.
- **Names the move that lost the game**, or tells you when no single move did.
- **Rates every move**, from brilliant to blunder, and shows what to play instead. When the reason
  is clear, such as a fork or an undefended piece, it says that too.
- **Finds your patterns** across your latest games, such as letting won games slip.
- **Lets you try other moves.** Drag a piece in any position to see what Stockfish thinks.
- **Shares a review with a link.**
- **Installs like an app** on a phone or computer, and reviews pasted games offline.

Only standard chess is supported, not variants such as Chess960.

## How moves are rated

Stockfish scores the position before and after each move. Each score is turned into a
chance of winning, from 0 to 100%. The rating depends on how much of that chance the move
gave away:

| Rating | Winning chance lost |
| --- | --- |
| Best | none: the move is Stockfish's own choice, or a checkmate just as fast |
| Excellent | up to 3.5 points |
| Good | up to 6.5 |
| Inaccuracy | up to 12 |
| Mistake | up to 22 |
| Blunder | more than 22 |

Two kinds of moves rise above that:

- **Great** is the only good move: Stockfish's choice where any other move would have been a
  mistake. Obvious ones, such as taking back a piece, stay Best.
- **Brilliant** gives up a piece, and is still the best move or within 1.5 points of it. It
  does not count when the game was as good as won without it.

The hamartia is the last mistake or blunder the loser made while still in the game, meaning
with a winning chance of at least 40%. Some games have none: the loser slipped away in small
steps, or ran out of time in a good position. In a draw, it is the last mistake or blunder
that threw away a winning position, meaning a chance of at least 80%.

Winning chance and move accuracy use the
[formulas Lichess publishes](https://lichess.org/page/accuracy). A player's accuracy is
the average over their moves. Chess.com has its own method, so its numbers will differ.

## Why "Hamartia"?

In a Greek tragedy, *hamartia* (ἁμαρτία, "ha-mar-TEE-a") is the mistake that brings the
hero down. The word comes from a verb meaning "to miss the mark", and Aristotle uses it in
his *Poetics*. Chess games often follow the same plot: a decent position, one bad move, a
fallen king. This app finds that move.

The logo is a tragedy mask wearing a king's cross.

## Privacy

The live site uses [GoatCounter](https://www.goatcounter.com) to count visits and which
features get used, such as "a review finished". It sets no cookies, and usernames and games are
never part of what is counted. [`usage.ts`](src/lib/usage.ts) lists everything that is. Copies
you run yourself count nothing.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
git clone https://github.com/umang-sinha/hamartia.git
cd hamartia
npm install
npm run dev
```

Then open <http://localhost:5173>.

Issues and pull requests are welcome. `npm test` runs the unit tests, and `npm run test:e2e`
the browser tests, which need Google Chrome.

## License

Hamartia is free software under the [GNU General Public License v3.0](LICENSE). It includes
[Stockfish.js](https://github.com/nmrugg/stockfish.js), a browser build of
[Stockfish](https://stockfishchess.org) under the same license. Opening names come from the
public-domain [chess-openings](https://github.com/lichess-org/chess-openings) list. The chess
pieces are Merida by Armando Hernandez Marroquin, under the GPL v2 or later. The sounds
are made from public-domain recordings: [chess pieces](https://freesound.org/s/733927/) by
JJTaynos, a [bell](https://freesound.org/s/452379/) by steffcaffrey and a
[gong](https://freesound.org/s/369428/) by cabled_mess.

Not affiliated with Chess.com or Lichess.
