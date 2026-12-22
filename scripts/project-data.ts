/**
 * Joins src/data/projects.json with the generated src/data/images.json and
 * serves the result to the pages as virtual modules:
 *
 *   virtual:projects        every project, for the archive page
 *   virtual:projects/home   the five on the box, and each group's size and
 *                           first names, so the home page doesn't download the
 *                           descriptions and placeholders it never shows
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { CUBE_SLOTS, type GroupId, type GroupSummary, type ImageSet, type Project, type ProjectEntry } from '../src/lib/projects.ts'

const DATA = resolve(import.meta.dirname, '../src/data')
const FILES = ['projects.json', 'images.json', 'content.json'].map((file) => resolve(DATA, file))
/** Names listed per group on the home page before "and 12 more" */
const NAMES = 3

/** Every project, joined with its images and numbered. Throws on data the pages can't show. */
export function loadProjects(): Project[] {
  const [entries, images, content] = FILES.map((file) => JSON.parse(readFileSync(file, 'utf8'))) as [
    ProjectEntry[],
    Record<string, ImageSet | undefined>,
    { work: { status: Record<string, unknown> }; archive: { groups: Record<string, unknown> } },
  ]

  return entries.map((entry, i) => {
    const { slug, group, status, year } = entry
    const image = images[slug]
    const fail = (problem: string) => new Error(`[projects] ${slug}: ${problem}`)
    if (entries.findIndex((other) => other.slug === slug) !== i) throw fail('this slug is used twice')
    if (!content.archive.groups[group]) throw fail(`unknown group "${group}" (see archive.groups in content.json)`)
    if (!content.work.status[status]) throw fail(`unknown status "${status}" (see work.status in content.json)`)
    if (image && !entry.alt) throw fail('has a screenshot but no "alt" text')
    return { ...entry, tracking: `VN-${year.slice(-2)}${String(i + 1).padStart(2, '0')}`, ...(image && { image }) }
  })
}

function summarise(projects: Project[]): GroupSummary[] {
  return [...new Set(projects.map((project) => project.group))].map((id: GroupId) => {
    const titles = projects.filter((project) => project.group === id).map((project) => project.title)
    // "and 1 more" would take as much room as the name itself
    return { id, count: titles.length, titles: titles.length <= NAMES + 1 ? titles : titles.slice(0, NAMES) }
  })
}

const MODULES: Record<string, (projects: Project[]) => Record<string, unknown>> = {
  'virtual:projects': (projects) => ({ projects }),
  'virtual:projects/home': (projects) => ({
    boxProjects: projects.filter((project) => project.box).slice(0, CUBE_SLOTS),
    groups: summarise(projects),
    total: projects.length,
  }),
}

export function projectData(): Plugin {
  return {
    name: 'vann:project-data',
    resolveId(id) {
      if (id in MODULES) return `\0${id}`
    },
    load(id) {
      const module = id.startsWith('\0') && MODULES[id.slice(1)]
      if (!module) return
      for (const file of FILES) this.addWatchFile(file)
      return Object.entries(module(loadProjects()))
        .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)}`)
        .join('\n')
    },
  }
}
