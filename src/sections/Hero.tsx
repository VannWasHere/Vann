import { useRef } from 'react'
import content from '../data/content.json'
import Lid from '../components/Lid'
import ThreeStage from '../components/ThreeStage'
import { MonogramMark } from '../components/Glyphs'
import { StatusDot } from '../components/Nav'
import { OPENING, lengths, total } from '../lib/scenes'
import { useLocalTime } from '../lib/time'

const { hero, contact, work } = content

const loadMonogram = () => import('../three/scenes/monogram')

const [firstName, ...rest] = hero.name.split(' ')
const lastName = rest.join(' ')

const LENGTHS = lengths({ '--pin': total(OPENING) })

/**
 * Scrolling dives into the headline's full stop until it fills the screen as a
 * red lid, which then opens onto the project box (src/scroll/scenes/opening.ts).
 */
export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null)
  const time = useLocalTime(hero.timezone)

  return (
    <section id="top" ref={sectionRef} aria-label={hero.name} className="opening" style={LENGTHS} data-opening>
      <div className="opening__stage" data-hero>
        <div className="opening__content container-page" data-zoom>
          <div className="grid items-center gap-y-12 pt-12 pb-14 md:grid-cols-12 md:gap-x-8 md:pt-16 lg:pt-20 lg:pb-20 cine:my-auto cine:md:py-[min(2.5rem,2.5svh)]">
            <div className="md:col-span-7">
              {/* The LCP element: painted straight from the prerendered HTML, never animated in */}
              <h1 className="type-display text-[22vw] text-paper-100 md:text-[clamp(5.5rem,12.6vw,13rem)] cine:md:text-[clamp(5rem,min(12.6vw,30svh-4rem),13rem)]">
                <span className="block">{firstName}</span>{' '}
                <span className="block whitespace-nowrap">
                  {lastName}
                  {/* The full stop is the mark's red box */}
                  <span aria-hidden data-dot className="ml-[0.05em] inline-block size-[0.19em] bg-signal" />
                </span>
              </h1>
              <div data-fade>
                <p className="mt-8 max-w-[34ch] text-[1.375rem] leading-snug font-medium text-paper-100 md:mt-10 md:text-[1.625rem] cine:md:mt-[min(2.5rem,4svh)] cine:md:text-[clamp(1.25rem,3.4svh,1.625rem)]">
                  {hero.lead}
                </p>
                <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-graphite-300">{hero.intro}</p>
                <div className="mt-9 flex flex-wrap gap-3 cine:md:mt-[min(2.25rem,3.6svh)]">
                  <a
                    href="#work"
                    data-tour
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
            </div>

            <figure className="md:col-span-5" data-fade data-mark>
              <ThreeStage
                load={loadMonogram}
                trigger="interaction"
                options={{ interactionRoot: () => sectionRef.current }}
                className="relative mx-auto aspect-square w-[78%] max-w-[32rem] md:w-full cine:md:max-w-[min(32rem,60svh)]"
                // Oversized by the same factor as FIT in the 3D scene, so the swap is seamless
                poster={<MonogramMark className="absolute -inset-[6%] h-[112%] w-[112%]" />}
              />
              {/* Only true once the 3D mark is running (see .live-only in index.css) */}
              <figcaption className="live-only type-label mt-3 text-center text-graphite-400">{hero.hint}</figcaption>
            </figure>
          </div>

          <dl
            data-fade
            className="grid gap-x-8 gap-y-5 border-t border-paper-100/10 py-7 sm:grid-cols-3 md:py-8 cine:md:py-[min(2rem,2.2svh)]"
          >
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

        <Lid>
          <div className="relative w-screen px-[clamp(1.25rem,4vw,2.5rem)] text-center">
            <p className="type-display text-[29vw] md:text-[min(14.4vw,48svh)]">{work.title}</p>
            <p className="absolute inset-x-0 top-full mx-auto mt-6 max-w-[40ch] px-6 text-lg leading-snug font-medium text-balance md:mt-8 md:text-[1.375rem]">
              {work.intro}
            </p>
          </div>
        </Lid>
      </div>
    </section>
  )
}
