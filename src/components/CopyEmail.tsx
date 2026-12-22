import { useEffect, useState } from 'react'
import { cn } from '../utils'

type CopyEmailProps = {
  email: string
  copyLabel: string
  copiedLabel: string
  className?: string
}

/** Email as a real mailto link, plus a copy button that confirms itself. */
export default function CopyEmail({ email, copyLabel, copiedLabel, className }: CopyEmailProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(id)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email)
      setCopied(true)
    } catch {
      window.location.href = `mailto:${email}`
    }
  }

  return (
    <div className={cn('flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3', className)}>
      <a
        href={`mailto:${email}`}
        className="min-w-0 text-[clamp(1.35rem,3.2vw,2.5rem)] leading-tight font-medium tracking-[-0.02em] break-all text-paper-100 underline decoration-paper-100/30 decoration-2 underline-offset-[0.18em] transition-colors hover:decoration-signal"
      >
        {email}
      </a>
      <button
        type="button"
        onClick={copy}
        className="h-10 shrink-0 border border-paper-100/30 px-4 font-medium text-paper-100 transition-colors hover:border-paper-100 hover:bg-paper-100 hover:text-ink"
      >
        <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
      </button>
    </div>
  )
}
