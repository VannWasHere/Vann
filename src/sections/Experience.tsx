import content from '../data/content.json'
import experience from '../data/experience.json'
import { cn } from '../utils'

const section = content.experienceSection

/** "Sep 2024 - Present" → "Sep 2024 – Present" */
const range = (dates: string) => dates.replace(/\s+-\s+/, ' – ')
const isCurrent = (dates: string) => /present/i.test(dates)

export default function Experience() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-title"
      className="relative border-t border-paper-100/10 py-24 md:py-32"
    >
      <div className="container-page">
        <h2 id="experience-title" className="type-display text-[clamp(3.25rem,8.4vw,8.5rem)]">
          {section.title}
        </h2>

        {/* A real sequence, newest first: the line and markers are the timeline. In the
            scroll scenes a parcel travels down it and lights up each stop. */}
        <ol className="route relative mt-14 md:mt-20" data-route>
          <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-paper-100/15" />
          <span aria-hidden className="route__done" data-route-done />
          <span aria-hidden className="route__parcel" data-route-parcel />
          {experience.map((stop) => {
            const current = isCurrent(stop.year)
            return (
              <li
                key={`${stop.role}-${stop.year}`}
                data-stop
                className="route__stop relative grid gap-3 pb-14 pl-10 last:pb-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-10 md:pl-14"
              >
                <span
                  aria-hidden
                  className={cn(
                    'route__marker absolute top-[0.45rem] left-0 size-[11px] border',
                    current ? 'border-signal bg-signal' : 'border-paper-100/40 bg-graphite-950'
                  )}
                />
                <p className="text-graphite-300 tabular-nums">
                  {range(stop.year)}
                  {current && <span className="sr-only"> ({section.current})</span>}
                </p>
                <div>
                  <h3 className="type-display text-[2.1rem] md:text-[2.75rem]">{stop.role}</h3>
                  <p className="mt-2 font-medium text-paper-100">{stop.company}</p>
                  <p className="mt-4 max-w-[65ch] leading-relaxed text-graphite-300">{stop.desc}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
