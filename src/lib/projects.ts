import content from '../data/content.json'

export type GroupId = 'current' | 'client' | 'games' | 'side'
export type Status = keyof typeof content.work.status

export type ImageSet = {
  width: number
  height: number
  avif: Record<string, string>
  webp: Record<string, string>
  placeholder: string
}

/** One entry of src/data/projects.json. File order is page order. */
export type ProjectEntry = {
  slug: string
  title: string
  group: GroupId
  /** One of the five on the home page's box */
  box?: boolean
  /** Who it was made for, as it reads after "For"; empty for my own projects */
  for: string
  year: string
  status: Status
  /** One line that leads the description on the bigger cards and captions the box */
  summary?: string
  description: string
  tech: string[]
  link: string
  /** Public source code */
  code: string
  /** What the screenshot shows; required when there is one */
  alt?: string
}

/** An entry as the pages get it, joined with its images by scripts/project-data.ts */
export type Project = ProjectEntry & {
  /** Shipping-style number, e.g. VN-2609: the year and the position in the file */
  tracking: string
  image?: ImageSet
}

/** What the home page knows about a group: its size and the first few names */
export type GroupSummary = { id: GroupId; count: number; titles: string[] }

/** Faces of the box that hold a project; the sixth is the archive label. */
export const CUBE_SLOTS = 5

const IMAGE_ROOT = '/img/projects/'

export function srcSet(files: Record<string, string>) {
  return Object.entries(files)
    .map(([width, file]) => `${IMAGE_ROOT}${file} ${width}w`)
    .join(', ')
}

const byWidth = (files: Record<string, string>) => Object.keys(files).sort((a, b) => Number(a) - Number(b))

/** URL of the widest rendition in a set. */
export function largestSrc(files: Record<string, string>) {
  return `${IMAGE_ROOT}${files[byWidth(files).at(-1)!]}`
}

/** Smallest and largest WebP, for canvas textures (WebP decodes everywhere). */
export function textureSources({ image }: Project) {
  if (!image) return undefined
  const widths = byWidth(image.webp)
  return {
    small: `${IMAGE_ROOT}${image.webp[widths[0]]}`,
    large: `${IMAGE_ROOT}${image.webp[widths.at(-1)!]}`,
  }
}

/** What the box is stamped with, and what to tell visitors when there's nothing to click */
export const statusText: Record<Status, { stamp: string; note?: string }> = content.work.status

/** "For Lippo Malls Indonesia", or "Own project" */
export function madeFor(project: Project) {
  return project.for ? `For ${project.for}` : content.work.own
}

/** The summary and the description as one paragraph, for cards without room for both */
export function fullText({ summary, description }: Project) {
  return summary ? `${summary} ${description}` : description
}

/** Typographic stand-in when a project has no screenshot. */
export function initials(title: string) {
  const letters = title
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0]?.toUpperCase())
    .join('')
  return letters || 'WIP'
}
