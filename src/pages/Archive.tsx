import { useState, type CSSProperties, type ReactNode } from 'react'
import { projects } from 'virtual:projects'
import content from '../data/content.json'
import CaseFile from '../components/CaseFile'
import Footer from '../components/Footer'
import Nav from '../components/Nav'
import { ClientCard, FeatureCard, GameCard, SideCard } from '../components/ProjectCards'
import ScrollScenes from '../components/ScrollScenes'
import SealedBox from '../components/SealedBox'
import type { GroupId, Project } from '../lib/projects'
import { cn, fill } from '../utils'

const { archive } = content

const loadScenes = () => import('../scroll/projects')

const inGroup = (id: GroupId) => projects.filter((project) => project.group === id)

const current = inGroup('current')
const client = inGroup('client')
const games = inGroup('games')
const side = inGroup('side')

// Client work with a picture gets a card; the rest stays in its box
const shown = client.filter((project) => project.image)
const sealed = client.filter((project) => !project.image)

const GROUPS: { id: GroupId; count: number }[] = [
  { id: 'current', count: current.length },
  { id: 'client', count: client.length },
  { id: 'games', count: games.length },
  { id: 'side', count: side.length },
]

/* ── The wall of sealed boxes ─────────────────────────────────────────────── */

// Boxes of different widths, so their seams don't line up from one course to the next
const COURSES = [
  [5, 4, 3],
  [4, 3, 5],
  [3, 5, 4],
]
const LAST_COURSE: Record<number, number[]> = { 1: [12], 2: [6, 6] }
const SPAN: Record<number, string> = {
  3: 'xl:col-span-3',
  4: 'xl:col-span-4',
  5: 'xl:col-span-5',
  6: 'xl:col-span-6',
  12: 'xl:col-span-12',
}
// No two sheets of kraft come out the same
const BOARDS = ['#e3b47d', '#dcab73', '#e6ba86', '#d6a46c', '#e0b079']

/** Columns (of 12) for each box: courses of three, then whatever is left over. */
function wall(count: number) {
  const full = Math.floor(count / 3)
  return [...Array.from({ length: full }, (_, i) => COURSES[i % COURSES.length]).flat(), ...(LAST_COURSE[count % 3] ?? [])]
}

const spans = wall(sealed.length)

/* ── Page ─────────────────────────────────────────────────────────────────── */

function GroupTitle({ id, className, introClassName }: { id: GroupId; className: string; introClassName?: string }) {
  const { title, intro } = archive.groups[id]
  return (
    <>
      <h2 id={`${id}-title`} className={cn('type-display', className)}>
        {title}
      </h2>
      <p className={cn('mt-5 text-lg leading-relaxed text-graphite-300 md:text-xl', introClassName ?? 'max-w-[50ch]')}>{intro}</p>
    </>
  )
}

function Group({ id, children }: { id: GroupId; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-paper-100/10 py-20 md:py-28">
      <div className="container-page">
        <GroupTitle id={id} className="text-[clamp(2.9rem,7.2vw,7rem)]" />
        {children}
      </div>
    </section>
  )
}

/** Each project's slug is its id, so /projects/#beastforge links straight to it */
function Item({ project, className, children }: { project: Project; className?: string; children: ReactNode }) {
  return (
    <li id={project.slug} className={cn('scroll-mt-20', className)}>
      {children}
    </li>
  )
}

export default function Archive() {
  const [open, setOpen] = useState<Project | null>(null)

  return (
    <>
      <Nav home={false} />
      <main id="main">
        <section id="top" aria-labelledby="archive-title" className="container-page pt-12 pb-16 md:pt-16 md:pb-24">
          <a
            href="/#work"
            className="font-medium text-graphite-300 underline decoration-paper-100/25 underline-offset-4 transition-colors hover:text-paper-100"
          >
            {archive.back}
          </a>

          <h1 id="archive-title" className="type-display mt-10 text-[clamp(3.5rem,10.5vw,10.5rem)]">
            {archive.title}
          </h1>
          <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-graphite-300 md:text-xl">
            {fill(archive.intro, { count: projects.length })}
          </p>

          <nav aria-label={archive.groupsLabel} className="mt-10">
            <ul className="flex flex-wrap gap-2">
              {GROUPS.map(({ id, count }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="block border border-paper-100/20 px-4 py-2.5 font-medium transition-colors hover:border-paper-100/60"
                  >
                    {archive.groups[id].title} <span className="text-graphite-400 tabular-nums">{count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        <Group id="current">
          {/* In the scroll scenes each card holds while the next one slides over it */}
          <ul className="mt-12 flex flex-col gap-6 md:mt-16 md:gap-8" data-deck>
            {current.map((project, i) => (
              <Item key={project.slug} project={project} className="deck__card">
                <FeatureCard project={project} eager={i === 0} />
              </Item>
            ))}
          </ul>
        </Group>

        <Group id="client">
          <ul className="mt-12 grid gap-6 md:mt-16 md:grid-cols-2 md:gap-8">
            {shown.map((project) => (
              <Item key={project.slug} project={project}>
                <ClientCard project={project} onOpen={setOpen} />
              </Item>
            ))}
          </ul>

          <div className="mt-20 grid gap-4 md:mt-28 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-end md:gap-8">
            <h3 className="type-display text-[clamp(2.25rem,4.6vw,4.25rem)]">
              {fill(archive.sealed.title, { count: sealed.length })}
            </h3>
            <p className="max-w-[52ch] leading-relaxed text-graphite-300">
              {archive.sealed.body}{' '}
              <a
                href={`mailto:${content.contact.email}`}
                className="font-medium text-paper-100 underline decoration-paper-100/40 underline-offset-4 transition-colors hover:decoration-signal"
              >
                {archive.sealed.cta}
              </a>
              .
            </p>
          </div>
          <ul className="belt mt-8 grid gap-1.5 md:mt-10 md:grid-cols-2 xl:grid-cols-12" data-belt>
            {sealed.map((project, i) => (
              <Item key={project.slug} project={project} className={cn('md:max-xl:last:odd:col-span-2', SPAN[spans[i]])}>
                <SealedBox project={project} board={BOARDS[i % BOARDS.length]} />
              </Item>
            ))}
          </ul>
        </Group>

        {/* Two large, then three to a row. The scroll scenes hold the section and run
            the games past sideways instead. */}
        <section
          id="games"
          aria-labelledby="games-title"
          className="strip border-t border-paper-100/10"
          style={{ '--cards': games.length } as CSSProperties}
          data-strip
        >
          <div className="strip__stage py-20 md:py-28 cine:py-0" data-strip-stage>
            <div className="container-page">
              <GroupTitle
                id="games"
                className="text-[clamp(2.9rem,7.2vw,7rem)] cine:text-[clamp(2.9rem,min(7.2vw,11svh),7rem)]"
                introClassName="max-w-[80ch]"
              />
            </div>
            <ul
              className="strip__row container-page mt-12 grid gap-x-6 gap-y-12 md:mt-16 md:grid-cols-6 md:gap-x-8 md:gap-y-16 cine:mt-[clamp(1.5rem,4.5svh,3.5rem)]"
              data-strip-row
            >
              {games.map((project, i) => (
                <Item key={project.slug} project={project} className={cn('strip__card', i < 2 ? 'md:col-span-3' : 'md:col-span-2')}>
                  <GameCard
                    project={project}
                    onOpen={setOpen}
                    sizes="(min-width: 90rem) 56rem, (min-width: 48rem) 60vw, 84vw"
                  />
                </Item>
              ))}
            </ul>
          </div>
        </section>

        <Group id="side">
          <ul className="mt-12 grid gap-x-12 md:mt-16 lg:grid-cols-2">
            {side.map((project) => (
              <Item key={project.slug} project={project} className="border-t border-paper-100/10 py-7">
                <SideCard project={project} onOpen={setOpen} />
              </Item>
            ))}
          </ul>
        </Group>
      </main>
      <Footer />
      <CaseFile project={open} onClose={() => setOpen(null)} />
      <ScrollScenes load={loadScenes} />
    </>
  )
}
