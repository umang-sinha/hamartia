import { X } from 'lucide-react'
import { useEffect } from 'react'

interface Props {
  message: string | null
  onDismiss: () => void
}

export function Toast({ message, onDismiss }: Props) {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(onDismiss, 8000)
    return () => clearTimeout(timer)
  }, [message, onDismiss])

  return message ? (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md items-start gap-3 lg:bottom-4 lg:mx-0 rounded-lg bg-[#b3261a] px-4 py-3 text-sm text-white shadow-xl"
    >
      <span className="flex-1">{message}</span>
      <button aria-label="Dismiss" className="-m-2 rounded p-2" onClick={onDismiss}>
        <X className="size-4" aria-hidden />
      </button>
    </div>
  ) : null
}
