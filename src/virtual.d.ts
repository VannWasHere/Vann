// Served by the project-data plugin (scripts/project-data.ts)

declare module 'virtual:projects' {
  export const projects: import('./lib/projects').Project[]
}

declare module 'virtual:projects/home' {
  export const boxProjects: import('./lib/projects').Project[]
  export const groups: import('./lib/projects').GroupSummary[]
  export const total: number
}
