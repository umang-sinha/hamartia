import { describe, expect, it } from 'vitest'
import { parseGame, PgnError } from './game'
import { decodeGame, encodeGame } from './share'

const roundTrip = async (pgn: string) => parseGame(await decodeGame(await encodeGame(pgn)))

describe('games in links', () => {
  it('keeps everything a review shows', async () => {
    const pgn = `[Event "Live Chess"]
[Site "Chess.com"]
[White "Ann"]
[Black "Bo"]
[Result "0-1"]
[WhiteElo "1500"]
[BlackElo "1487"]
[TimeControl "180+2"]
[Termination "Bo won on time"]
[Link "https://www.chess.com/game/live/1"]

1. e4 {[%clk 0:02:59]} 1... c5 {[%clk 0:02:58]} 2. Nf3 (2. Nc3 Nc6) 2... d6 0-1`
    const data = await encodeGame(pgn)
    expect(data).toMatch(/^[\w-]+$/)
    expect(data.length).toBeLessThan(200)

    const before = parseGame(pgn)
    const after = await roundTrip(pgn)
    // Clock times are the one thing left out: no review shows them.
    const withoutClock = before.moves.map((m) => ({ ...m, clockLeft: null }))
    expect(after).toEqual({ ...before, moves: withoutClock })
  })

  it('keeps a custom starting position and unusual names', async () => {
    const pgn =
      '[White "Müller 王"]\n[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4p3/K7 b - - 0 40"]\n\n40... e1=Q+ *'
    const game = await roundTrip(pgn)
    expect(game.white.name).toContain('Müller')
    expect(game.white.name).toContain('王')
    expect(game.moves[0]).toMatchObject({ san: 'e1=Q+', moveNumber: 40, color: 'b' })
  })

  it('gives the same link for the same game', async () => {
    expect(await encodeGame('1. e4 e5 *')).toBe(await encodeGame('1. e4 {good} e5 *'))
  })

  it.each(['abc', 'AAAA', '!!', ''])('refuses broken data "%s"', async (data) => {
    await expect(decodeGame(data)).rejects.toThrow(PgnError)
  })
})
