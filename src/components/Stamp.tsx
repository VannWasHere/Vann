import type { ReactNode } from 'react'
import { cn } from '../utils'

/**
 * Rubber stamp on a box label: outlined twice, tilted, in the text colour. The
 * DOM twin of drawStamp in src/three/textures/canvas.ts. Everything is in em, so
 * the caller's font size scales it: 2.4cqw matches the 3D texture.
 */
export default function Stamp({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      style={{ rotate: '-0.11rad' }}
      className={cn(
        'inline-flex h-[2.142em] items-center border-[length:0.142em] border-current px-[0.63em] font-mono leading-none font-bold tracking-[0.14em] whitespace-nowrap uppercase outline-[length:0.05em] -outline-offset-[0.317em] outline-current',
        className
      )}
    >
      {children}
    </span>
  )
}
