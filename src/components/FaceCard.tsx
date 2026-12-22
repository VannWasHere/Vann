import type { ArchiveFace, ProjectFace } from '../three/textures/faces'
import type { Project } from '../lib/projects'
import Barcode from './Barcode'
import ProjectImage from './ProjectImage'
import Stamp from './Stamp'
import { cn } from '../utils'

export type Slide =
  | { kind: 'project'; project: Project; face: ProjectFace }
  | { kind: 'archive'; face: ArchiveFace }

/**
 * DOM twin of a box face, drawn with the same layout as the 3D texture
 * (src/three/textures/faces.ts). It makes up the prerendered box and the whole
 * experience on devices without WebGL. Sizes are in container units, so it
 * scales like a texture.
 */
export default function FaceCard({ slide, className }: { slide: Slide; className?: string }) {
  return (
    // The container and the padding live on separate elements: cq units in an
    // element's own padding resolve against the *parent* container
    <div className={cn('relative aspect-square bg-kraft text-ink [container-type:size]', className)}>
      {slide.kind === 'project' ? (
        <div className="h-full p-[7cqw]">
          <ProjectLabel slide={slide} />
        </div>
      ) : (
        <ArchiveLabel face={slide.face} />
      )}
    </div>
  )
}

function ProjectLabel({ slide }: { slide: Extract<Slide, { kind: 'project' }> }) {
  const { face, project } = slide
  return (
    // Laid out on drawProjectFace's grid (1000 texture units = 100cqw): content
    // spans 112–888, the screenshot 240–590, the title's baseline sits at 702
    <div className="flex h-full flex-col border-[0.3cqw] border-ink bg-[#fbfaf6] px-[3.9cqw] pt-[3.7cqw] pb-[2.3cqw]">
      <div className="flex justify-between font-mono text-[2.7cqw] font-semibold tracking-[0.15em]">
        <span>{face.pkg}</span>
        <span>{face.year}</span>
      </div>
      <div className="mt-[1.9cqw] h-[0.3cqw] bg-ink" />
      <div className="mt-[1.8cqw] flex justify-between font-mono text-[2.1cqw] tracking-[0.16em] text-ink-muted uppercase">
        <span>{face.type}</span>
        <span>{face.tracking}</span>
      </div>
      <div className="mt-[1.8cqw] h-[35cqw] shrink-0 overflow-hidden border-[0.3cqw] border-ink">
        <ProjectImage project={project} sizes="(min-width: 768px) 32vw, 60vw" className="h-full w-full object-cover" onBox />
      </div>
      {/* Size, tracking and leading match the texture's title, so both wrap alike */}
      <p className="type-display mt-[2.9cqw] -ml-[0.2cqw] line-clamp-2 text-[10.5cqw]">{face.title}</p>
      <p className="mt-auto truncate font-mono text-[2.1cqw] tracking-[0.12em] text-ink-muted uppercase">
        {face.tech.join(', ')}
      </p>
      <div className="relative mt-[1.4cqw] flex">
        <Barcode value={face.tracking} className="h-[4.6cqw] w-[33cqw]" />
        {/* Where the texture stamps it: centred 81% of the way across the label */}
        <Stamp className="absolute top-[43.5%] left-[81.4%] -translate-x-1/2 -translate-y-1/2 text-[2.4cqw] text-signal">
          {face.stamp}
        </Stamp>
      </div>
    </div>
  )
}

// Canvas colours, so the twin prints exactly like the texture
const INK = '#0e0e0c'
const RED = '#ef4444'
// Handling marks on the right flap are centred on this line
const CX = 772
// Mono characters are 0.6em wide; the call to action is set at 21 units with 3.5 of tracking
const CTA_ADVANCE = 0.6 * 21 + 3.5

/**
 * The box's top, laid out like drawArchiveFace (1000 texture units = 100cqw):
 * a shipping label on the left flap, handling marks printed on the right one.
 * The label flows, so its title can wrap; the marks are an SVG drawn with the
 * texture's own coordinates.
 */
function ArchiveLabel({ face }: { face: ArchiveFace }) {
  const cta = face.cta.toUpperCase()
  const ctaWidth = cta.length * CTA_ADVANCE
  const arrow = CX - 26 + ctaWidth / 2 + 14
  const fields = [
    ['From', face.from],
    ['To', face.to],
    ['Contents', face.contents],
  ]

  return (
    <>
      {/* Margins put each baseline where the texture draws it: both fonts sit
          0.86em down a line set at leading-none, the title 0.79em down its own */}
      <div className="absolute top-[9cqw] left-[7cqw] h-[82cqw] w-[32cqw] border-[length:0.3cqw] border-ink bg-[#fbfaf6] px-[2.7cqw]">
        <p className="type-display mt-[3.78cqw] line-clamp-3 text-[7.6cqw]">{face.title}</p>
        <div className="mt-[7cqw] h-[0.3cqw] bg-ink" />
        <dl className="font-mono leading-none uppercase">
          {fields.map(([label, value], i) => (
            <div key={label}>
              <dt className={cn('text-[1.9cqw] font-medium tracking-[0.158em] text-ink-muted', i ? 'mt-[3.82cqw]' : 'mt-[3.27cqw]')}>
                {label}
              </dt>
              <dd className="mt-[1.58cqw] truncate text-[2.5cqw] font-[650] tracking-[0.04em]">{value}</dd>
            </div>
          ))}
        </dl>
        <Barcode value={face.tracking} className="absolute top-[66.7cqw] left-[2.7cqw] h-[8.4cqw] w-[26cqw]" />
        <p className="absolute top-[76.38cqw] left-[2.7cqw] font-mono text-[2cqw] leading-none font-semibold tracking-[0.2em]">
          {face.tracking}
        </p>
      </div>

      <svg viewBox="0 0 1000 1000" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
        {/* This side up */}
        <g fill="none" stroke={INK} strokeWidth="9" strokeLinecap="square">
          {[-34, 34].map((offset) => (
            <path key={offset} d={`M${CX + offset} 216V116M${CX + offset - 22} 138L${CX + offset} 114L${CX + offset + 22} 138`} />
          ))}
          <path d={`M${CX - 70} 236H${CX + 70}`} />
        </g>
        <text x={CX} y="290" textAnchor="middle" fill={INK} fontSize="19" fontWeight="650" letterSpacing="3" className="font-mono">
          THIS SIDE UP
        </text>

        {/* Fragile: a cracked glass */}
        <g fill="none" stroke={RED} strokeLinejoin="round">
          <path
            strokeWidth="8"
            d={`M${CX - 44} 360L${CX + 44} 360Q${CX + 46} 452 ${CX} 460Q${CX - 46} 452 ${CX - 44} 360M${CX} 460V510M${CX - 32} 512H${CX + 32}`}
          />
          <path strokeWidth="5" d={`M${CX - 8} 364L${CX + 6} 386L${CX - 6} 402L${CX + 8} 422`} />
        </g>
        <text x={CX} y="616" textAnchor="middle" fill={RED} fontSize="84" style={{ fontFamily: 'var(--font-sans)', fontStretch: '75%', fontWeight: 640 }}>
          FRAGILE
        </text>
        <text x={CX} y="660" textAnchor="middle" fill={RED} fontSize="17" fontWeight="650" letterSpacing="3" className="font-mono">
          {face.note.toUpperCase().replace(/^FRAGILE\s*[—-]\s*/, '')}
        </text>

        {/* Call to action, underlined, with an arrow */}
        <text x={CX - 26} y="836" textAnchor="middle" fill={INK} fontSize="21" fontWeight="700" letterSpacing="3.5" className="font-mono">
          {cta}
        </text>
        <path
          fill="none"
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="square"
          d={`M${arrow} 829h40m-12.8 -12.8l12.8 12.8l-12.8 12.8`}
        />
        <rect x={CX - ctaWidth / 2 - 26} y="856" width={ctaWidth + 80} height="3" fill={INK} />
      </svg>
    </>
  )
}
