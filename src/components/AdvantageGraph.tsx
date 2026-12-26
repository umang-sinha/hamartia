import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { isSerious, type ReviewedMove } from '../engine/classifier'
import { formatScore, winProbability } from '../engine/score'
import type { EngineEvaluation } from '../engine/stockfishWorker'
import { CLASSIFICATION_STYLE } from './classificationStyle'

interface Point {
  ply: number
  white: number
  label: string
  score: string
}

interface Props {
  evaluations: EngineEvaluation[]
  reviewed: ReviewedMove[]
  ply: number
  onSelect: (ply: number) => void
}

export default function AdvantageGraph({ evaluations, reviewed, ply, onSelect }: Props) {
  const data = evaluations.map((evaluation, i): Point => {
    const move = reviewed[i - 1]?.move
    return {
      ply: i,
      white: winProbability(evaluation.score),
      label: move ? `${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san}` : 'Start',
      score: formatScore(evaluation.score),
    }
  })
  // Drawn over the plot rather than in it, where the edges would cut the outer ones in half.
  const dot = (at: number, color: string, size: string, testId?: string) => (
    <span
      key={testId ?? at}
      data-testid={testId}
      className={`pointer-events-none absolute -translate-1/2 rounded-full border-panel ${size}`}
      style={{
        left: `${(at / (data.length - 1)) * 100}%`,
        top: `${100 - data[at].white}%`,
        backgroundColor: color,
      }}
    />
  )

  return (
    <div
      className="relative isolate h-24 shrink-0 cursor-pointer"
      data-testid="graph"
      // Recharts updates its active point a frame after the pointer moves, so a tap
      // would arrive too early. The plot fills this box, so the position is enough.
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        onSelect(Math.round(((event.clientX - box.left) / box.width) * (data.length - 1)))
      }}
    >
      <ResponsiveContainer width="100%" height="100%" className="overflow-hidden rounded-lg bg-[#393b40]">
        <AreaChart
          data={data}
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          // Arrow keys already step through the game.
          accessibilityLayer={false}
        >
          <XAxis dataKey="ply" type="number" domain={[0, 'dataMax']} hide />
          <YAxis domain={[0, 100]} hide />
          <Area
            dataKey="white"
            type="monotone"
            stroke="#fff"
            strokeWidth={2}
            fill="#e8e6e3"
            fillOpacity={1}
            isAnimationActive={false}
            activeDot={{ r: 4, fill: '#2fa58a', stroke: '#191a1c', strokeWidth: 2 }}
          />
          <ReferenceLine y={50} stroke="#888a91" strokeWidth={1} />
          <ReferenceLine x={ply} stroke="#2fa58a" strokeWidth={2} />
          <Tooltip
            wrapperStyle={{ zIndex: 1 }}
            isAnimationActive={false}
            cursor={{ stroke: '#a5a7ad', strokeWidth: 1 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as Point | undefined
              return active && point ? (
                <div className="rounded-md border border-line bg-panel px-2 py-1 text-xs shadow-lg">
                  <div className="font-semibold">{point.label}</div>
                  <div className="text-muted">
                    {point.score} · White {point.white.toFixed(0)}%
                  </div>
                </div>
              ) : null
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
      {reviewed.map(({ classification }, i) =>
        isSerious(classification)
          ? dot(i + 1, CLASSIFICATION_STYLE[classification].color, 'size-2.5 border-[1.5px]')
          : null,
      )}
      {data[ply] && dot(ply, '#2fa58a', 'size-3 border-2', 'graph-position')}
    </div>
  )
}
