import { useTranslation } from '@biofigure-lab/i18n/react'
import { Ellipsis } from 'lucide-react'
import { useState, type ComponentProps, type KeyboardEvent } from 'react'

import { t as translate } from '@biofigure-lab/i18n'

import { cn } from '../../lib/cn'
import { DrawTile } from '../draw-tile/DrawTile'
import { Dialog } from '../dialog/Dialog'
import { Popover } from '../popover/Popover'
import { SearchField } from '../search-field/SearchField'
import { Tabs } from '../tabs/Tabs'
import { Tooltip } from '../tooltip/Tooltip'
import { useExpandedControls } from '../../lib/expanded-controls'
import { useEditorPhoneLayout } from '../../lib/use-media-query'
import { isHorizontal, uprightKind, type ChartKind, type UprightKind } from '../../lib/graph-kinds'

export { usesErrorBars, type ChartKind } from '../../lib/graph-kinds'

export type GraphType = { id: ChartKind; name: string; hint: string }
export type GraphFamily = { id: string; name: string; tab: string; types: GraphType[] }

type GraphFamilyId = 'individual' | 'box' | 'mean' | 'whole' | 'other'
type GraphTypeId = 'scatter' | 'dots-bars' | 'before-after' | 'dots-spread' | 'dots-box' | 'dots-violin' | 'floating' | 'box' | 'violin' | 'floating-h' | 'box-h' | 'violin-h' | 'bar' | 'point' | 'line' | 'bar-h' | 'point-h' | 'slope' | 'bar-line' | 'bar-stacked' | 'bar-grouped' | 'heatmap' | 'xy' | 'xy-line' | 'histogram' | 'ecdf' | 'ridgeline' | 'raincloud' | 'raincloud-h' | 'estimation' | 'volcano' | 'manhattan' | 'bland-altman' | 'survival' | 'forest' | 'pie' | 'donut' | 'area-stacked' | 'venn' | 'raster' | 'sankey' | 'dot-plot' | 'ellipses'

const graph = (id: GraphTypeId): GraphType => ({
  id,
  get name() {
    return translate(`graphTypePicker.type.${id}.name`, { ns: 'ui' })
  },
  get hint() {
    return translate(`graphTypePicker.type.${id}.hint`, { ns: 'ui' })
  },
})
const family = (id: GraphFamilyId, types: GraphType[]): GraphFamily => ({
  id,
  types,
  get name() {
    return translate(`graphTypePicker.family.${id}.name`, { ns: 'ui' })
  },
  get tab() {
    return translate(`graphTypePicker.family.${id}.tab`, { ns: 'ui' })
  },
})

export const GRAPH_FAMILIES: GraphFamily[] = [
  family('individual', [
      graph('scatter'),
      graph('dots-bars'),
      graph('before-after'),
      graph('dots-spread'),
      graph('dots-box'),
      graph('dots-violin'),
      graph('raincloud-h'),
      graph('raincloud'),
      graph('estimation'),
      graph('histogram'),
      graph('ecdf'),
      graph('ridgeline'),
  ]),
  family('box', [
      graph('floating'),
      graph('box'),
      graph('violin'),
      graph('floating-h'),
      graph('box-h'),
      graph('violin-h'),
  ]),
  family('mean', [
      graph('bar'),
      graph('point'),
      graph('line'),
      graph('bar-h'),
      graph('point-h'),
      graph('slope'),
      graph('bar-line'),
      graph('bar-grouped'),
  ]),
  family('whole', [
      graph('bar-stacked'),
      graph('pie'),
      graph('donut'),
      graph('area-stacked'),
  ]),
  family('other', [
      graph('heatmap'),
      graph('xy'),
      graph('xy-line'),
      graph('volcano'),
      graph('manhattan'),
      graph('bland-altman'),
      graph('survival'),
      graph('forest'),
      graph('venn'),
      graph('raster'),
      graph('sankey'),
      graph('dot-plot'),
      graph('ellipses'),
  ]),
]

export const GRAPH_TYPES: GraphType[] = GRAPH_FAMILIES.flatMap((family) => family.types)

export const COMMON_GRAPHS: ChartKind[] = ['bar', 'line', 'scatter']

export const graphType = (kind: ChartKind) => GRAPH_TYPES.find((type) => type.id === kind)

const familyIdOf = (kind: ChartKind) => GRAPH_FAMILIES.find((family) => family.types.some((type) => type.id === kind))?.id ?? 'individual'

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const Dot = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="1.5" fill="currentColor" stroke="none" />
const Dots = ({ at }: { at: number[][] }) => at.map(([x = 0, y = 0]) => <Dot key={`${x}-${y}`} x={x} y={y} />)
const Whisk = ({ x, a, b }: { x: number; a: number; b: number }) => <path d={`M${x} ${a}V${b}M${x - 2} ${a}h4M${x - 2} ${b}h4`} />
const BoxV = ({ x, lo, a, m, b, hi }: { x: number; lo: number; a: number; m: number; b: number; hi: number }) => (
  <>
    <path d={`M${x} ${lo}V${a}M${x} ${b}V${hi}M${x - 2} ${lo}h4M${x - 2} ${hi}h4`} />
    <rect x={x - 4} y={Math.min(a, b)} width="8" height={Math.abs(b - a)} />
    <path d={`M${x - 4} ${m}h8`} />
  </>
)
const Violin = ({ x, top, bottom, w }: { x: number; top: number; bottom: number; w: number }) => {
  const mid = (top + bottom) / 2
  return <path d={`M${x} ${top}C${x + w} ${top + 3} ${x + w} ${mid - 3} ${x + w * 0.3} ${mid}C${x + w} ${mid + 3} ${x + w} ${bottom - 3} ${x} ${bottom}C${x - w} ${bottom - 3} ${x - w} ${mid + 3} ${x - w * 0.3} ${mid}C${x - w} ${mid - 3} ${x - w} ${top + 3} ${x} ${top}Z`} />
}

export function GraphTypePicture({ kind: given, className }: { kind: ChartKind; className?: string }) {
  if (given === 'heatmap') return <HeatmapPicture className={className} />
  if (given === 'area-stacked') return <AreaPicture className={className} />
  if (given === 'pie' || given === 'donut') return <PiePicture className={className} donut={given === 'donut'} />
  if (given === 'venn') return <VennPicture className={className} />
  if (given === 'sankey') return <SankeyPicture className={className} />
  const kind = uprightKind(given)
  const picture = <UprightPicture kind={kind} />
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} {...line}>
      <path d="M3 2v25h31" />
      {isHorizontal(given) ? <g transform="matrix(0 -0.8 -1 0 30 29.4)">{picture}</g> : picture}
    </svg>
  )
}

const HEAT_SHADES = [
  [0.85, 0.35, 0.1, 0.55],
  [0.35, 0.85, 0.45, 0.2],
  [0.1, 0.45, 0.85, 0.65],
]
function HeatmapPicture({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} {...line}>
      {HEAT_SHADES.map((row, r) => row.map((shade, c) => <rect key={`${r}-${c}`} x={3 + c * 6.5} y={4 + r * 7} width="6.5" height="7" fill="currentColor" fillOpacity={shade} strokeWidth="0.75" />))}
      <rect x="31" y="4" width="3" height="21" strokeWidth="0.75" />
      <rect x="31" y="4" width="3" height="10" fill="currentColor" fillOpacity={0.7} stroke="none" />
    </svg>
  )
}

function PiePicture({ className, donut }: { className?: string; donut: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} {...line}>
      <path d="M18 15V3A12 12 0 0 1 29.4 18.7Z" fill="currentColor" fillOpacity={0.35} />
      <circle cx="18" cy="15" r="12" />
      <path d="M18 15V3M18 15l11.4 3.7M18 15l-7 9.7" />
      {donut && <circle cx="18" cy="15" r="5.5" fill="var(--color-panel, white)" />}
    </svg>
  )
}

function AreaPicture({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} {...line}>
      <path d="M3 2v25h31" />
      <path d="M4 27V21l8-2 8 1 7-3 6 1v9Z" fill="currentColor" fillOpacity={0.5} stroke="none" />
      <path d="M4 21V14l8-1 8-4 7 2 6-3v10l-6-1-7 3-8-1-8 2Z" fill="currentColor" fillOpacity={0.25} stroke="none" />
      <path d="M4 21l8-2 8 1 7-3 6 1M4 14l8-1 8-4 7 2 6-3M4 9l8-3 8-1 7-1 6 0" />
    </svg>
  )
}

function VennPicture({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} {...line}>
      <path d="M18 7.52A9 9 0 0 1 18 22.48A9 9 0 0 1 18 7.52Z" fill="currentColor" fillOpacity={0.35} stroke="none" />
      <circle cx="13" cy="15" r="9" />
      <circle cx="23" cy="15" r="9" />
    </svg>
  )
}

function SankeyPicture({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} {...line}>
      <path d="M5 3H31V9H5ZM5 9C18 9 18 16 31 16V19C18 19 18 12 5 12ZM5 14C18 14 18 9 31 9V14C18 14 18 20 5 20ZM5 22C18 22 18 19 31 19V24C18 24 18 27 5 27Z" fill="currentColor" fillOpacity={0.25} stroke="none" />
      <path d="M4 3v9M4 14v6M4 22v5M32 3v11M32 16v8" strokeWidth="2.5" strokeLinecap="butt" />
    </svg>
  )
}

const RASTER_ROWS = [
  [6, 11, 16, 18, 21, 27],
  [8, 15, 17, 20, 24, 30],
  [5, 12, 16, 19, 22, 31],
  [9, 15, 18, 21, 26],
]
function RasterTicks() {
  return (
    <>
      <path d="M14 2v25" strokeDasharray="2 1.5" strokeWidth="0.75" />
      <path d={RASTER_ROWS.map((row, r) => row.map((x) => `M${x} ${4 + r * 6}v4`).join('')).join('')} />
    </>
  )
}

function UprightPicture({ kind }: { kind: UprightKind }) {
  return (
    <>
      {kind === 'scatter' && <Dots at={[[9, 14], [11, 18], [8, 20], [10, 11], [25, 8], [27, 12], [24, 16], [28, 10], [17, 19], [18, 15]]} />}
      {kind === 'dots-bars' && (
        <>
          <rect x="6" y="14" width="9" height="13" />
          <rect x="21" y="8" width="9" height="19" />
          <Dots at={[[9, 11], [12, 17], [10, 21], [24, 5], [27, 11], [25, 16]]} />
        </>
      )}
      {kind === 'before-after' && (
        <>
          <path d="M9 20 27 10M9 14 27 18M9 23 27 22" />
          <Dots at={[[9, 20], [27, 10], [9, 14], [27, 18], [9, 23], [27, 22]]} />
        </>
      )}
      {kind === 'dots-spread' && <Dots at={[[6, 18], [9, 16], [12, 19], [7, 21], [11, 22], [9, 24], [22, 9], [25, 7], [28, 10], [23, 12], [27, 13], [25, 15]]} />}
      {kind === 'dots-box' && (
        <>
          <BoxV x={12} lo={22} a={17} m={14} b={11} hi={7} />
          <BoxV x={27} lo={24} a={19} m={16} b={13} hi={8} />
          <Dots at={[[9, 18], [15, 13], [13, 9], [24, 21], [30, 15], [28, 10]]} />
        </>
      )}
      {kind === 'dots-violin' && (
        <>
          <Violin x={12} top={6} bottom={25} w={5} />
          <Violin x={27} top={9} bottom={26} w={4} />
          <Dots at={[[10, 12], [14, 16], [11, 20], [25, 14], [29, 18], [26, 22]]} />
        </>
      )}
      {kind === 'raincloud' && (
        <>
          <path d="M11 6C17 9 17 22 11 25Z" />
          <path d="M26 9C31 12 31 23 26 26Z" />
          <path d="M8.5 13h2v6h-2zM9.5 10v3M9.5 19v3M23.5 15h2v6h-2zM24.5 12v3M24.5 21v3" />
          <Dots at={[[5, 9], [6, 14], [4, 18], [6, 21], [20, 12], [21, 17], [19, 20], [21, 24]]} />
        </>
      )}
      {kind === 'estimation' && (
        <>
          <path d="M33 2v25" />
          <path d="M10 10h23M19 18h14" strokeWidth="0.75" strokeDasharray="1.5 1.5" />
          <Dots at={[[6, 7], [8, 10], [6, 13], [8, 15], [15, 15], [17, 17], [15, 20], [17, 23]]} />
          <path d="M26 13v9M26.5 12c3 2 3 9 0 11" />
          <circle cx="26" cy="18" r="1.75" fill="currentColor" stroke="none" />
        </>
      )}
      {kind === 'floating' && (
        <>
          <rect x="7" y="11" width="9" height="13" />
          <path d="M7 17h9" />
          <rect x="21" y="5" width="9" height="15" />
          <path d="M21 12h9" />
        </>
      )}
      {kind === 'box' && (
        <>
          <BoxV x={12} lo={24} a={19} m={16} b={12} hi={6} />
          <BoxV x={27} lo={22} a={17} m={14} b={10} hi={5} />
        </>
      )}
      {kind === 'violin' && (
        <>
          <Violin x={12} top={5} bottom={25} w={6} />
          <Violin x={27} top={8} bottom={26} w={5} />
        </>
      )}
      {kind === 'bar' && (
        <>
          <rect x="6" y="14" width="7" height="13" />
          <rect x="15" y="7" width="7" height="20" />
          <rect x="24" y="11" width="7" height="16" />
        </>
      )}
      {kind === 'point' && (
        <>
          <Whisk x={9} a={10} b={20} />
          <Whisk x={18} a={14} b={24} />
          <Whisk x={27} a={6} b={14} />
          <Dots at={[[9, 15], [18, 19], [27, 10]]} />
        </>
      )}
      {kind === 'slope' && (
        <>
          <path d="M8 22 17 11l10 7" />
          <Whisk x={8} a={18} b={26} />
          <Whisk x={17} a={7} b={15} />
          <Whisk x={27} a={14} b={22} />
          {[[8, 22], [17, 11], [27, 18]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2" fill="var(--color-panel, white)" />)}
        </>
      )}
      {kind === 'bar-line' && (
        <>
          <path d="M33 2v25" />
          <rect x="6" y="9" width="6" height="18" fill="currentColor" fillOpacity={0.25} />
          <rect x="15" y="15" width="6" height="12" fill="currentColor" fillOpacity={0.25} />
          <rect x="24" y="19" width="6" height="8" fill="currentColor" fillOpacity={0.25} />
          <path d="M9 18 18 10l9-4" />
          <Dots at={[[9, 18], [18, 10], [27, 6]]} />
        </>
      )}
      {kind === 'bar-stacked' && (
        <>
          {[[6, 18, 11, 5], [15, 20, 14, 8], [24, 16, 10, 4]].map(([x = 0, a = 0, b = 0, c = 0]) => (
            <g key={x}>
              <rect x={x} y={a} width="7" height={27 - a} fill="currentColor" />
              <rect x={x} y={b} width="7" height={a - b} fill="currentColor" fillOpacity={0.35} />
              <rect x={x} y={c} width="7" height={b - c} />
            </g>
          ))}
        </>
      )}
      {kind === 'bar-grouped' && (
        <>
          {[[5, 13, 17], [19, 7, 15]].map(([x = 0, a = 0, b = 0]) => (
            <g key={x}>
              <rect x={x} y={a} width="6" height={27 - a} />
              <rect x={x + 6} y={b} width="6" height={27 - b} fill="currentColor" fillOpacity={0.3} />
            </g>
          ))}
        </>
      )}
      {kind === 'histogram' && (
        <>
          {[[5, 21], [10, 15], [15, 8], [20, 11], [25, 18], [30, 23]].map(([x = 0, y = 0]) => <rect key={x} x={x} y={y} width="5" height={27 - y} />)}
        </>
      )}
      {kind === 'ecdf' && <path d="M4 26h5v-3h3v-4h3v-6h3v-4h4v-3h4v-2h7" />}
      {kind === 'ridgeline' && (
        <>
          <path d="M4 12h5c3 0 4-8 7-8s4 8 7 8h11" fill="var(--color-panel, white)" />
          <path d="M4 19h9c3 0 4-9 7-9s3 9 6 9h8" fill="var(--color-panel, white)" />
          <path d="M4 26h3c3 0 4-8 7-8s5 8 8 8h12" fill="var(--color-panel, white)" />
        </>
      )}
      {kind === 'xy' &&<Dots at={[[7, 23], [10, 19], [13, 21], [15, 15], [19, 16], [21, 11], [25, 12], [28, 7], [31, 8]]} />}
      {kind === 'xy-line' && (
        <>
          <path d="M6 24 10 20 15 14 22 10 32 8" />
          <Dots at={[[6, 24], [10, 20], [15, 14], [22, 10], [32, 8]]} />
        </>
      )}
      {kind === 'raster' && <RasterTicks />}
      {kind === 'volcano' && (
        <>
          <path d="M3 20h31M13 2v25M24 2v25" strokeDasharray="1.5 1.5" strokeWidth="0.75" />
          <Dots at={[[16, 24], [19, 23], [21, 25], [18, 21], [15, 22], [8, 8], [6, 13], [10, 15], [28, 6], [31, 11], [27, 14]]} />
        </>
      )}
      {kind === 'manhattan' && (
        <>
          <path d="M3 8h31" strokeDasharray="1.5 1.5" strokeWidth="0.75" />
          {[6, 10, 14, 18, 22, 26, 30].map((x, i) => (
            <path key={x} d={`M${x} 25V${i === 3 ? 5 : 21 - (i % 3) * 2}`} strokeWidth="2.5" strokeOpacity={i % 2 ? 0.4 : 1} />
          ))}
        </>
      )}
      {kind === 'bland-altman' && (
        <>
          <path d="M3 15h31" strokeWidth="0.75" />
          <path d="M3 7h31M3 23h31" strokeDasharray="1.5 1.5" strokeWidth="0.75" />
          <Dots at={[[7, 13], [10, 17], [13, 12], [16, 16], [19, 14], [22, 18], [25, 11], [28, 15], [31, 19]]} />
        </>
      )}
      {kind === 'survival' && (
        <>
          <path d="M3 5h8v5h6v6h6v5h9" />
          <path d="M3 5h13v3h9v4h7" />
          <path d="M28 10v4M20 19v4" />
        </>
      )}
      {kind === 'forest' && (
        <>
          <path d="M20 3v23" strokeDasharray="2 1.5" />
          <path d="M9 6h12M14 11h12M7 16h10" />
          <rect x="13.5" y="4.5" width="3" height="3" fill="currentColor" />
          <rect x="18.5" y="9.5" width="3" height="3" fill="currentColor" />
          <rect x="10.5" y="14.5" width="3" height="3" fill="currentColor" />
          <path d="M11 22.5 15.5 20.5 20 22.5 15.5 24.5Z" fill="currentColor" />
        </>
      )}
      {kind === 'dot-plot' && (
        <>
          {[9, 18, 27].map((x, i) =>
            [8, 16, 24].map((y, j) => <circle key={`${x}-${y}`} cx={x} cy={y} r={[3, 1.2, 2, 1, 3.2, 1.6, 2.2, 1, 2.8][i * 3 + j]} fill="currentColor" fillOpacity={0.35 + ((i + j) % 3) * 0.3} stroke="none" />),
          )}
        </>
      )}
      {kind === 'ellipses' && (
        <>
          <ellipse cx="12" cy="18" rx="8" ry="5" transform="rotate(-30 12 18)" />
          <ellipse cx="25" cy="11" rx="7" ry="4.5" transform="rotate(20 25 11)" strokeOpacity={0.55} />
          <Dots at={[[8, 20], [11, 17], [14, 18], [16, 14], [10, 22], [22, 10], [25, 12], [28, 11], [24, 8]]} />
        </>
      )}
      {kind === 'line' && (
        <>
          <path d="M8 21 17 12l9 4 6-9" />
          <Dots at={[[8, 21], [17, 12], [26, 16], [32, 7]]} />
        </>
      )}
    </>
  )
}

function radioKeys(event: KeyboardEvent<HTMLElement>, types: GraphType[], index: number, pick: (kind: ChartKind) => void) {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (step === 0) return
  event.preventDefault()
  const next = (index + step + types.length) % types.length
  const type = types[next]
  if (type) pick(type.id)
  event.currentTarget.closest('[role=radiogroup]')?.querySelectorAll<HTMLElement>('[role=radio]')[next]?.focus()
}

function MoreTile(props: ComponentProps<'button'>) {
  const { t } = useTranslation('ui')
  return (
    <button
      type="button"
      aria-label={t('graphTypePicker.moreGraphs')}
      data-feature-tip="more-graphs"
      {...props}
      className="group flex aspect-square min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong p-2 text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-accent hover:text-foreground data-popup-open:bg-accent"
    >
      <span className="flex w-3/5 flex-1 items-center justify-center">
        <Ellipsis className="size-5" aria-hidden="true" />
      </span>
      <span className="text-xs">{t('graphTypePicker.more')}</span>
    </button>
  )
}

function NamedTile({ type, on, onPick }: { type: GraphType; on: boolean; onPick: (kind: ChartKind) => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      title={type.hint}
      aria-description={type.hint}
      onClick={() => onPick(type.id)}
      className={cn(
        'flex aspect-square min-w-0 flex-col items-center justify-center gap-2 rounded-md border px-1 py-2 transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-ring',
        on ? 'border-primary/25 bg-primary-subtle text-primary-subtle-foreground hover:bg-primary-subtle-hover' : 'border-border-strong bg-panel text-foreground hover:bg-muted',
      )}
    >
      <span className="size-11 shrink-0 [&>svg]:size-full">
        <GraphTypePicture kind={type.id} />
      </span>
      <span className={cn('w-full truncate text-center text-[11px] leading-tight', !on && 'text-muted-foreground')}>{type.name}</span>
    </button>
  )
}

const loose = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const matches = (type: GraphType, query: string) => [type.name, type.hint].some((text) => loose(text).includes(loose(query)))

function AllGraphs({ value, onPick, fill = false }: { value?: ChartKind; onPick: (kind: ChartKind) => void; fill?: boolean }) {
  const { t } = useTranslation('ui')
  const [family, setFamily] = useState(familyIdOf(value ?? 'bar'))
  const [query, setQuery] = useState('')
  const searching = query.trim() !== ''
  const shown = GRAPH_FAMILIES.map((f) => ({ ...f, types: f.types.filter((type) => matches(type, query)) })).filter((f) => f.types.length > 0 && (searching || f.id === family))
  return (
    <div data-feature-tip-show={fill ? undefined : 'more-graphs'} data-feature-tip-dot={fill ? undefined : 'above'} className={cn('flex max-w-full flex-col gap-2', fill ? 'w-full' : 'w-[300px]')}>
      <Tabs label={t('graphTypePicker.familyLabel')} variant="segmented" value={family} onValueChange={setFamily} tabs={GRAPH_FAMILIES.map((f) => ({ value: f.id, label: f.tab }))} />
      <SearchField value={query} onValueChange={setQuery} placeholder={t('graphTypePicker.searchPlaceholder')} label={t('graphTypePicker.searchLabel')} />
      <div className="flex min-h-[190px] flex-col gap-1">
        {shown.map((f) => (
          <section key={f.id} aria-label={f.name}>
            {searching && <h3 className="section-label flex h-7 items-center">{f.name}</h3>}
            <div role="radiogroup" aria-label={f.name} className="grid grid-cols-3 gap-2">
              {f.types.map((type) => (
                <NamedTile key={type.id} type={type} on={type.id === value} onPick={onPick} />
              ))}
            </div>
          </section>
        ))}
        {shown.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">{t('graphTypePicker.noMatch')}</p>}
      </div>
    </div>
  )
}

export function GraphList({ onPick, className }: { onPick: (kind: ChartKind) => void; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {GRAPH_FAMILIES.map((f) => (
        <section key={f.id} aria-label={f.name}>
          <h3 className="section-label flex h-7 items-center">{f.name}</h3>
          <div role="radiogroup" aria-label={f.name} className="grid grid-cols-3 gap-2">
            {f.types.map((type) => (
              <NamedTile key={type.id} type={type} on={false} onPick={onPick} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

export type GraphTypePickerProps = {
  /** The picked graph. None: nothing is picked yet. */
  value?: ChartKind
  onChange: (kind: ChartKind) => void
}

export function GraphTypePicker({ value, onChange }: GraphTypePickerProps) {
  const { t } = useTranslation('ui')
  const [open, setOpen] = useState(false)
  const sheet = useEditorPhoneLayout() && !useExpandedControls()
  const row = value === undefined || COMMON_GRAPHS.includes(value) ? COMMON_GRAPHS : [...COMMON_GRAPHS.slice(0, -1), value]
  const types = row.flatMap((kind) => graphType(kind) ?? [])
  const pick = (kind: ChartKind) => {
    onChange(kind)
    setOpen(false)
  }
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={t('graphTypePicker.graphType')} className="grid grid-cols-4 gap-2">
        {types.map((type, index) => (
          <span key={type.id} className="flex min-w-0 [&>*]:w-full">
            <Tooltip label={type.hint}>
              <DrawTile
                role="radio"
                aria-checked={type.id === value}
                aria-pressed={undefined}
                aria-description={type.hint}
                tabIndex={type.id === (value ?? 'bar') ? 0 : -1}
                name={type.name}
                picked={type.id === value}
                picture={<GraphTypePicture kind={type.id} />}
                onClick={() => onChange(type.id)}
                onKeyDown={(event) => radioKeys(event, types, index, onChange)}
              />
            </Tooltip>
          </span>
        ))}
        {sheet ? (
          <Dialog title={t('graphTypePicker.allGraphs')} placement="sheet" open={open} onOpenChange={setOpen} trigger={<MoreTile />}>
            <div className="pb-3">
              <AllGraphs value={value} onPick={pick} fill />
            </div>
          </Dialog>
        ) : (
          <Popover title={t('graphTypePicker.allGraphs')} side="right" align="start" divider={false} className="w-auto" open={open} onOpenChange={setOpen} trigger={<MoreTile />}>
            <AllGraphs value={value} onPick={pick} />
          </Popover>
        )}
      </div>
    </div>
  )
}
