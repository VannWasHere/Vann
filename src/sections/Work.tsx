import { useRef, useState, type KeyboardEvent } from 'react'
import { boxProjects, groups, total } from 'virtual:projects/home'
import content from '../data/content.json'
import { CUBE_SLOTS, initials, madeFor, statusText, textureSources, type GroupSummary } from '../lib/projects'
import type { CubeHandle, CubeOptions } from '../three/scenes/projectCube'
import BoxPoster from '../components/BoxPoster'
import CaseFile from '../components/CaseFile'
import type { Slide } from '../components/FaceCard'
import ThreeStage from '../components/ThreeStage'
import { Arrow } from '../components/Glyphs'
import { fill } from '../utils'

const { archive, work } = content
const ARCHIVE_URL = '/projects/'
const FACES = 6

const pad = (n: number) => String(n).padStart(2, '0')

const loadCube = () => import('../three/scenes/projectCube')

const projectSlides: Slide[] = boxProjects.map((project, i) => ({
  kind: 'project',
  project,
  face: {
    kind: 'project',
    pkg: `PKG ${pad(i + 1)}/${pad(boxProjects.length)}`,
    title: project.title,
    type: madeFor(project),
    year: project.year,
    tech: project.tech,
    stamp: statusText[project.status].stamp,
    tracking: project.tracking,
    initials: initials(project.title),
    image: textureSources(project),
  },
}))

const archiveSlide: Slide = {
  kind: 'archive',
  face: {
    kind: 'archive',
    title: work.archiveFace.title,
    from: work.archiveFace.from,
    to: work.archiveFace.to,
    contents: `${total} projects`,
    note: work.archiveFace.note,
    cta: work.openArchive,
    tracking: 'VN-ARCHIVE',
  },
}

/** Five projects, then the shipping label; padded if there are fewer projects. */
const SLIDES: Slide[] = [
  ...projectSlides,
  ...Array.from({ length: FACES - projectSlides.length }, () => archiveSlide),
]

/** "Beastforge, Catch Anything!, Emberwild and 2 more" */
function contents({ titles, count }: GroupSummary) {
  const rest = count - titles.length
  const listed = rest ? titles : titles.slice(0, -1)
  return `${listed.join(', ')} and ${rest ? `${rest}\u00a0${work.more}` : titles.at(-1)}`
}

function caption(slide: Slide) {
  if (slide.kind === 'archive') {
    return { title: slide.face.title, meta: slide.face.contents, body: work.archiveFace.summary }
  }
  const { project } = slide
  return { title: project.title, meta: `${madeFor(project)}, ${project.year}`, body: project.summary ?? project.description }
}

export default function Work() {
  const [active, setActive] = useState(0)
  const [announce, setAnnounce] = useState(false)
  // The WebGL box is on screen (the CSS box steps aside)
  const [live, setLive] = useState(false)
  // null until the live box reports in, and under reduced motion, where it never auto-turns
  const [autoTurn, setAutoTurn] = useState<boolean | null>(null)
  const [openSlug, setOpenSlug] = useState<string | null>(null)
  const cube = useRef<CubeHandle | null>(null)

  const slide = SLIDES[active]
  const text = caption(slide)
  const openProject = boxProjects.find((project) => project.slug === openSlug) ?? null
  const action = slide.kind === 'archive' ? work.openArchive : work.openCase

  // Shared by the box (front-face click) and the page controls
  const openSlide = (index: number) => {
    const target = SLIDES[index]
    if (target.kind === 'archive') window.location.assign(ARCHIVE_URL)
    else setOpenSlug(target.project.slug)
  }

  const cubeOptions: CubeOptions = {
    faces: SLIDES.map((s) => s.face),
    // Read when the box mounts: it starts on the poster's face, and skips
    // autoplay if the visitor has already been clicking through
    initial: active,
    autoplay: !announce,
    onActiveChange: (index, byUser) => {
      setActive(index)
      if (byUser) setAnnounce(true)
    },
    onOpen: openSlide,
    onAutoplayStop: () => setAutoTurn((current) => (current === null ? null : false)),
  }

  // WAI carousel pattern: the toggle always wins, even while focus is inside
  const toggleAutoTurn = () => {
    const next = !autoTurn
    cube.current?.setAutoplay(next)
    if (next) cube.current?.setPaused(false)
    setAutoTurn(next)
  }

  const show = (index: number) => {
    setActive(index)
    setAnnounce(true)
    cube.current?.goTo(index)
  }

  const step = (direction: 1 | -1) => {
    setAnnounce(true)
    // The live box tracks its own face and reports back through onActiveChange;
    // the functional update keeps rapid key presses from reading a stale index
    if (cube.current) cube.current.step(direction)
    else setActive((index) => (index + direction + FACES) % FACES)
  }

  const open = (index: number) => {
    show(index)
    openSlide(index)
  }

  const onStageKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step(1)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step(-1)
    else if (event.key === 'Enter' || event.key === ' ') open(active)
    else return
    event.preventDefault()
  }

  return (
    <section
      id="work"
      aria-labelledby="work-title"
      className="relative border-t border-paper-100/10 py-24 md:py-32"
      // Keyboard and screen-reader users get a still box while they're in here
      onFocus={() => cube.current?.setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) cube.current?.setPaused(false)
      }}
    >
      <div className="container-page">
        <div className="grid gap-6 md:grid-cols-12 md:items-end md:gap-8">
          <h2 id="work-title" className="type-display text-[clamp(3.25rem,8.4vw,8.5rem)] md:col-span-7">
            {work.title}
          </h2>
          <p className="max-w-md text-lg leading-relaxed text-graphite-300 md:col-span-5 md:pb-2">{work.intro}</p>
        </div>

        {/* ── The box ───────────────────────────────────────────── */}
        <div
          role="group"
          aria-roledescription="3D carousel"
          aria-label={`${work.boxLabel}: ${CUBE_SLOTS} projects, one per face. Arrow keys turn it, Enter opens the front face.`}
          tabIndex={0}
          onKeyDown={onStageKey}
          className="group relative mt-10 h-[min(118vw,34rem)] bg-[radial-gradient(60%_55%_at_50%_45%,rgb(239_236_228/0.06),transparent)] [container-type:size] md:mt-14 md:h-[clamp(25rem,72vh,46rem)]"
        >
          {/* Floor: a soft contact shadow under the box */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-[22%] bottom-[7%] h-[16%] bg-[radial-gradient(closest-side,rgb(0_0_0/0.55),transparent)]"
          />

          <ThreeStage
            load={loadCube}
            trigger="near"
            options={cubeOptions}
            onReady={(handle) => {
              cube.current = handle
              setLive(handle !== null)
              setAutoTurn(handle?.canAutoplay ? handle.isAutoplaying() : null)
            }}
            className="absolute inset-0"
            poster={
              <BoxPoster
                slides={SLIDES}
                active={active}
                live={live}
                onFace={(index) => (index === active ? open(index) : show(index))}
                onStep={step}
              />
            }
          />

          {autoTurn !== null && (
            <button
              type="button"
              onClick={toggleAutoTurn}
              aria-label={autoTurn ? work.autoPauseLabel : work.autoResumeLabel}
              className="type-label absolute top-3 right-3 flex items-center gap-2 border border-paper-100/15 bg-graphite-950/80 px-3 py-1.5 text-graphite-300 transition-colors hover:border-paper-100/40 hover:text-paper-100 md:top-4 md:right-4"
            >
              <svg viewBox="0 0 10 10" aria-hidden className="h-2.5 w-2.5 fill-current">
                {autoTurn ? <path d="M1.5 1h2.5v8H1.5zM6 1h2.5v8H6z" /> : <path d="M2 1l7 4-7 4z" />}
              </svg>
              {autoTurn ? work.autoPause : work.autoResume}
            </button>
          )}

          <p aria-hidden className="type-label pointer-events-none absolute bottom-3 left-3 text-graphite-400 md:bottom-4 md:left-4">
            <span className="group-focus-visible:hidden">{work.hint}</span>
            <span className="hidden group-focus-visible:inline">{work.keysHint}</span>
          </p>
        </div>

        {/* ── Caption ───────────────────────────────────────────── */}
        <div
          className="grid gap-6 border-b border-paper-100/10 pt-6 pb-8 md:grid-cols-12 md:items-end md:gap-8"
          aria-live={announce ? 'polite' : 'off'}
        >
          <div className="min-w-0 md:col-span-8">
            <h3 className="type-display text-[clamp(2.25rem,4.6vw,4.25rem)]">{text.title}</h3>
            <p className="type-label mt-3 text-graphite-400">{text.meta}</p>
            <p className="mt-3 max-w-[42ch] text-xl leading-snug text-balance text-paper-100">{text.body}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-4 md:justify-end">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={work.previous}
              className="flex h-12 w-12 items-center justify-center border border-paper-100/20 transition-colors hover:border-paper-100/60"
            >
              <Arrow direction="left" />
            </button>
            <span className="type-label w-16 text-center text-graphite-300 tabular-nums">
              {active + 1} of {FACES}
            </span>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={work.next}
              className="flex h-12 w-12 items-center justify-center border border-paper-100/20 transition-colors hover:border-paper-100/60"
            >
              <Arrow />
            </button>
            <button
              type="button"
              onClick={() => open(active)}
              // The visible label is the same for every face; the name says which one
              aria-label={`${action}: ${text.title}`}
              className="h-12 w-full bg-paper-100 px-6 font-medium whitespace-nowrap text-ink transition-colors hover:bg-signal sm:ml-2 sm:w-auto"
            >
              {action}
            </button>
          </div>
        </div>

        {/* ── Packing list: everything else, by kind ─────────────── */}
        <div className="mt-24 md:mt-32">
          <h3 className="type-display text-[clamp(2rem,3.6vw,3.25rem)]">{work.listTitle}</h3>
          <ul className="mt-6 border-t border-paper-100/20">
            {groups.map((group) => (
              <li key={group.id}>
                <a
                  href={`${ARCHIVE_URL}#${group.id}`}
                  className="group grid grid-cols-[2.75rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5 border-b border-paper-100/10 py-6 transition-colors hover:bg-paper-100/[0.03] md:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1.1fr)] md:gap-x-8 md:py-7"
                >
                  <span className="type-display text-[2rem] text-graphite-400 tabular-nums md:text-[2.9rem]">{group.count}</span>
                  <span className="type-display text-[2rem] transition-colors group-hover:text-signal md:text-[2.9rem]">
                    {archive.groups[group.id].title}
                  </span>
                  <span className="col-start-2 leading-relaxed text-graphite-300 md:col-start-3">{contents(group)}</span>
                </a>
              </li>
            ))}
          </ul>
          <a
            href={ARCHIVE_URL}
            className="mt-8 inline-flex border-b border-paper-100/40 pb-1 font-medium text-paper-100 transition-colors hover:border-signal hover:text-signal"
          >
            {fill(work.archiveCta, { count: total })}
          </a>
        </div>
      </div>

      <CaseFile project={openProject} onClose={() => setOpenSlug(null)} />
    </section>
  )
}
