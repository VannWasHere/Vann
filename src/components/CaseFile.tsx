import { useEffect, useRef, useState } from 'react'
import content from '../data/content.json'
import { madeFor, type Project } from '../lib/projects'
import ProjectImage from './ProjectImage'
import ProjectLinks from './ProjectLinks'
import TechChip from './TechChip'
import { cn } from '../utils'

type CaseFileProps = {
  project: Project | null
  onClose: () => void
}

const work = content.work

/** The screenshot's own shape, within reason: a square logo or a very wide page gets cropped. */
function pictureRatio({ image }: Project) {
  return image ? Math.min(Math.max(image.width / image.height, 16 / 10), 16 / 9) : 16 / 9
}

/**
 * Project details in a native modal <dialog>: focus trap, Esc to close and
 * focus return come from the browser. On a short screen it gets narrower, so
 * the picture leaves room for the text below it.
 */
export default function CaseFile({ project, onClose }: CaseFileProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // Keep the last project on screen while the dialog animates closed
  const [shown, setShown] = useState(project)
  if (project && project !== shown) setShown(project)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (project && !dialog.open) dialog.showModal()
    if (!project && dialog.open) dialog.close()
  }, [project])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="case-file-title"
      onClose={onClose}
      onClick={(event) => {
        // Clicks on the backdrop land on the <dialog> itself
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      className="case-file m-auto max-h-[calc(100dvh-2rem)] w-[min(56rem,calc(100vw-2rem),max(24rem,88dvh))] max-w-none overflow-y-auto bg-transparent p-0 text-ink"
    >
      {shown && (
        <article className="surface-paper">
          <div className="relative border-b border-ink/15" style={{ aspectRatio: pictureRatio(shown) }}>
            <ProjectImage
              project={shown}
              sizes="(min-width: 56rem) 56rem, calc(100vw - 2rem)"
              className="h-full w-full object-cover"
            />
            <form method="dialog" className="absolute top-3 right-3">
              <button
                type="submit"
                aria-label={work.close}
                className="flex h-10 w-10 items-center justify-center bg-paper-100 text-2xl leading-none text-ink transition-colors hover:bg-signal"
              >
                ×
              </button>
            </form>
          </div>

          <div className="px-5 py-7 md:px-9 md:py-10">
            <h2 id="case-file-title" className="type-display text-[clamp(2.5rem,6vw,4.5rem)]">
              {shown.title}
            </h2>
            <p className="type-label mt-3 text-ink-muted">
              {madeFor(shown)}, {shown.year}
            </p>
            {shown.summary && (
              <p className="mt-6 max-w-[42ch] text-2xl leading-snug font-medium tracking-[-0.01em] text-balance">{shown.summary}</p>
            )}
            <p className={cn('max-w-[65ch] text-lg leading-relaxed text-ink/85', shown.summary ? 'mt-3' : 'mt-6')}>
              {shown.description}
            </p>

            <h3 className="type-label mt-8 mb-3 text-ink-muted">{work.stack}</h3>
            <ul className="flex flex-wrap gap-2">
              {shown.tech.map((tech) => (
                <li key={tech}>
                  <TechChip name={tech} />
                </li>
              ))}
            </ul>
          </div>

          <footer className="border-t border-ink/15 px-5 py-5 md:px-9">
            <ProjectLinks project={shown} />
          </footer>
        </article>
      )}
    </dialog>
  )
}
