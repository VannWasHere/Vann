import { total } from 'virtual:projects/home'
import content from '../data/content.json'
import Inked from '../components/Inked'
import { fill } from '../utils'

const { about } = content

export default function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="surface-paper relative py-24 md:py-32">
      <div className="container-page">
        <h2 id="about-title" className="type-statement max-w-[18ch] text-[clamp(2.6rem,6.2vw,6rem)]" data-ink>
          <Inked>{about.headline}</Inked>
        </h2>

        <div className="mt-14 grid gap-12 md:mt-20 md:grid-cols-12 md:gap-16">
          <div className="space-y-6 md:col-span-7">
            <p className="max-w-[60ch] text-xl leading-relaxed md:text-[1.375rem] md:leading-relaxed" data-ink>
              <Inked>{about.lead}</Inked>
            </p>
            <p className="max-w-[62ch] text-lg leading-relaxed text-ink-muted">{about.body}</p>
          </div>

          <dl className="self-start border-t border-ink/20 md:col-span-5">
            {about.facts.map((fact) => (
              <div key={fact.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 border-b border-ink/15 py-4">
                <dt className="type-label pt-0.5 text-ink-muted">{fact.label}</dt>
                <dd className="leading-snug font-medium">{fill(fact.value, { count: total })}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-24 md:mt-32">
          <h3 className="type-display text-[clamp(2rem,3.6vw,3.25rem)]">{about.principlesTitle}</h3>
          <ul className="mt-8 grid gap-x-10 gap-y-10 border-t border-ink/20 pt-8 md:grid-cols-3">
            {about.principles.map((item) => (
              <li key={item.title}>
                <h4 className="text-xl font-semibold tracking-[-0.01em]">{item.title}</h4>
                <p className="mt-3 max-w-[42ch] leading-relaxed text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
