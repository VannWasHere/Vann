import { useEffect, useState } from 'react'
import content from '../data/content.json'
import { MonogramMark } from './Glyphs'
import { cn } from '../utils'

const { nav, hero, contact } = content

// Section ids in page order, plus the hero so nothing is highlighted while it's on screen
const TRACKED = ['top', ...nav.items.map((item) => item.href.slice(1))]

function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    const sections = TRACKED.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el)
    // A thin band across the middle of the viewport decides which section is "current".
    // The scroll scenes slide one section over another, so of two the later one is in front.
    const inBand = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) inBand.add(target.id)
          else inBand.delete(target.id)
        }
        const current = TRACKED.findLast((id) => inBand.has(id))
        if (current) setActive(current)
      },
      { rootMargin: '-45% 0px -50% 0px' }
    )
    for (const section of sections) observer.observe(section)
    return () => observer.disconnect()
  }, [enabled])

  return active
}

/** Availability marker: a small red square, the mark's box at dot size. */
export function StatusDot({ className }: { className?: string }) {
  return <span aria-hidden className={cn('inline-block size-[7px] shrink-0 bg-signal', className)} />
}

const closeMenu = () => document.getElementById('site-menu')?.hidePopover()

/**
 * Sticky top bar. On the home page links are in-page anchors with a live
 * "current section" marker; elsewhere they point back to the home page.
 */
export default function Nav({ home = true }: { home?: boolean }) {
  const active = useActiveSection(home)
  const base = home ? '' : '/'

  return (
    <>
      <a
        href="#main"
        className="sr-only z-[60] bg-signal px-4 py-3 font-medium text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {nav.skip}
      </a>

      <header className="sticky top-0 z-50 border-b border-paper-100/10 bg-graphite-950">
        <div className="container-page flex h-14 items-center justify-between gap-6">
          <a
            href={home ? '#top' : '/'}
            className="group flex items-center gap-2.5"
            aria-label={home ? nav.home : nav.homePage}
          >
            <MonogramMark className="h-7 w-7" />
            <span className="type-display text-[1.5rem] leading-none">{hero.alias}</span>
          </a>

          <nav aria-label="Primary" className="hidden md:block">
            <ul className="flex items-center">
              {nav.items.map((item) => {
                const current = active === item.href.slice(1)
                return (
                  <li key={item.href}>
                    <a
                      href={`${base}${item.href}`}
                      aria-current={current ? 'location' : undefined}
                      className={cn(
                        'relative block px-3 py-2 text-[0.9375rem] font-medium transition-colors hover:text-paper-100',
                        current ? 'text-paper-100' : 'text-graphite-400'
                      )}
                    >
                      {item.label}
                      {current && <span aria-hidden className="absolute inset-x-3 -bottom-[9px] h-0.5 bg-signal" />}
                    </a>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-5">
            <span className="hidden items-center gap-2.5 text-[0.9375rem] font-medium text-paper-100 lg:flex">
              <StatusDot />
              {hero.status}
            </span>
            <button
              type="button"
              popoverTarget="site-menu"
              className="border border-paper-100/25 px-3.5 py-2 text-[0.9375rem] font-medium text-paper-100 transition-colors hover:border-paper-100/60 md:hidden"
            >
              {nav.menu}
            </button>
          </div>
        </div>
      </header>

      <div
        id="site-menu"
        popover="auto"
        className="menu-sheet fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-graphite-950 p-0 text-paper-100"
      >
        <div className="container-page flex h-full flex-col">
          <div className="flex h-14 items-center justify-between border-b border-paper-100/10">
            <span className="flex items-center gap-2.5">
              <MonogramMark className="h-7 w-7" />
              <span className="type-display text-[1.5rem] leading-none">{hero.alias}</span>
            </span>
            <button
              type="button"
              popoverTarget="site-menu"
              popoverTargetAction="hide"
              className="border border-paper-100/25 px-3.5 py-2 text-[0.9375rem] font-medium"
            >
              {nav.close}
            </button>
          </div>
          <nav aria-label="Menu" className="flex-1 py-6">
            <ul>
              {nav.items.map((item) => (
                <li key={item.href}>
                  <a
                    href={`${base}${item.href}`}
                    onClick={closeMenu}
                    className="type-display block border-b border-paper-100/10 py-3 text-[3.25rem]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="space-y-2 pb-8">
            <p className="flex items-center gap-2.5 font-medium">
              <StatusDot />
              {hero.status}
            </p>
            <a href={`mailto:${contact.email}`} className="block text-graphite-300 underline underline-offset-4">
              {contact.email}
            </a>
          </div>
        </div>
      </div>
    </>
  )
}
