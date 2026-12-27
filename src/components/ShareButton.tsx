import { Check, Link } from 'lucide-react'
import { useEffect, useState } from 'react'
import { count } from '../lib/usage'

interface Props {
  /** The address to copy. */
  link: () => string
  onError: (message: string) => void
}

export function ShareButton({ link, onError }: Props) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(link())
      setCopied(true)
      count('share')
    } catch {
      onError('The link could not be copied. Copy it from the address bar instead.')
    }
  }

  const Icon = copied ? Check : Link
  return (
    <button
      onClick={copy}
      title="Copy a link to this game and move"
      className="flex items-center gap-1 rounded px-1 py-1 text-sm text-muted hover:text-ink"
    >
      <Icon className="size-4" aria-hidden />
      <span aria-live="polite">{copied ? 'Copied' : 'Share'}</span>
    </button>
  )
}
