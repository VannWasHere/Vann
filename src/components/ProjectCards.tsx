import { fullText, initials, madeFor, statusText, type Project } from '../lib/projects'
import content from '../data/content.json'
import { cn } from '../utils'
import ProjectImage from './ProjectImage'
import ProjectLinks from './ProjectLinks'
import TechChip from './TechChip'

type OpenableProps = { project: Project; onOpen: (project: Project) => void }

/**
 * A title that opens the project's details. Its click area covers the whole
 * card (the nearest positioned ancestor), so the card needs only one control.
 */
function OpenTitle({ project, onOpen, className }: OpenableProps & { className?: string }) {
  return (
    <h3 className={cn('type-display', className)}>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => onOpen(project)}
        className="cursor-pointer text-left uppercase transition-colors after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-signal"
      >
        {project.title}
      </button>
    </h3>
  )
}

// Pictures that sit straight on the page: dark screenshots need an edge
const onDark = 'w-full object-cover outline outline-1 -outline-offset-1 outline-paper-100/15'

/** Current work: the picture mounted whole on the paper, the full story next to it. */
export function FeatureCard({ project, eager }: { project: Project; eager?: boolean }) {
  return (
    <article className="surface-paper grid gap-y-6 p-4 md:p-6 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-8 xl:gap-x-10">
      <ProjectImage
        project={project}
        eager={eager}
        sizes="(min-width: 90rem) 48rem, (min-width: 64rem) 54vw, calc(100vw - 4.5rem)"
        className="aspect-[16/10] w-full object-cover"
        frameClassName="border border-ink/20 lg:col-span-7 lg:self-start"
        pull
      />
      <div className="flex flex-col lg:col-span-5 lg:row-span-2 lg:pt-1 lg:pr-4">
        <h3 className="type-display text-[clamp(2.6rem,4.6vw,4.5rem)]">{project.title}</h3>
        <p className="type-label mt-3 text-ink-muted">
          {statusText[project.status].stamp}, {project.year}
        </p>
        <p className="mt-6 max-w-[32ch] text-[1.375rem] leading-snug font-medium tracking-[-0.01em] text-balance">
          {project.summary}
        </p>
        <p className="mt-3 max-w-[60ch] leading-relaxed text-ink/85">{project.description}</p>
        <div className="mt-auto pt-6">
          <ProjectLinks project={project} />
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5 pb-1 lg:col-span-7 lg:self-start">
        {project.tech.map((tech) => (
          <li key={tech}>
            <TechChip name={tech} />
          </li>
        ))}
      </ul>
    </article>
  )
}

/** Work a client has made public, or lets me show. */
export function ClientCard({ project, onOpen }: OpenableProps) {
  return (
    <article className="surface-paper group relative flex h-full flex-col">
      <ProjectImage
        project={project}
        sizes="(min-width: 90rem) 42rem, (min-width: 48rem) 47vw, calc(100vw - 2.5rem)"
        className="aspect-[16/10] w-full object-cover"
        pull
      />
      <div className="flex flex-1 flex-col px-5 pt-6 pb-6 md:px-7 md:pb-7">
        <OpenTitle project={project} onOpen={onOpen} className="text-[2.4rem] group-hover:text-signal-700 md:text-[2.9rem]" />
        <p className="type-label mt-2.5 text-ink-muted">
          {madeFor(project)}, {project.year}
        </p>
        <p className="mt-4 max-w-[60ch] leading-relaxed text-ink/85">{fullText(project)}</p>
        <p className="type-label mt-4 mb-6 text-ink-muted">{project.tech.join(', ')}</p>
        <div className="mt-auto">
          <ProjectLinks project={project} />
        </div>
      </div>
    </article>
  )
}

/** Games lead with the picture: that's what a game is. */
export function GameCard({ project, onOpen, sizes }: OpenableProps & { sizes: string }) {
  return (
    <article className="group relative">
      <ProjectImage
        project={project}
        sizes={sizes}
        className="aspect-video w-full object-cover"
        frameClassName="block overflow-hidden outline outline-1 -outline-offset-1 outline-paper-100/15"
      />
      <OpenTitle project={project} onOpen={onOpen} className="mt-5 text-[2.4rem] group-hover:text-signal" />
      <p className="mt-3 max-w-[56ch] leading-relaxed text-graphite-300">{fullText(project)}</p>
    </article>
  )
}

/** Side projects: a thumbnail and a line or two, two to a row. */
export function SideCard({ project, onOpen }: OpenableProps) {
  const title = 'text-[1.65rem] sm:text-[2rem]'
  return (
    <article className="group relative grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6 xl:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        {project.image ? (
          <ProjectImage
            project={project}
            sizes="(min-width: 80rem) 17rem, (min-width: 40rem) 13rem, 6.5rem"
            className={cn('aspect-[16/10]', onDark)}
          />
        ) : (
          // Nothing to show: a small box with its initials on it
          <div aria-hidden className="carton aspect-[16/10] items-center justify-end [--tape:1.5rem] sm:[--tape:2.75rem]">
            <span className="carton__tape" />
            <span className="type-display pb-[14%] text-[1.6rem] text-ink/80 sm:text-[3rem]">{initials(project.title)}</span>
          </div>
        )}
      </div>
      <div className="min-w-0">
        {project.image ? (
          <OpenTitle project={project} onOpen={onOpen} className={cn(title, 'group-hover:text-signal')} />
        ) : (
          <h3 className={cn('type-display', title)}>{project.title}</h3>
        )}
        <p className="mt-2.5 max-w-[46ch] leading-normal text-graphite-300">{project.description}</p>
        <p className="type-label mt-3 text-graphite-400">{project.tech.join(', ')}</p>
        {project.code && (
          <a
            href={project.code}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${content.work.code}: ${project.title}`}
            className="type-label relative z-10 mt-1.5 inline-block py-1 text-paper-100 underline decoration-paper-100/35 underline-offset-4 transition-colors hover:decoration-signal"
          >
            {content.work.code}
          </a>
        )}
      </div>
    </article>
  )
}
