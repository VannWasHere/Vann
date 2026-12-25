import { createEngine } from './engine'
import { handleLinks } from './navigate'
import { arrival } from './scenes/arrival'
import { ink } from './scenes/ink'
import { opening } from './scenes/opening'
import { boxReel } from './scenes/reel'
import { route } from './scenes/route'

/** The home page's scenes. Returns a function that stops them and leaves the page as it was. */
export function start() {
  const hero = opening()
  const box = boxReel()
  const engine = createEngine([hero.scene, box.scene, ink(), route(), arrival()])
  const release = [handleLinks(engine), hero.connect(engine), box.connect(engine)]
  return () => {
    for (const undo of release) undo()
    engine.stop()
  }
}
