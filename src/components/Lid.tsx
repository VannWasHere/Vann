import type { ReactNode } from 'react'

/**
 * The red lid the headline's full stop grows into (src/scroll/scenes/opening.ts).
 * It is cut along the middle and folds open, so both flaps carry the whole
 * print and each shows its half. Decoration only: the real heading is in the
 * section underneath.
 */
export default function Lid({ children }: { children: ReactNode }) {
  return (
    <div className="lid" data-lid aria-hidden="true">
      <div className="lid__flap lid__flap--top" data-flap>
        <div className="lid__print">{children}</div>
        <span className="lid__shade" data-shade />
      </div>
      <div className="lid__flap lid__flap--bottom" data-flap>
        <div className="lid__print">{children}</div>
        <span className="lid__shade" data-shade />
      </div>
      <span className="lid__cut" data-cut />
    </div>
  )
}
