import { Area, AreaChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { isError, type ReviewedMove } from '../engine/classifier'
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
  const current = data[ply]

  return (
    <div
      className="h-24 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-[#403d39]"
      data-testid="graph"
      // Recharts updates its active point a frame after the pointer moves, so a tap
      // would arrive too early. The plot fills this box, so the position is enough.
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        onSelect(Math.round(((event.clientX - box.left) / box.width) * (data.length - 1)))
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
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
            activeDot={{ r: 4, fill: '#81b64c', stroke: '#262421', strokeWidth: 2 }}
          />
          <ReferenceLine y={50} stroke="#8b8782" strokeWidth={1} />
          <ReferenceLine x={ply} stroke="#81b64c" strokeWidth={2} />
          {reviewed.map((review, i) =>
            isError(review.classification) && review.classification !== 'inaccuracy' ? (
              <ReferenceDot
                key={i}
                x={i + 1}
                y={data[i + 1].white}
                r={4}
                fill={CLASSIFICATION_STYLE[review.classification].color}
                stroke="#262421"
                strokeWidth={1.5}
              />
            ) : null,
          )}
          {current && (
            <ReferenceDot x={ply} y={current.white} r={5} fill="#81b64c" stroke="#262421" strokeWidth={2} />
          )}
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: '#a8a5a1', strokeWidth: 1 }}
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
    </div>
  )
}
