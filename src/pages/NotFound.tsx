import content from '../data/content.json'
import Nav from '../components/Nav'

const page = content.notFound

/** Shipped as static HTML + CSS — no JavaScript on this page. */
export default function NotFound() {
  return (
    <>
      <Nav home={false} />
      <main id="main" className="container-page flex min-h-[calc(100dvh-3.5rem)] flex-col justify-center py-16">
        <p aria-hidden className="type-display text-[clamp(7rem,30vw,22rem)] leading-[0.8] text-paper-100">
          404
          <span className="ml-[0.04em] inline-block size-[0.17em] bg-signal" />
        </p>
        <h1 className="type-statement mt-8 text-[clamp(2.25rem,5vw,4rem)]">{page.title}</h1>
        <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-graphite-300">{page.body}</p>
        <a
          href="/"
          className="mt-10 inline-flex h-12 w-fit items-center bg-paper-100 px-6 font-medium text-ink transition-colors hover:bg-signal"
        >
          {page.cta}
        </a>
      </main>
    </>
  )
}
