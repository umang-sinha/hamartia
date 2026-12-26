import { CLASSIFICATIONS, type PlayerSummary } from '../engine/classifier'
import { ClassificationIcon } from './ClassificationIcon'
import { CLASSIFICATION_STYLE } from './classificationStyle'

export function BreakdownTable({ white, black }: { white: PlayerSummary; black: PlayerSummary }) {
  return (
    <table className="w-full text-sm" data-testid="breakdown">
      <thead className="sr-only">
        <tr>
          <th>Move quality</th>
          <th>White</th>
          <th>Black</th>
        </tr>
      </thead>
      <tbody>
        {CLASSIFICATIONS.map((c) => (
          <tr key={c}>
            <th scope="row" className="py-0.5 text-left font-normal">
              {CLASSIFICATION_STYLE[c].label}
            </th>
            <td className="w-16 text-center font-semibold tabular-nums">{white.counts[c]}</td>
            <td className="w-8 text-center">
              <ClassificationIcon classification={c} className="align-middle" />
            </td>
            <td className="w-16 text-center font-semibold tabular-nums">{black.counts[c]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
