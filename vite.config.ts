import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { loadProjects, projectData } from './scripts/project-data.ts'
import { fullText } from './src/lib/projects.ts'

const root = import.meta.dirname

type PageMeta = { path: string; title: string; description: string; label?: string }
type Content = {
  meta: {
    siteName: string
    siteUrl: string
    locale: string
    language: string
    image: { path: string; width: number; height: number; alt: string }
    person: {
      givenName: string
      familyName: string
      locality: string
      country: string
      alumniOf: string
      knowsAbout: string[]
    }
    pages: Record<string, PageMeta>
  }
  hero: { name: string; alias: string; role: string; lead: string }
  contact: { email: string }
  footer: { github: string; linkedin: string }
}
type Skills = { categories: { skills: { name: string }[] }[] }
type Role = { company: string; year: string }

const readData = <T>(file: string) => JSON.parse(readFileSync(resolve(root, 'src/data', file), 'utf8')) as T

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The share image's address, versioned by its bytes so social networks refetch it after a change */
function shareImage({ meta }: Content) {
  const file = resolve(root, 'public', `.${meta.image.path}`)
  if (!existsSync(file)) return null
  const version = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10)
  return `${new URL(meta.image.path, meta.siteUrl).href}?v=${version}`
}

/**
 * schema.org JSON-LD: the home page is a ProfilePage about Justine, the
 * archive a CollectionPage listing every project. Nodes share @ids, so search
 * engines can join them up into one person and one site.
 */
function structuredData(content: Content, pageId: string) {
  const { meta, hero, contact, footer } = content
  const page = meta.pages[pageId]
  const home = new URL('/', meta.siteUrl).href
  const url = new URL(page.path, meta.siteUrl).href
  const ref = (name: string) => ({ '@id': `${home}#${name}` })

  if (pageId === 'home') {
    const skills = readData<Skills>('skills.json').categories.flatMap((category) => category.skills.map((s) => s.name))
    const current = readData<Role[]>('experience.json').filter((role) => /present$/i.test(role.year))
    const employers = [...new Set(current.map((role) => role.company))]

    return [
      {
        '@type': 'WebSite',
        ...ref('website'),
        url: home,
        name: meta.siteName,
        alternateName: hero.alias,
        inLanguage: meta.language,
        publisher: ref('person'),
      },
      {
        '@type': 'ProfilePage',
        '@id': `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage: meta.language,
        isPartOf: ref('website'),
        mainEntity: {
          '@type': 'Person',
          ...ref('person'),
          name: hero.name,
          alternateName: hero.alias,
          givenName: meta.person.givenName,
          familyName: meta.person.familyName,
          jobTitle: hero.role,
          description: hero.lead,
          url: home,
          email: `mailto:${contact.email}`,
          address: { '@type': 'PostalAddress', addressLocality: meta.person.locality, addressCountry: meta.person.country },
          worksFor: employers.map((name) => ({ '@type': 'Organization', name })),
          alumniOf: { '@type': 'CollegeOrUniversity', name: meta.person.alumniOf },
          knowsAbout: [...meta.person.knowsAbout, ...skills],
          sameAs: [footer.github, footer.linkedin],
        },
      },
    ]
  }

  if (pageId === 'projects') {
    const projects = loadProjects()
    return [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage: meta.language,
        isPartOf: ref('website'),
        about: { '@type': 'Person', ...ref('person'), name: hero.name, url: home },
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: hero.name, item: home },
            { '@type': 'ListItem', position: 2, name: page.label ?? page.title, item: url },
          ],
        },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: projects.length,
          itemListElement: projects.map((project, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            item: {
              '@type': 'CreativeWork',
              // Each card on the archive carries the project's slug as its id
              '@id': `${url}#${project.slug}`,
              url: `${url}#${project.slug}`,
              name: project.title,
              description: fullText(project),
              dateCreated: project.year,
              keywords: project.tech.join(', '),
              creator: ref('person'),
              ...(project.link || project.code ? { sameAs: project.link || project.code } : {}),
            },
          })),
        },
      },
    ]
  }

  return []
}

function renderMeta(content: Content, pageId: string) {
  const { meta, hero } = content
  const page = meta.pages[pageId]
  if (!page) throw new Error(`[site-meta] no meta.pages.${pageId} in content.json`)
  if (!meta.siteUrl) throw new Error('[site-meta] meta.siteUrl is missing from content.json')

  const url = new URL(page.path, meta.siteUrl).href
  const indexed = pageId !== 'notFound'
  const image = shareImage(content)
  const tag = (attribute: 'name' | 'property', key: string, value: string | number) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(String(value))}" />`

  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    tag('name', 'description', page.description),
    tag('name', 'author', hero.name),
    // Lets search results show the share image large
    tag('name', 'robots', indexed ? 'max-image-preview:large' : 'noindex'),
    ...(indexed ? [`<link rel="canonical" href="${escapeHtml(url)}" />`] : []),
    tag('property', 'og:type', pageId === 'home' ? 'profile' : 'website'),
    tag('property', 'og:site_name', meta.siteName),
    tag('property', 'og:title', page.title),
    tag('property', 'og:description', page.description),
    tag('property', 'og:url', url),
    tag('property', 'og:locale', meta.locale),
  ]
  if (pageId === 'home') {
    tags.push(
      tag('property', 'profile:first_name', meta.person.givenName),
      tag('property', 'profile:last_name', meta.person.familyName),
      tag('property', 'profile:username', hero.alias)
    )
  }
  // X falls back to the og: title, description and image
  tags.push(tag('name', 'twitter:card', image ? 'summary_large_image' : 'summary'))
  if (image) {
    tags.push(
      tag('property', 'og:image', image),
      tag('property', 'og:image:type', 'image/png'),
      tag('property', 'og:image:width', meta.image.width),
      tag('property', 'og:image:height', meta.image.height),
      tag('property', 'og:image:alt', meta.image.alt),
      tag('name', 'twitter:image:alt', meta.image.alt)
    )
  }

  const graph = structuredData(content, pageId)
  if (graph.length) {
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    // Escaping "<" keeps a stray "</script>" in the copy from closing the tag early
    tags.push(`<script type="application/ld+json">${json.replace(/</g, '\\u003c')}</script>`)
  }

  return tags.join('\n    ')
}

/**
 * Fills each page's <!--meta:pageId--> marker from src/data/content.json, so
 * titles, descriptions, Open Graph and JSON-LD live next to the rest of the copy.
 */
function siteMeta(): Plugin {
  return {
    name: 'vann:site-meta',
    transformIndexHtml(html) {
      const content = JSON.parse(readFileSync(resolve(root, 'src/data/content.json'), 'utf8')) as Content
      return html.replace(/<!--meta:(\w+)-->/, (_, pageId: string) => renderMeta(content, pageId))
    },
  }
}

/**
 * Makes `vite preview` behave like the Vercel deployment: /projects redirects
 * to /projects/, and unknown URLs get the prerendered 404 page.
 */
function previewLikeVercel(): Plugin {
  return {
    name: 'vann:preview-like-vercel',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/projects') {
          res.writeHead(308, { Location: '/projects/' }).end()
          return
        }
        next()
      })
      // Runs after static files and Vite's HTML fallback (which has already
      // rewritten /projects/ to /projects/index.html), so it only sees misses
      return () => {
        const outDir = resolve(server.config.root, server.config.build.outDir)
        server.middlewares.use((req, res, next) => {
          const path = new URL(req.url ?? '/', 'http://localhost').pathname
          if (path.endsWith('.html') && existsSync(resolve(outDir, `.${path}`))) {
            next()
            return
          }
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(readFileSync(resolve(outDir, '404.html')))
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  // Real multi-page site: unknown URLs 404 instead of falling back to index.html
  appType: 'mpa',
  build: {
    // The lazily loaded three.js chunk is the only one near this size
    chunkSizeWarningLimit: 700,
    manifest: !isSsrBuild,
    rolldownOptions: isSsrBuild
      ? undefined
      : {
          input: {
            home: resolve(root, 'index.html'),
            projects: resolve(root, 'projects/index.html'),
            notFound: resolve(root, '404.html'),
          },
        },
  },
  plugins: [
    tailwindcss(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    projectData(),
    siteMeta(),
    previewLikeVercel(),
  ],
}))
