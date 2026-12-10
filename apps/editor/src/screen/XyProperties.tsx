import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Captions, CaptionsOff } from 'lucide-react'
import { ColorMenu } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { ColorScalePicker } from '@biofigure-lab/ui/components/color-scale-picker/ColorScalePicker'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { isTwoSided } from '@biofigure-lab/ui/lib/color-scales'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { Fragment } from 'react'

import { groupColor, type ChartData, type DotShape } from '../editor/chart-model'
import type { FitKind } from '../editor/chart-fit'
import { colorColumn, DOT_SHAPES, replicatesOf, seriesBlocks, markerFor, sizeColumn, xyAxes, xyColorScale, xySettings, type XyMarker, type XySettings } from '../editor/chart-xy'
import { Segmented } from './ChartProperties'
import { ScaleLinearIcon, ScaleLogIcon } from './chart-frame-icons'
import { BarToggle, ValueField } from './HeatmapProperties'
import { NumberField } from './fields'
import { PropRow } from './properties-pane'
import { BandOffIcon, BandOnIcon, dotShapeIcon, FilledDotIcon, FitCurveIcon, FitLinearIcon, FitNoneIcon, GuideOffIcon, GuideOnIcon, IdentityOffIcon, IdentityOnIcon, OpenDotIcon } from './xy-icons'

const tp = tFor('properties')

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
}

export const DOTS_ROW = 'Dots: '

const SHAPE_NAMES: Record<DotShape, string> = {
  get circle() { return tp('xy.circle') },
  get square() { return tp('xy.square') },
  get triangle() { return tp('xy.triangle') },
  get diamond() { return tp('xy.diamond') },
}

export function seriesColumns(chart: ChartData): { group: number; series: number; name: string }[] {
  const single = replicatesOf(chart) === 1
  return seriesBlocks(chart).map((block, k) => {
    const group = block[0] ?? 1
    return { group, series: single ? group - 1 : k, name: chart.groups[group]?.name.trim() || `Series ${group}` }
  })
}

export function XyReplicatesRow({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  return (
    <PropRow id="Replicates" label={t('xy.replicates')}>
      <NumberField label={t('xy.replicatesHint')} value={replicatesOf(chart)} min={1} max={50} format={(n) => String(Math.round(n))} onCommit={(n) => onChange(setXy(chart, { replicates: Math.round(n) }))} className="min-w-0 flex-1" />
    </PropRow>
  )
}

const setXy = (chart: ChartData, patch: Partial<XySettings>): Partial<ChartData> => ({ xy: { ...xySettings(chart), ...patch } })

function withMarker(chart: ChartData, series: number, patch: Partial<XyMarker>): Partial<ChartData> {
  const s = xySettings(chart)
  const markers = Array.from({ length: Math.max(s.markers.length, series + 1) }, (_, i) => markerFor(s, i))
  markers[series] = { ...markerFor(s, series), ...patch }
  return setXy(chart, { markers })
}

export function XyDotRows({ chart, onChange, usedColors }: Props & { usedColors?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  const s = xySettings(chart)
  const byValue = colorColumn(chart) !== null
  const setColor = (series: number, color: string) => {
    const colors = Array.from({ length: Math.max(chart.groups.length, series + 1) }, (_, j) => groupColor(chart, j))
    colors[series] = color
    onChange({ colors })
  }
  const list = seriesColumns(chart)
  return (
    <>
      {list.map(({ series, name }, i) => {
        const marker = markerFor(s, series)
        const color = groupColor(chart, series)
        return (
          <Fragment key={series}>
            <PropRow label={name} rowId={`${DOTS_ROW}${name}`} top>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <ColorMenu
                    label={t('xy.colorOf', { name })}
                    value={color.toLowerCase()}
                    used={usedColors}
                    onChange={(next) => next && setColor(series, next)}
                    trigger={
                      <button
                        type="button"
                        aria-label={t('xy.colorOf', { name })}
                        title={byValue ? t('xy.colorsTheLineThe') : undefined}
                        style={{ background: color }}
                        className="size-7 shrink-0 cursor-pointer rounded-md ring-1 ring-border-strong ring-inset focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                      />
                    }
                  />
                  <SegmentedToggle
                    label={t('xy.dotShapeOf', { name })}
                    className="min-w-0 flex-1"
                    value={marker.shape}
                    options={DOT_SHAPES.map((shape) => ({ value: shape, label: SHAPE_NAMES[shape], icon: dotShapeIcon(shape, marker.filled) }))}
                    onValueChange={(shape) => onChange(withMarker(chart, series, { shape }))}
                  />
                </div>
                <BarToggle label={t('xy.filledDots', { name })} checked={marker.filled} onCheckedChange={(filled) => onChange(withMarker(chart, series, { filled }))} offIcon={<OpenDotIcon className="size-4" />} onIcon={<FilledDotIcon className="size-4" />} />
              </div>
            </PropRow>
            {i < list.length - 1 && <div aria-hidden="true" className="col-span-2 border-t" />}
          </Fragment>
        )
      })}
    </>
  )
}

function ColumnPills({ chart, label, value, onPick }: { chart: ChartData; label: string; value: number | null; onPick: (column: number | null) => void }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const options = [{ id: null as number | null, name: t('xy.none') }, ...chart.groups.slice(1).map((g, i) => ({ id: i + 1, name: g.name.trim() || `Series ${i + 1}` }))]
  return (
    <div role="radiogroup" aria-label={label} className="flex min-w-0 flex-1 flex-wrap gap-1">
      {options.map((option) => {
        const on = option.id === value
        return (
          <button
            key={option.id ?? 'none'}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(option.id)}
            className={cn(
              'max-w-full truncate rounded-full px-2.5 ring-1 ring-border-strong ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring',
              expanded ? 'h-9 text-sm' : 'h-7 text-xs',
              on ? 'bg-primary-subtle text-primary-subtle-foreground ring-primary' : 'hover:bg-muted',
            )}
          >
            {option.name}
          </button>
        )
      })}
    </div>
  )
}

export function XySizeByRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = xySettings(chart)
  const column = sizeColumn(chart)
  return (
    <>
      <PropRow id="Size by" label={t('xy.sizeBy')} top>
        <ColumnPills chart={chart} label={t('xy.sizeTheDotsBy')} value={column} onPick={(sizeBy) => onChange(setXy(chart, { sizeBy }))} />
      </PropRow>
      {column !== null && (
        <PropRow id="Largest dot" label={t('xy.largestDot')}>
          <NumberField label={t('xy.largestDotHint')} value={s.sizeMax} min={2} max={40} format={(n) => String(Math.round(n))} onCommit={(n) => onChange(setXy(chart, { sizeMax: Math.round(n) }))} className="min-w-0 flex-1" />
        </PropRow>
      )}
    </>
  )
}

export function XyColorByRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const s = xySettings(chart)
  const column = colorColumn(chart)
  const scale = xyColorScale(chart)
  const twoSided = isTwoSided(s.scale)
  const custom = s.min !== null || s.max !== null
  return (
    <>
      <PropRow id="Color by" label={t('xy.colorBy')} top>
        <ColumnPills chart={chart} label={t('xy.colorTheDotsBy')} value={column} onPick={(colorBy) => onChange(setXy(chart, { colorBy }))} />
      </PropRow>
      {column !== null && scale && (
        <>
          <PropRow id="Scale" label={t('xy.scale')} top wide={!expanded} hideLabel={!expanded}>
            <ColorScalePicker value={s.scale} onChange={(next) => onChange(setXy(chart, { scale: next }))} />
          </PropRow>
          <PropRow id="Color range" label={t('xy.colorRange')}>
            <div className="min-w-0 flex-1">
              <Segmented
                label={t('xy.colorRange')}
                value={custom ? 'custom' : 'auto'}
                options={[
                  { id: 'auto', name: t('xy.auto'), hint: t('xy.fromTheSmallestTo') },
                  { id: 'custom', name: t('xy.custom'), hint: t('xy.typeWhereTheColors') },
                ]}
                onChange={(choice) => onChange(setXy(chart, choice === 'auto' ? { min: null, max: null } : { min: scale.min, max: scale.max }))}
              />
            </div>
          </PropRow>
          {custom && (
            <PropRow label="">
              <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
                <ValueField label={t('xy.colorsFrom')} value={scale.min} onCommit={(min) => onChange(setXy(chart, { min, max: scale.max }))} />
                <ValueField label={t('xy.colorsTo')} value={scale.max} onCommit={(max) => onChange(setXy(chart, { min: scale.min, max }))} />
              </div>
            </PropRow>
          )}
          {twoSided && (
            <PropRow id="Center" label={t('xy.center')}>
              <div className="min-w-0 flex-1">
                <ValueField label={t('xy.valueAtTheWhite')} value={s.center} onCommit={(center) => onChange(setXy(chart, { center }))} />
              </div>
            </PropRow>
          )}
        </>
      )}
    </>
  )
}

export function XyPlotRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = xySettings(chart)
  return (
    <>
      <PropRow id="X scale" label={t('xy.xScale')} top>
        <SegmentedToggle
          label={t('xy.xAxisScale')}
          stacked
          className="w-full"
          value={s.xScale}
          options={[
            { value: 'linear', label: t('xy.linear'), icon: ScaleLinearIcon },
            { value: 'log', label: t('xy.log'), icon: ScaleLogIcon },
          ]}
          onValueChange={(xScale) => onChange(setXy(chart, xScale === 'log' && ((s.xMin ?? 1) <= 0 || (s.xMax ?? 1) <= 0) ? { xScale, xMin: null, xMax: null } : { xScale }))}
        />
      </PropRow>
      <PropRow id="y = x" label={t('xy.yX')}>
        <BarToggle label={t('xy.dashedYXLine')} checked={s.identityLine} onCheckedChange={(identityLine) => onChange(setXy(chart, { identityLine }))} offIcon={<IdentityOffIcon className="size-4" />} onIcon={<IdentityOnIcon className="size-4" />} />
      </PropRow>
    </>
  )
}

export const FIT_KINDS: readonly { value: FitKind; label: () => string; icon: typeof FitNoneIcon }[] = [
  { value: 'none', label: () => tp('xy.fitNone'), icon: FitNoneIcon },
  { value: 'linear', label: () => tp('xy.fitLinear'), icon: FitLinearIcon },
  { value: 'logistic4', label: () => tp('xy.fitLogistic'), icon: FitCurveIcon },
]

export const fitSummary = (chart: ChartData): string => FIT_KINDS.find((k) => k.value === xySettings(chart).fit)?.label() ?? ''

export function XyFitRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = xySettings(chart)
  return (
    <>
      <PropRow id="Fit" label={t('xy.fit')} top>
        <SegmentedToggle
          label={t('xy.fitToEachSeries')}
          stacked
          className="w-full"
          value={s.fit}
          options={FIT_KINDS.map((k) => ({ value: k.value, label: k.label(), icon: k.icon }))}
          onValueChange={(fit) => onChange(setXy(chart, fit === 'logistic4' && s.xScale !== 'log' ? { fit, xScale: 'log', ...((s.xMin ?? 1) <= 0 || (s.xMax ?? 1) <= 0 ? { xMin: null, xMax: null } : {}) } : { fit }))}
        />
      </PropRow>
      {s.fit !== 'none' && (
        <>
          <PropRow id="Fit band" label={t('xy.band')}>
            <BarToggle label={t('xy.confidenceBand')} checked={s.fitBand} onCheckedChange={(fitBand) => onChange(setXy(chart, { fitBand }))} offIcon={<BandOffIcon className="size-4" />} onIcon={<BandOnIcon className="size-4" />} />
          </PropRow>
          {s.fit === 'logistic4' && (
            <PropRow id="EC50 guide" label={t('xy.guide')}>
              <BarToggle label={t('xy.ec50Guide')} checked={s.fitGuide} onCheckedChange={(fitGuide) => onChange(setXy(chart, { fitGuide }))} offIcon={<GuideOffIcon className="size-4" />} onIcon={<GuideOnIcon className="size-4" />} />
            </PropRow>
          )}
          <PropRow id="Fit note" label={t('xy.note')}>
            <BarToggle label={t('xy.fitNote')} checked={s.fitNote} onCheckedChange={(fitNote) => onChange(setXy(chart, { fitNote }))} offIcon={<CaptionsOff className="size-4" />} onIcon={<Captions className="size-4" />} />
          </PropRow>
        </>
      )}
    </>
  )
}

export function XyRangeRows({ chart, onChange, axis: given }: Props & { axis?: { min: number; max: number } }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const s = xySettings(chart)
  const axis = given ?? xyAxes(chart).x
  const custom = s.xMin !== null || s.xMax !== null
  return (
    <>
      <PropRow id="X range" label={t('xy.xRange')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('xy.xAxisRange')}
            value={custom ? 'custom' : 'auto'}
            options={[
              { id: 'auto', name: t('xy.auto'), hint: t('xy.workedOutFromThe') },
              { id: 'custom', name: t('xy.custom'), hint: t('xy.typeWhereTheX') },
            ]}
            onChange={(choice) => onChange(setXy(chart, choice === 'auto' ? { xMin: null, xMax: null } : { xMin: axis.min, xMax: axis.max }))}
          />
        </div>
      </PropRow>
      {custom && (
        <PropRow label="">
          <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
            <ValueField label={t('xy.xAxisFrom')} value={axis.min} onCommit={(xMin) => onChange(setXy(chart, { xMin }))} />
            <ValueField label={t('xy.xAxisTo')} value={axis.max} onCommit={(xMax) => onChange(setXy(chart, { xMax }))} />
          </div>
        </PropRow>
      )}
    </>
  )
}

export function DotsSummary({ chart }: { chart: ChartData }) {
  const s = xySettings(chart)
  return (
    <span className="flex items-center gap-1">
      {seriesColumns(chart)
        .slice(0, 6)
        .map(({ series }) => {
          const marker = markerFor(s, series)
          const Icon = dotShapeIcon(marker.shape, marker.filled)
          return (
            <span key={series} style={{ color: groupColor(chart, series) }}>
              <Icon className="size-3.5" />
            </span>
          )
        })}
    </span>
  )
}
