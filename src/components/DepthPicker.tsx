import { useId } from 'react'
import { DEPTHS } from '../engine/analyzer'

interface Props {
  depth: number
  onChange: (depth: number) => void
}

export function DepthPicker({ depth, onChange }: Props) {
  // Several pickers exist at once, and radio buttons sharing a name would clear each other.
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm text-muted">Analysis depth</legend>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-app p-1">
        {DEPTHS.map((option) => (
          <label
            key={option.depth}
            className="cursor-pointer rounded-md px-2 py-1.5 text-center text-sm text-muted transition-colors hover:text-ink has-checked:bg-[#4a4743] has-checked:font-semibold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-cta"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={depth === option.depth}
              onChange={() => onChange(option.depth)}
            />
            {option.label} <span className="font-normal opacity-70">{option.depth}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
