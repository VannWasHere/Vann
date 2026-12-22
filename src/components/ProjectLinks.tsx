import content from '../data/content.json'
import { statusText, type Project } from '../lib/projects'
import { cn } from '../utils'
import { Arrow } from './Glyphs'

const { work } = content

const link = 'inline-flex items-center gap-2.5 px-4 py-3 font-medium transition-colors'

/** The ways into a project, on paper: its site, its code, or how to see it when neither is public. */
export default function ProjectLinks({ project }: { project: Project }) {
  if (!project.link && !project.code) return <p className="text-ink-muted">{statusText[project.status].note}</p>

  return (
    // Sits above a card's own click area
    <div className="relative z-10 flex flex-wrap gap-2.5">
      {project.link && (
        <a
          href={project.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${work.visit}: ${project.title}`}
          className={cn(link, 'bg-ink text-paper-100 hover:bg-signal-700')}
        >
          {work.visit}
          {/* Opens in a new tab */}
          <Arrow direction="up-right" />
        </a>
      )}
      {project.code && (
        <a
          href={project.code}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${work.code}: ${project.title}`}
          className={cn(link, 'border border-ink/30 text-ink hover:border-ink')}
        >
          {work.code}
          <Arrow direction="up-right" />
        </a>
      )}
    </div>
  )
}
