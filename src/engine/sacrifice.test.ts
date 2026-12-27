import { describe, expect, it } from 'vitest'
import { parseGame } from '../lib/game'
import { isObvious, sacrificed } from './sacrifice'

/** The last move of a game. */
const last = (pgn: string) => parseGame(pgn).moves.at(-1)!
const from = (fen: string, move: string) => last(`[SetUp "1"]\n[FEN "${fen}"]\n\n${move} *`)

describe('sacrificed', () => {
  it('sees a queen left to be taken', () => {
    expect(sacrificed(last('1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5'))).toBe('q')
  })

  it('sees a bishop given for a pawn', () => {
    const greek = 'rnbq1rk1/pppnbppp/4p3/3pP3/3P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1'
    expect(sacrificed(from(greek, '1. Bxh7+'))).toBe('b')
  })

  it('sees a threatened queen left where it is, as Fischer did at thirteen', () => {
    const fischer =
      '1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6'
    expect(sacrificed(last(fischer))).toBe('q')
  })

  it('sees a knight given for two pawns', () => {
    const opera =
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5'
    expect(sacrificed(last(opera))).toBe('n')
  })

  it('does not count a queen trade that costs a pawn', () => {
    const queens = '5b1r/2Qr1k1p/p2p1pp1/1q6/8/2P5/PPP2PPP/R1B2RK1 w - - 1 17'
    expect(sacrificed(from(queens, '1. c4'))).toBeNull()
  })

  it('does not count a new queen that is taken at once', () => {
    expect(sacrificed(from('4k3/8/8/8/8/6K1/5p2/R7 b - - 0 1', '1... f1=Q'))).toBeNull()
  })

  it('does not count a rook lost to a check that attacks it too', () => {
    // The knight on c2 attacks the king on a1 and the rook on e1.
    expect(sacrificed(from('4k3/8/8/8/8/8/2n5/K3R1r1 w - - 0 1', '1. Kb2'))).toBeNull()
  })

  it.each([
    ['a trade', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6'],
    ['a pawn', '1. e4 e5 2. f4'],
    ['a quiet move', '1. e4 e5 2. Nf3'],
    ['a queen trade', '1. e4 e5 2. d4 exd4 3. Qxd4 Qf6 4. Qe3 Qe7 5. Nc3 Nf6 6. Bd2 d5'],
  ])('does not count %s', (_, pgn) => expect(sacrificed(last(pgn))).toBeNull())

  it('does not count a piece that was already lost', () => {
    // The knight on a8 is trapped and attacked, whatever White plays.
    expect(sacrificed(from('N2k4/pb6/8/8/8/8/6PP/6K1 w - - 0 1', '1. h3'))).toBeNull()
  })

  it('does not count a piece that is won back at once', () => {
    // After Bxf5, Rxd8+ takes the queen for the knight.
    expect(sacrificed(from('3qk3/8/4b3/8/3N4/8/8/3RK3 w - - 0 1', '1. Nf5'))).toBeNull()
  })
})

describe('isObvious', () => {
  const both = (pgn: string) => {
    const { moves } = parseGame(pgn)
    return isObvious(moves.at(-1)!, moves.at(-2))
  }
  it('is taking back', () => expect(both('1. e4 d5 2. exd5 Qxd5')).toBe(true))
  it('is taking a piece for free', () => expect(both('1. e4 e5 2. Nf3 a6 3. a3 Qg5 4. Nxg5')).toBe(true))
  it('is stepping out of check with hardly a choice', () => {
    expect(isObvious(from('7k/8/8/8/8/8/6PP/r5K1 w - - 0 1', '1. Kf2'))).toBe(true)
  })
  it('is not a quiet move', () => expect(both('1. e4 e5 2. Nf3')).toBe(false))
})
