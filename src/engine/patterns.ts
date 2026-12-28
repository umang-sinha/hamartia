import type { Game } from '../lib/game'
import { isSerious, summarize, type ReviewedMove } from './classifier'
import { findHamartia, WINNING } from './hamartia'
import { winProbability, type Score } from './score'

export interface PlayedGame {
  game: Game
  /** The color of the player whose habits we are looking for. */
  side: 'w' | 'b'
  reviewed: ReviewedMove[]
}

/** A position worth looking at; `game` is an index into the games passed in. */
export interface Moment {
  game: number
  ply: number
}

export interface Finding {
  kind: 'thrown' | 'flagged' | 'resigned' | 'lowTime' | 'phase' | 'color'
  title: string
  detail: string
  moments: Moment[]
}

/** Mistakes per 100 moves, or null when there are too few moves to say. */
export interface MistakeRate {
  label: string
  rate: number | null
}

export interface Overview {
  /** Average accuracy per game, 0-100, or null without any moves. */
  accuracy: number | null
  colors: MistakeRate[]
  stages: MistakeRate[]
  /** Where the latest losses were decided. */
  losses: Moment[]
}

const MAX_FINDINGS = 3
const MAX_MOMENTS = 5

/** Below this share of the starting time a player is short of time. */
const LOW_TIME = 0.2

/** A habit shows in at least this many losses, and in at least this share of them. */
const MIN_LOSSES = 3
const MIN_SHARE = 0.3

/** Moves needed on both sides of a comparison, and how many standard errors apart they must be. */
const MIN_MOVES = 30
const MIN_Z = 2.5

interface OwnMove extends Moment {
  review: ReviewedMove
  /** Share of the starting time left after the move, or null without clock times. */
  timeLeft: number | null
}

const isLate = (m: OwnMove) => m.review.move.moveNumber > 25
const isMiddle = (m: OwnMove) => m.review.move.moveNumber > 10 && !isLate(m)
const isColor = (color: 'w' | 'b') => (m: OwnMove) => m.review.move.color === color
const countMistakes = (moves: OwnMove[]) =>
  moves.filter((m) => isSerious(m.review.classification)).length

/** Plain numbers about a player's games, there even when no habit stands out. */
export function summarizeGames(games: PlayedGame[]): Overview {
  const moves = games.flatMap(ownMoves)
  const rate = (label: string, inGroup: (move: OwnMove) => boolean): MistakeRate => {
    const group = moves.filter(inGroup)
    return {
      label,
      rate: group.length < MIN_MOVES ? null : (countMistakes(group) / group.length) * 100,
    }
  }
  const accuracies = games.flatMap(({ side, reviewed }) => summarize(reviewed, side).accuracy ?? [])
  return {
    accuracy: accuracies.length
      ? accuracies.reduce((sum, accuracy) => sum + accuracy, 0) / accuracies.length
      : null,
    colors: [rate('White', isColor('w')), rate('Black', isColor('b'))],
    stages: [
      rate('Opening', (m) => !isMiddle(m) && !isLate(m)),
      rate('Middle', isMiddle),
      rate('Late', isLate),
    ],
    losses: games
      .flatMap((played, index) => {
        const hamartia = findLoss(played)
        if (!hamartia) return []
        const { reviewed } = played
        return [{ game: index, ply: hamartia.kind === 'unlost' ? reviewed.length : hamartia.ply }]
      })
      .slice(0, MAX_MOMENTS),
  }
}

/** Looks for habits that clearly stand out across a player's games, the most useful first. */
export function findPatterns(games: PlayedGame[]): Finding[] {
  const moves = games.flatMap(ownMoves)
  const short = (m: OwnMove) => m.timeLeft !== null && m.timeLeft < LOW_TIME
  const calm = (m: OwnMove) => m.timeLeft !== null && !short(m)

  return [
    ...findInLosses(games),
    compare(moves, short, calm, (bad, rest) => ({
      kind: 'lowTime',
      title: 'Time trouble costs you',
      detail: `${bad} of your moves are mistakes once you have under 20% of your time left, ${rest} before that.`,
    })),
    compare(moves, isLate, isMiddle, (bad, rest) => ({
      kind: 'phase',
      title: 'You slip late in the game',
      detail: `${bad} of your moves are mistakes after move 25, ${rest} from move 11 to 25.`,
    })),
    compare(moves, isMiddle, isLate, (bad, rest) => ({
      kind: 'phase',
      title: 'The middlegame is your weak spot',
      detail: `${bad} of your moves are mistakes from move 11 to 25, ${rest} later on.`,
    })),
    compare(moves, isColor('w'), isColor('b'), (bad, rest) => ({
      kind: 'color',
      title: 'You play worse as White',
      detail: `${bad} of your moves as White are mistakes, ${rest} as Black.`,
    })),
    compare(moves, isColor('b'), isColor('w'), (bad, rest) => ({
      kind: 'color',
      title: 'You play worse as Black',
      detail: `${bad} of your moves as Black are mistakes, ${rest} as White.`,
    })),
  ]
    .filter((finding) => finding !== null)
    .slice(0, MAX_FINDINGS)
}

/** Why the player lost the game; null if they did not. */
const findLoss = ({ game, side, reviewed }: PlayedGame) =>
  game.result === (side === 'w' ? '0-1' : '1-0') ? findHamartia(game, reviewed) : null

function ownMoves({ game, side, reviewed }: PlayedGame, index: number): OwnMove[] {
  return reviewed.flatMap((review, i) => {
    const { color, clockLeft } = review.move
    if (color !== side) return []
    const timeLeft = clockLeft !== null && game.startClock ? clockLeft / game.startClock : null
    return [{ game: index, ply: i + 1, review, timeLeft }]
  })
}

function findInLosses(games: PlayedGame[]): (Finding | null)[] {
  const losses = games.flatMap((played, index) => {
    const hamartia = findLoss(played)
    return hamartia ? [{ index, ...played, hamartia }] : []
  })
  const habit = (
    moments: Moment[],
    { detail, ...finding }: Pick<Finding, 'kind' | 'title' | 'detail'>,
  ): Finding | null =>
    moments.length >= MIN_LOSSES && moments.length >= losses.length * MIN_SHARE
      ? {
          ...finding,
          detail: `In ${moments.length} of ${losses.length} losses ${detail}`,
          moments: moments.slice(0, MAX_MOMENTS),
        }
      : null

  const thrown = losses.flatMap(({ index, side, reviewed }) => {
    const chance = (s: Score) => (side === 'w' ? winProbability(s) : 100 - winProbability(s))
    const last = reviewed.findLastIndex((r) => r.move.color === side && chance(r.before) >= WINNING)
    return last < 0 ? [] : [{ game: index, ply: last + 1 }]
  })
  const unlost = (reason: Game['endReason']) =>
    losses
      .filter(({ game, hamartia }) => hamartia.kind === 'unlost' && game.endReason === reason)
      .map(({ index, reviewed }) => ({ game: index, ply: reviewed.length }))

  return [
    habit(thrown, {
      kind: 'thrown',
      title: 'You let won games slip',
      detail: `you once had a winning chance of ${WINNING}% or more.`,
    }),
    habit(unlost('timeout'), {
      kind: 'flagged',
      title: 'The clock beats you, not your opponent',
      detail: 'you ran out of time while still in the game.',
    }),
    habit(unlost('resignation'), {
      kind: 'resigned',
      title: 'You resign too early',
      detail: 'you gave up while still in the game.',
    }),
  ]
}

/** Reports when mistakes are clearly more common in one group of moves than in another. */
function compare(
  moves: OwnMove[],
  inGroup: (move: OwnMove) => boolean,
  inRest: (move: OwnMove) => boolean,
  describe: (group: string, rest: string) => Omit<Finding, 'moments'>,
): Finding | null {
  const group = moves.filter(inGroup)
  const rest = moves.filter(inRest)
  if (group.length < MIN_MOVES || rest.length < MIN_MOVES) return null

  const bad = (list: OwnMove[]) => list.filter((m) => isSerious(m.review.classification))
  const mistakes = bad(group)
  const rate = mistakes.length / group.length
  const restRate = bad(rest).length / rest.length
  const pooled = (mistakes.length + bad(rest).length) / (group.length + rest.length)
  const error = Math.sqrt(pooled * (1 - pooled) * (1 / group.length + 1 / rest.length))
  if (error === 0 || (rate - restRate) / error < MIN_Z) return null

  const percent = (share: number) => `${Math.round(share * 100)}%`
  return { ...describe(percent(rate), percent(restRate)), moments: worstPerGame(mistakes) }
}

function worstPerGame(mistakes: OwnMove[]): Moment[] {
  const worst = new Map<number, OwnMove>()
  for (const m of mistakes) {
    const known = worst.get(m.game)
    if (!known || m.review.deltaW > known.review.deltaW) worst.set(m.game, m)
  }
  return [...worst.values()]
    .sort((a, b) => b.review.deltaW - a.review.deltaW)
    .slice(0, MAX_MOMENTS)
    .map(({ game, ply }) => ({ game, ply }))
}
