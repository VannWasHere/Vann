import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { boxProjects, groups, total } from 'virtual:projects/home'
import content from '../data/content.json'
import { CUBE_SLOTS, initials, madeFor, statusText, textureSources, type GroupSummary } from '../lib/projects'
import { reel } from '../lib/reel'
import { OPENING, REEL, lengths } from '../lib/scenes'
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

/** The stage holds for the lid coming off, five turns and a pause */
const LENGTHS = lengths({ '--open': OPENING.open, '--reel': REEL.turn * (FACES - 1) + REEL.rest })

const serverReel = () => null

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

/**
 * The project box. Where the scroll scenes run, the stage is held and scrolling
 * turns the box from face to face (src/scroll/scenes/reel.ts); everywhere else
 * it stands still and the buttons turn it.
 */
export default function Work() {
  // Where scrolling has got to, or null while the page isn't driving the box
  const stop = useSyncExternalStore(reel.subscribe, reel.stop, serverReel)
  const face = useSyncExternalStore(reel.subscribe, reel.face, serverReel)
  const [picked, setPicked] = useState(0)
  const active = stop ?? picked

  const [announce, setAnnounce] = useState(false)
  // The WebGL box is on screen (the CSS box steps aside)
  const [live, setLive] = useState(false)
  const [openSlug, setOpenSlug] = useState<string | null>(null)
  const cube = useRef<CubeHandle | null>(null)

  const openProject = boxProjects.find((project) => project.slug === openSlug) ?? null

  // Shared by the box (front-face click) and the page controls
  const openSlide = (index: number) => {
    const target = SLIDES[index]
    if (target.kind === 'archive') window.location.assign(ARCHIVE_URL)
    else setOpenSlug(target.project.slug)
  }

  const cubeOptions: CubeOptions = {
    faces: SLIDES.map((s) => s.face),
    // Read when the box mounts: it starts on the poster's face
    initial: active,
    onActiveChange: (index) => {
      setPicked(index)
      setAnnounce(true)
    },
    onOpen: openSlide,
  }

  const show = (index: number) => {
    setAnnounce(true)
    setPicked(index)
    if (stop === null) cube.current?.goTo(index)
    else reel.settle(index)
  }

  const step = (direction: 1 | -1) => {
    setAnnounce(true)
    if (stop !== null) reel.step(direction)
    // The live box tracks its own face and reports back through onActiveChange;
    // the functional update keeps rapid key presses from reading a stale index
    else if (cube.current) cube.current.step(direction)
    else setPicked((index) => (index + direction + FACES) % FACES)
  }

  const onStageKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
    else if (event.key === 'Enter' || event.key === ' ') openSlide(active)
    else return
    event.preventDefault()
  }

  return (
    <section id="work" aria-labelledby="work-title" className="work" style={LENGTHS}>
      <div className="work__track" data-reel>
        <div className="work__stage border-t border-paper-100/10 py-24 md:py-32 cine:border-0 cine:py-0">
          <div className="work__inner container-page" data-reel-stage>
            {/* The scroll scenes print this on the lid instead */}
            <div className="grid gap-6 md:grid-cols-12 md:items-end md:gap-8 cine:sr-only">
              <h2 id="work-title" className="type-display text-[clamp(3.25rem,8.4vw,8.5rem)] md:col-span-7">
                {work.title}
              </h2>
              <p className="max-w-md text-lg leading-relaxed text-graphite-300 md:col-span-5 md:pb-2">{work.intro}</p>
            </div>

            {/* ── The box ───────────────────────────────────────────── */}
            <div
              role="group"
              aria-roledescription="3D carousel"
              aria-label={`${work.boxLabel}: ${CUBE_SLOTS} projects, one per face. The left and right arrow keys turn it, Enter opens the front face.`}
              tabIndex={0}
              onKeyDown={onStageKey}
              className="group relative mt-10 h-[min(118vw,34rem)] [container-type:size] md:mt-14 md:h-[clamp(25rem,72vh,46rem)] cine:mt-0 cine:h-full cine:wide:order-2"
            >
              <div className="absolute inset-0" data-box>
                {/* Floor: a soft contact shadow under the box */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-[22%] bottom-[7%] h-[16%] bg-[radial-gradient(closest-side,rgb(0_0_0/0.55),transparent)] cine:will-change-transform"
                />

                <ThreeStage
                  load={loadCube}
                  trigger="near"
                  options={cubeOptions}
                  onReady={(handle) => {
                    cube.current = handle
                    setLive(handle !== null)
                  }}
                  className="absolute inset-0"
                  poster={
                    <BoxPoster
                      slides={SLIDES}
                      active={face ?? active}
                      live={live}
                      onFace={(index) => (index === active ? openSlide(index) : show(index))}
                      onStep={step}
                    />
                  }
                />
              </div>

              <p
                aria-hidden
                className="type-label pointer-events-none absolute bottom-3 left-3 text-graphite-400 md:bottom-4 md:left-4 cine:max-md:hidden"
              >
                <span className="group-focus-visible:hidden">{work.hint}</span>
                <span className="hidden group-focus-visible:inline">{work.keysHint}</span>
              </p>
            </div>

            {/* ── Captions ──────────────────────────────────────────── */}
            <div className="flex flex-col gap-6 pt-6 md:gap-8 cine:pt-0 cine:wide:order-1 cine:wide:justify-center" data-reel-text>
              <div className="reel-captions" aria-live={announce ? 'polite' : 'off'}>
                {SLIDES.map((slide, i) => {
                  const text = caption(slide)
                  const action = slide.kind === 'archive' ? work.openArchive : work.openCase
                  return (
                    <div key={i} className="reel-caption" data-state={i === active ? 'active' : i < active ? 'past' : 'next'}>
                      <h3 className="reel-caption__title type-display text-[clamp(2.25rem,4.6vw,4.25rem)] cine:text-[clamp(2.5rem,11.5vw,4.5rem)] cine:wide:text-[clamp(3rem,5.4vw,6.25rem)]">
                        <span>{text.title}</span>
                      </h3>
                      <div className="reel-caption__rest">
                        <p className="type-label mt-3 text-graphite-400 md:mt-4">{text.meta}</p>
                        <p className="mt-3 max-w-[42ch] text-xl leading-snug text-balance text-paper-100 cine:max-md:text-lg">
                          {text.body}
                        </p>
                        <button
                          type="button"
                          onClick={() => openSlide(i)}
                          // The visible label is the same for every face; the name says which one
                          aria-label={`${action}: ${text.title}`}
                          className="mt-6 h-12 bg-paper-100 px-6 font-medium whitespace-nowrap text-ink transition-colors hover:bg-signal md:mt-8"
                        >
                          {action}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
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
                {/* Fills as scrolling turns the box */}
                <span aria-hidden className="reel-line">
                  <span data-reel-line />
                </span>
              </div>
            </div>
          </div>
          <span aria-hidden className="scene-dim" data-reel-dim />
        </div>
      </div>

      {/* ── Packing list: everything else, by kind ─────────────── */}
      <div className="packing surface-paper py-24 md:py-32" data-packing>
        <div className="container-page">
          <h3 className="type-display text-[clamp(3.25rem,8.4vw,8.5rem)]">{work.listTitle}</h3>
          <ul className="mt-8 border-t border-ink/25 md:mt-12">
            {groups.map((group) => (
              <li key={group.id}>
                <a
                  href={`${ARCHIVE_URL}#${group.id}`}
                  className="group grid grid-cols-[2.75rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5 border-b border-ink/15 py-6 transition-colors hover:bg-ink/[0.04] md:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1.1fr)] md:gap-x-8 md:py-7"
                >
                  <span className="type-display text-[2rem] text-ink-muted tabular-nums md:text-[2.9rem]">{group.count}</span>
                  <span className="type-display text-[2rem] transition-colors group-hover:text-signal-700 md:text-[2.9rem]">
                    {archive.groups[group.id].title}
                  </span>
                  <span className="col-start-2 leading-relaxed text-ink-muted md:col-start-3">{contents(group)}</span>
                </a>
              </li>
            ))}
          </ul>
          <a
            href={ARCHIVE_URL}
            className="mt-8 inline-flex border-b border-ink/40 pb-1 font-medium transition-colors hover:border-signal-700 hover:text-signal-700"
          >
            {fill(work.archiveCta, { count: total })}
          </a>
        </div>
      </div>

      <CaseFile project={openProject} onClose={() => setOpenSlug(null)} />
    </section>
  )
}
