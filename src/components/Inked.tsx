/** Text the scroll scenes ink in word by word (src/scroll/scenes/ink.ts). */
export default function Inked({ children }: { children: string }) {
  return children.split(' ').map((word, i, words) => (
    <span key={i} data-word>
      {word}
      {i < words.length - 1 && ' '}
    </span>
  ))
}
