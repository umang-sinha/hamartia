import { formatBarScore, formatScore, winProbability, type Score } from '../engine/score'

interface Props {
  score: Score | null
  orientation: 'white' | 'black'
}

export function EvalBar({ score, orientation }: Props) {
  const white = score ? winProbability(score) : 50
  const whiteWinning = white >= 50
  const flipped = orientation === 'black'
  // The number sits at the winning side's end of the bar.
  const atBottom = whiteWinning !== flipped
  const label = score ? formatBarScore(score) : ''

  return (
    <div
      role="img"
      aria-label={score ? `Evaluation ${formatScore(score)}` : 'No evaluation yet'}
      data-testid="eval-bar"
      className="relative w-6 shrink-0 overflow-hidden rounded-sm bg-[#393b40] sm:w-7"
    >
      <div
        className={`absolute inset-x-0 h-full bg-white transition-transform duration-500 ease-out ${flipped ? 'top-0 origin-top' : 'bottom-0 origin-bottom'}`}
        style={{ transform: `scaleY(${white / 100})` }}
      />
      <span
        className={`absolute inset-x-0 text-center text-[9px] font-bold tracking-tight tabular-nums sm:text-[10px] ${atBottom ? 'bottom-1' : 'top-1'} ${whiteWinning ? 'text-[#222326]' : 'text-white'}`}
      >
        {label}
      </span>
    </div>
  )
}
