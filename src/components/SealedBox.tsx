import type { CSSProperties } from 'react'
import content from '../data/content.json'
import { statusText, type Project } from '../lib/projects'
import Barcode from './Barcode'
import Stamp from './Stamp'

const { sealed } = content.archive

/** Two arrows on a line, as printed on real cartons */
function ThisSideUp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 26" aria-hidden="true" className={className}>
      <path
        d="M7 20V3M2.5 7.5 7 3l4.5 4.5M21 20V3M16.5 7.5 21 3l4.5 4.5M1 24.5h26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
      />
    </svg>
  )
}

/** A build that isn't public: a taped carton whose label says all there is to see. */
export default function SealedBox({ project, board }: { project: Project; board: string }) {
  return (
    <article className="carton h-full" style={{ '--board': board } as CSSProperties}>
      <span aria-hidden className="carton__tape" />
      <div aria-hidden className="flex h-14 shrink-0 items-center justify-between px-4 text-ink/80 md:px-5">
        <span className="font-mono text-[0.8125rem] font-semibold tracking-[0.06em]">{project.tracking}</span>
        <ThisSideUp className="h-6" />
      </div>

      <div className="mx-4 mb-4 flex flex-1 flex-col border-2 border-ink bg-[#fbfaf6] px-4 pt-3 pb-4 text-ink md:mx-5 md:mb-5 md:px-5 md:pb-5">
        <p className="type-label flex justify-between gap-4 border-b-2 border-ink pb-2.5">
          <span>
            {sealed.to} {project.for}
          </span>
          <span className="tabular-nums">{project.year}</span>
        </p>
        <h4 className="type-display mt-4 text-[1.9rem] md:text-[2.1rem]">{project.title}</h4>
        <p className="mt-3 text-[1.0625rem] leading-normal text-ink/85">{project.description}</p>
        <p className="mt-3.5 mb-5 font-mono text-[0.8125rem] leading-normal text-ink-muted">{project.tech.join(', ')}</p>
        <div className="mt-auto flex items-center justify-between gap-4">
          <Barcode value={project.tracking} className="h-9 w-28" />
          <span className="belt__stamp">
            <Stamp className="text-[0.75rem] text-signal-700">{statusText[project.status].stamp}</Stamp>
          </span>
        </div>
      </div>
    </article>
  )
}
