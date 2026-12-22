import content from '../data/content.json'
import CopyEmail from '../components/CopyEmail'
import { Arrow } from '../components/Glyphs'
import { UiIcon } from '../components/Icon'

const { contact, footer } = content

const channels = [
  { label: 'WhatsApp', icon: 'whatsapp', href: contact.phoneLink, text: contact.phoneLabel },
  { label: 'GitHub', icon: 'github', href: footer.github, text: footer.github.replace(/^https?:\/\//, '') },
  { label: 'LinkedIn', icon: 'linkedin', href: footer.linkedin, text: footer.linkedin.replace(/^https?:\/\//, '') },
] as const

export default function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="relative border-t border-paper-100/10 py-24 md:py-32">
      <div className="container-page">
        <h2 id="contact-title" className="type-display max-w-[12ch] text-[clamp(3.75rem,11vw,11rem)]">
          {contact.title}
        </h2>

        <div className="mt-12 grid gap-12 md:mt-16 lg:grid-cols-12 lg:gap-16">
          <p className="max-w-[34ch] text-xl leading-relaxed text-graphite-300 md:text-[1.375rem] lg:col-span-5">
            {contact.description}
          </p>

          <div className="lg:col-span-7">
            <p className="type-label text-graphite-400">{contact.emailLabel}</p>
            <CopyEmail
              email={contact.email}
              copyLabel={contact.copy}
              copiedLabel={contact.copied}
              className="mt-2 border-b border-paper-100/20 pb-6"
            />

            <p className="type-label mt-8 text-graphite-400">{contact.channels}</p>
            <ul className="mt-2">
              {channels.map((channel) => (
                <li key={channel.label}>
                  <a
                    href={channel.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group grid grid-cols-[1.25rem_6.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-paper-100/10 py-4 transition-colors hover:text-signal"
                  >
                    <UiIcon name={channel.icon} className="h-[1.1rem] w-[1.1rem]" />
                    <span className="font-medium">{channel.label}</span>
                    <span className="truncate text-graphite-300 transition-colors group-hover:text-signal">
                      {channel.text}
                    </span>
                    {/* Opens in a new tab */}
                    <Arrow direction="up-right" className="text-graphite-400 transition-colors group-hover:text-signal" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
