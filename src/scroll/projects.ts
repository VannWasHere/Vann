import { createEngine } from './engine'
import { handleLinks, landOnHash } from './navigate'
import { belt } from './scenes/belt'
import { deck } from './scenes/deck'
import { pull } from './scenes/pull'
import { strip } from './scenes/strip'

/** The projects page's scenes. Returns a function that stops them and leaves the page as it was. */
export function start() {
  const cards = deck()
  const games = strip()
  const engine = createEngine([pull(), cards.scene, belt(), games.scene])
  const release = [handleLinks(engine), landOnHash(engine), cards.connect(engine), games.connect(engine)]
  return () => {
    for (const undo of release) undo()
    engine.stop()
  }
}
