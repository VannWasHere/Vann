import { useRef } from 'react'
import content from '../data/content.json'
import ThreeStage from '../components/ThreeStage'
import { MonogramMark } from '../components/Glyphs'
import { StatusDot } from '../components/Nav'
import { useLocalTime } from '../lib/time'

const { hero, contact } = content

const loadMonogram = () => import('../three/scenes/monogram')

const [firstName, ...rest] = hero.name.split(' ')
const lastName = rest.join(' ')

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null)
  const time = useLocalTime(hero.timezone)

  return (
    <section id="top" ref={sectionRef} aria-label={hero.name} className="relative overflow-hidden">
      <div className="container-page">
        <div className="grid items-center gap-y-12 pt-12 pb-14 md:grid-cols-12 md:gap-x-8 md:pt-16 lg:pt-20 lg:pb-20">
          <div className="md:col-span-7">
            {/* The LCP element: painted straight from the prerendered HTML, never animated in */}
            <h1 className="type-display text-[22vw] text-paper-100 md:text-[clamp(5.5rem,12.6vw,13rem)]">
              <span className="block">{firstName}</span>{' '}
              <span className="block whitespace-nowrap">
                {lastName}
                {/* The full stop is the mark's red box */}
                <span aria-hidden className="ml-[0.05em] inline-block size-[0.19em] bg-signal" />
              </span>
            </h1>
            <p className="mt-8 max-w-[34ch] text-[1.375rem] leading-snug font-medium text-paper-100 md:mt-10 md:text-[1.625rem]">
              {hero.lead}
            </p>
            <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-graphite-300">{hero.intro}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a
                href="#work"
                className="inline-flex h-12 items-center bg-paper-100 px-6 font-medium text-ink transition-colors hover:bg-signal"
              >
                {hero.primaryCta}
              </a>
              <a
                href={`mailto:${contact.email}`}
                className="inline-flex h-12 items-center border border-paper-100/30 px-6 font-medium text-paper-100 transition-colors hover:border-paper-100"
              >
                {hero.secondaryCta}
              </a>
            </div>
          </div>

          <figure className="md:col-span-5">
            <ThreeStage
              load={loadMonogram}
              trigger="interaction"
              options={{ interactionRoot: () => sectionRef.current }}
              className="relative mx-auto aspect-square w-[78%] max-w-[32rem] bg-[radial-gradient(closest-side,rgb(239_68_68/0.1),transparent)] md:w-full"
              // Oversized by the same factor as FIT in the 3D scene, so the swap is seamless
              poster={<MonogramMark className="absolute -inset-[6%] h-[112%] w-[112%]" />}
            />
            {/* Only true once the 3D mark is running (see .live-only in index.css) */}
            <figcaption className="live-only type-label mt-3 text-center text-graphite-400">{hero.hint}</figcaption>
          </figure>
        </div>

        <dl className="grid gap-x-8 gap-y-5 border-t border-paper-100/10 py-7 sm:grid-cols-3 md:py-8">
          <div>
            <dt className="type-label text-graphite-400">{hero.basedLabel}</dt>
            <dd className="mt-1.5 text-paper-100">
              {hero.based}
              {time && (
                <span className="text-graphite-400">
                  {' '}
                  {time} {hero.localTime}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="type-label text-graphite-400">{hero.statusLabel}</dt>
            <dd className="mt-1.5 flex items-center gap-2.5 text-paper-100">
              <StatusDot />
              {hero.status}
            </dd>
          </div>
          <div>
            <dt className="type-label text-graphite-400">{hero.focusLabel}</dt>
            <dd className="mt-1.5 text-paper-100">{hero.focus}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
