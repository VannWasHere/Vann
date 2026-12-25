import { useEffect } from 'react'
import { CINE } from '../lib/scenes'

type ScrollScenesProps = {
  /** Dynamic import of the page's scenes: Lenis and the scenes stay out of the page bundle */
  load: () => Promise<{ start: () => () => void }>
}

/** Leaves the page as plain sections (the `cine` variant in src/scenes.css). */
const goStatic = () => {
  document.documentElement.dataset.motion = 'reduce'
}

/**
 * Starts the page's scroll scenes once it has hydrated, and stops them if the
 * visitor turns on reduced motion or the window gets too short for them.
 */
export default function ScrollScenes({ load }: ScrollScenesProps) {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('motion') === 'reduce') goStatic()

    const query = window.matchMedia(CINE)
    let stop: (() => void) | null = null
    let run = 0

    const update = async () => {
      const current = ++run
      stop?.()
      stop = null
      if (!query.matches || document.documentElement.dataset.motion === 'reduce') return
      try {
        const scenes = await load()
        if (current === run) stop = scenes.start()
      } catch (error) {
        console.warn('[scroll] scenes failed to start', error)
        goStatic()
      }
    }

    void update()
    query.addEventListener('change', update)
    return () => {
      run++
      query.removeEventListener('change', update)
      stop?.()
    }
  }, [load])

  return null
}
