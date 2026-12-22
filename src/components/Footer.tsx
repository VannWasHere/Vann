import content from '../data/content.json'
import { UiIcon } from './Icon'

const { footer, hero } = content

const iconLink =
  'flex h-11 w-11 items-center justify-center border border-paper-100/15 text-graphite-300 transition-colors hover:border-paper-100/50 hover:text-paper-100'

export default function Footer() {
  return (
    <footer className="border-t border-paper-100/10 bg-graphite-950">
      <div className="container-page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="font-medium text-paper-100">
            © <span suppressHydrationWarning>{new Date().getFullYear()}</span> {hero.name}
          </p>
          <p className="type-label text-graphite-400">{footer.text}</p>
        </div>

        <div className="flex items-center gap-2">
          <a href={footer.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className={iconLink}>
            <UiIcon name="github" />
          </a>
          <a href={footer.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className={iconLink}>
            <UiIcon name="linkedin" />
          </a>
          <a
            href="#top"
            className="ml-2 flex h-11 items-center border border-paper-100/15 px-4 font-medium text-graphite-300 transition-colors hover:border-paper-100/50 hover:text-paper-100"
          >
            {footer.top}
          </a>
        </div>
      </div>
    </footer>
  )
}
