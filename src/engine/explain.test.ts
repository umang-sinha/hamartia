import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { parseGame } from '../lib/game'
import { reviewMove } from './classifier'
import { explainError } from './explain'
import type { Score } from './score'

const cp = (cp: number): Score => ({ kind: 'cp', cp })
const mate = (moves: number): Score => ({ kind: 'mate', moves, winner: moves > 0 ? 'w' : 'b' })

/** Explains `played` in `fen`, given the engine's lines (in SAN) with and without it. */
function explain(
  fen: string,
  played: string,
  [best, before]: [string, Score],
  [reply, after]: [string, Score],
) {
  const uci = (from: string, line: string) => {
    const chess = new Chess(from)
    return line.split(' ').filter(Boolean).map((san) => chess.move(san).lan)
  }
  const [move] = parseGame(`[SetUp "1"]\n[FEN "${fen}"]\n\n${numbered(fen, played)} *`).moves
  const evaluation = (from: string, line: string, score: Score) => {
    const pv = uci(from, line)
    return { score, pv, bestMove: pv[0] ?? null, depth: 15 }
  }
  return explainError(
    reviewMove(move, evaluation(move.before, best, before), evaluation(move.after, reply, after)),
  )
}
const numbered = (fen: string, san: string) => (fen.split(' ')[1] === 'w' ? `1. ${san}` : `1... ${san}`)

describe('explainError', () => {
  it('sees an allowed checkmate', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'
    expect(explain(fen, 'Nf6', ['g6', cp(20)], ['Qxf7#', mate(1)])).toBe('Allows checkmate: Qxf7#.')
    expect(explain(fen, 'a6', ['g6', cp(20)], ['Qxf7#', mate(3)])).toBe(
      'Allows checkmate in 3, starting with Qxf7#.',
    )
  })

  it('sees a missed checkmate', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'
    expect(explain(fen, 'h3', ['Ra8#', mate(1)], ['h6', cp(900)])).toBeNull() // Still winning easily.
    expect(explain(fen, 'h3', ['Ra8#', mate(1)], ['h6', cp(100)])).toBe('Misses checkmate: Ra8#.')
  })

  it('sees a stalemate', () => {
    expect(
      explain('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'Qg6', ['Kf7', mate(2)], ['', cp(0)]),
    ).toBe('Stalemate: a won game ends in a draw.')
  })

  it('sees a piece left undefended', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1'
    // The knight on e5 can be taken, and got a pawn for it.
    expect(explain(fen, 'Nxe5', ['Bb5 a6 Ba4', cp(30)], ['Nxe5 d4 Ng6', cp(-250)])).toBe(
      'Loses a knight for a pawn, starting with Nxe5.',
    )
    expect(explain(fen, 'Ng5', ['Bb5 a6 Ba4', cp(30)], ['Qxg5 d4 Qg6', cp(-450)])).toBe(
      'Puts the knight where Qxg5 takes it.',
    )
    const loose = '4k3/8/8/3q4/8/3N4/3K1PPP/8 w - - 0 1'
    expect(explain(loose, 'Ke2', ['Kc3 Ke7', cp(-300)], ['Qg5 g3 Ke7', cp(-600)])).toBeNull()
    expect(
      explain('4k3/8/8/3q4/8/3N4/3K1PPP/8 w - - 0 1', 'Ke1', ['Ke3 Ke7', cp(-100)], ['Qxd3 g3 Ke7', cp(-900)]),
    ).toBe('Leaves the knight on d3 undefended: Qxd3.')
  })

  it('sees a fork', () => {
    const fen = 'r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/4K3 b - - 0 1'
    expect(
      explain(fen, 'h6', ['Kd7 Kd2', cp(-150)], ['Nc7+ Kd7 Nxa8 b6 Kd2', cp(500)]),
    ).toBe('Allows Nc7+, which attacks the king and the rook at once.')
  })

  it('does not blame a move for a loss that nothing could prevent', () => {
    const fen = 'r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/4K3 b - - 0 1'
    expect(
      explain(fen, 'h6', ['g6 Nc7+ Kd7 Nxa8 b6 Kd2', cp(100)], ['Nc7+ Kd7 Nxa8 b6 Kd2', cp(500)]),
    ).toBeNull()
  })

  it('does not count a trade that is still going on', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 1'
    expect(explain(fen, 'h6', ['Nf6 O-O', cp(0)], ['Bxc6', cp(150)])).toBeNull()
    expect(explain(fen, 'h6', ['Nf6 O-O', cp(0)], ['Bxc6 dxc6 d3', cp(150)])).toBeNull()
  })

  it('sees a missed capture', () => {
    const fen = '4k3/ppp5/8/4n3/8/8/PPP5/R3K3 w Q - 0 1'
    const open = '4k3/ppp5/8/4n3/8/8/PPP5/4K2R w - - 0 1'
    expect(explain(open, 'c3', ['Rh8+ Ke7 Rh5 Kd6 Rxe5 Kxe5', cp(300)], ['Kd7 b3', cp(90)])).toBeNull()
    expect(
      explain('4k3/ppp5/8/4n3/8/8/PPP5/K3R3 w - - 0 1', 'c3', ['Rxe5+ Kd7 b3', cp(500)], ['Kd7 b3', cp(90)]),
    ).toBe('Misses Rxe5+, which wins a knight.')
    expect(explain(fen, 'c3', ['O-O-O Ke7', cp(200)], ['Kd7 b3', cp(20)])).toBeNull()
  })

  it('sees promotion, allowed and missed', () => {
    expect(
      explain('8/4k3/8/8/8/1p6/8/3K4 w - - 0 1', 'Ke2', ['Kc1 Kd6 Kb2', cp(0)], ['b2 Kd3 b1=Q+ Kd4 Qb5', cp(-900)]),
    ).toBe('Lets a pawn promote, starting with b2.')
    expect(
      explain('8/4P1k1/8/8/8/8/8/3K4 w - - 0 1', 'Ke2', ['e8=Q Kf6 Kd2', cp(900)], ['Kf7 Kd3 Kxe7', cp(0)]),
    ).toBe('Misses promoting a pawn: e8=Q.')
  })

  it('leaves out checkmates too far away to see', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'
    expect(explain(fen, 'h3', ['Rb1 h6', mate(9)], ['h6', cp(100)])).toBeNull()
  })

  it('does not name material that the evaluation does not confirm', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1'
    expect(explain(fen, 'Ng5', ['Bb5 a6 Ba4', cp(30)], ['Qxg5 d4 Qg6', cp(-90)])).toBeNull()
  })

  it('does not put a collapse down to two pawns', () => {
    const fen = '4k3/8/8/2p5/1P6/P7/4r3/7K w - - 0 1'
    const best: [string, Score] = ['bxc5 Re5', cp(0)]
    expect(explain(fen, 'Kg1', best, ['cxb4 Kh1 bxa3 Kg1 Rb2', cp(-250)])).toBe(
      'Loses two pawns, starting with cxb4.',
    )
    expect(explain(fen, 'Kg1', best, ['cxb4 Kh1 bxa3 Kg1 Rb2', cp(-900)])).toBeNull()
  })

  it('says "a piece" when others like it were traded on the way', () => {
    const fen = '4k3/3p4/2n5/1B6/8/8/r2N4/4K3 b - - 0 1'
    expect(
      explain(fen, 'Kf8', ['Rxd2 Bxc6 dxc6 Kf1', cp(-600)], ['Bxc6 dxc6 Nb3', cp(0)]),
    ).toBe('Misses Rxd2, which wins a piece.')
  })

  it('does not call a capture missed when the move made the same one', () => {
    const fen = '4k3/5p2/4N3/8/2n5/8/4R3/4K3 b - - 0 1'
    expect(explain(fen, 'Kd7', ['fxe6 Kf2', cp(0)], ['Kf2 Kc6', cp(300)])).toBe(
      'Misses fxe6, which wins a knight.',
    )
    // Both captures are possible here, but the knight on e6 is then lost.
    const both = '4k3/5pn1/4N3/8/8/8/4R3/4K3 b - - 0 1'
    expect(
      explain(both, 'Nxe6', ['fxe6 Kf2', cp(-300)], ['Rxe6+ Kd7 Re3', cp(300)]),
    ).toBeNull()
  })

  it('says nothing about good moves', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1'
    expect(explain(fen, 'Bb5', ['Bb5 a6', cp(30)], ['a6 Ba4', cp(30)])).toBeNull()
  })
})
