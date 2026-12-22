import content from '../data/content.json'
import skills from '../data/skills.json'
import { SkillIcon } from '../components/Icon'

const section = content.skillsSection

export default function Skills() {
  return (
    <section id="skills" aria-labelledby="skills-title" className="surface-paper relative py-24 md:py-32">
      <div className="container-page">
        <div className="grid gap-6 md:grid-cols-12 md:items-end md:gap-8">
          <h2 id="skills-title" className="type-display text-[clamp(3.25rem,8.4vw,8.5rem)] md:col-span-7">
            {section.title}
          </h2>
          <p className="max-w-md text-lg leading-relaxed text-ink-muted md:col-span-5 md:pb-2">{section.intro}</p>
        </div>

        <div className="mt-14 grid gap-12 md:mt-20 md:grid-cols-3 md:gap-10">
          {skills.categories.map((category) => (
            <div key={category.name}>
              <h3 className="type-display border-b border-ink pb-3 text-[2rem]">{category.name}</h3>
              <ul>
                {category.skills.map((skill) => (
                  <li key={skill.name} className="flex items-center gap-3 border-b border-ink/15 py-3">
                    <SkillIcon icon={skill.icon} className="h-[1.1rem] w-[1.1rem] shrink-0 text-ink" />
                    <span className="font-medium">{skill.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
