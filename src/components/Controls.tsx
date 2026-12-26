import {
  ArrowDownUp,
  ArrowUpRight,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'

interface Props {
  canGoBack: boolean
  canGoForward: boolean
  showArrow: boolean
  onFirst: () => void
  onPrevious: () => void
  onNext: () => void
  onLast: () => void
  onFlip: () => void
  onToggleArrow: () => void
}

export function Controls(props: Props) {
  const button = (
    Icon: LucideIcon,
    label: string,
    onClick: () => void,
    { disabled = false, pressed }: { disabled?: boolean; pressed?: boolean } = {},
  ) => (
    <button
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-10 flex-1 items-center justify-center rounded-lg transition-colors disabled:opacity-35 ${pressed ? 'bg-[#42444a] text-best' : 'bg-[#323338] enabled:hover:bg-[#42444a]'}`}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  )
  return (
    <div className="flex gap-1.5 border-t border-line px-4 py-3">
      {button(ChevronFirst, 'First move (↑)', props.onFirst, { disabled: !props.canGoBack })}
      {button(ChevronLeft, 'Previous move (←)', props.onPrevious, { disabled: !props.canGoBack })}
      {button(ChevronRight, 'Next move (→)', props.onNext, { disabled: !props.canGoForward })}
      {button(ChevronLast, 'Last move (↓)', props.onLast, { disabled: !props.canGoForward })}
      {button(ArrowDownUp, 'Flip board (F)', props.onFlip)}
      {button(ArrowUpRight, 'Show best-move arrow', props.onToggleArrow, { pressed: props.showArrow })}
    </div>
  )
}
