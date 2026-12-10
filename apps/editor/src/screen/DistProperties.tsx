import { useTranslation } from '@biofigure-lab/i18n/react'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { TextField } from '@biofigure-lab/ui/components/text-field/TextField'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useState } from 'react'

import { distSettings, histogramBins, type DistSettings } from '../editor/chart-dist-plots'
import { MAX_BINS } from '../editor/chart-distribution'
import { parseNumber, type ChartData } from '../editor/chart-model'
import { Segmented } from './ChartProperties'
import { BarToggle } from './HeatmapProperties'
import { PropNote, PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean, mergeKey?: string) => void
}

type IconProps = { className?: string }

const MERGE_OVERLAP = 'distOverlap'

const setDist = (chart: ChartData, patch: Partial<DistSettings>): Partial<ChartData> => ({ dist: { ...distSettings(chart), ...patch } })

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const Bars = () => <path d="M4 20V14h4v6M8 20V8h4v12M12 20V6h4v14M16 20v-9h4v9M3 20h18" {...stroke} />
function DensityOffIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <Bars />
    </svg>
  )
}
function DensityOnIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <Bars />
      <path d="M2 17c4 0 5-14 10-14s6 14 10 14" {...stroke} strokeWidth={2} />
    </svg>
  )
}
function OverlaidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M3 20v-6h4v-7h4v13M9 20v-9h4v-5h4v8h4v6M3 20h18" {...stroke} />
    </svg>
  )
}
function SideBySideIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 20v-8h3v8M7 20v-4h3v4M12 20V6h3v14M15 20v-10h3v10M3 20h18" {...stroke} />
    </svg>
  )
}

const shownWidth = (width: number) => String(Number(width.toPrecision(6)))

export function BinWidthField({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const [note, setNote] = useState<string | null>(null)
  const used = histogramBins(chart).width
  const shown = shownWidth(used)
  return (
    <>
      <PropRow label="">
        <div className="min-w-0 flex-1">
          <TextField
            key={shown}
            label={t('dist.binWidthOfEach')}
            hideLabel
            inputMode="decimal"
            exponent
            defaultValue={shown}
            onFocus={() => setNote(null)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            onBlur={(event) => {
              const typed = parseNumber(event.target.value)
              if (typed === null || !(typed > 0)) {
                setNote(t('dist.binWidthRefused'))
                event.target.value = shown
                return
              }
              const applied = histogramBins({ ...chart, dist: { ...distSettings(chart), binWidth: typed } }).width
              const capped = applied > typed * (1 + 1e-9)
              setNote(capped ? t('dist.binWidthCapped', { width: shownWidth(applied), max: MAX_BINS }) : null)
              event.target.value = shownWidth(applied)
              if (applied !== used || chart.dist?.typedBinWidth !== applied) onChange(setDist(chart, { binWidth: applied, typedBinWidth: applied }))
            }}
          />
        </div>
      </PropRow>
      {note && <PropNote>{note}</PropNote>}
    </>
  )
}

export function DistKindRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const s = distSettings(chart)
  if (chart.kind === 'ridgeline')
    return (
      <PropRow id="Overlap" label={t('dist.overlap')}>
        <Slider
          look={expanded ? 'bar' : undefined}
          label={t('dist.howFarCurvesRise')}
          hideLabel
          min={0}
          max={100}
          value={Math.round(s.overlap * 100)}
          unit="%"
          onValueChange={(value) => onChange(setDist(chart, { overlap: value / 100 }), true, MERGE_OVERLAP)}
          className="min-w-0 flex-1"
        />
      </PropRow>
    )
  if (chart.kind !== 'histogram') return null
  const bins = histogramBins(chart)
  const width = Number(bins.width.toPrecision(6))
  const several = chart.groups.filter((g) => g.values.some((v) => v !== null && Number.isFinite(v))).length > 1
  return (
    <>
      <PropRow id="Bin width" label={t('dist.binWidth')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('dist.binWidthOfEach')}
            value={s.binWidth === null ? 'auto' : 'custom'}
            options={[
              { id: 'auto', name: t('dist.auto'), hint: t('dist.autoBins', { count: bins.count, width }) },
              { id: 'custom', name: t('dist.custom'), hint: t('dist.typeTheBinWidth') },
            ]}
            onChange={(choice) => onChange(setDist(chart, { binWidth: choice === 'auto' ? null : (s.typedBinWidth ?? width) }))}
          />
        </div>
      </PropRow>
      {s.binWidth === null ? (
        <PropNote>{t('dist.autoBins', { count: bins.count, width })}</PropNote>
      ) : (
        <BinWidthField chart={chart} onChange={onChange} />
      )}
      <PropRow id="Bars show" label={t('dist.barsShow')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('dist.whatTheBarsCount')}
            value={s.histValues}
            options={[
              { id: 'count', name: t('dist.count'), hint: t('dist.countHint') },
              { id: 'percent', name: t('dist.percent'), hint: t('dist.percentHint') },
            ]}
            onChange={(histValues) => onChange(setDist(chart, { histValues }))}
          />
        </div>
      </PropRow>
      <PropRow id="Density line" label={t('dist.densityLine')}>
        <BarToggle label={t('dist.smoothDensityLine')} checked={s.densityLine} onCheckedChange={(densityLine) => onChange(setDist(chart, { densityLine }))} offIcon={<DensityOffIcon className="size-4" />} onIcon={<DensityOnIcon className="size-4" />} />
      </PropRow>
      {several && (
        <PropRow id="Groups" label={t('dist.groups')} top>
          <SegmentedToggle
            label={t('dist.howGroupsAreDrawn')}
            stacked
            className="w-full"
            value={s.histLayout}
            options={[
              { value: 'overlay', label: t('dist.overlaid'), icon: OverlaidIcon },
              { value: 'side', label: t('dist.sideBySide'), icon: SideBySideIcon },
            ]}
            onValueChange={(histLayout) => onChange(setDist(chart, { histLayout }))}
          />
        </PropRow>
      )}
    </>
  )
}

export function KsTestRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = distSettings(chart)
  return (
    <>
      <PropRow id="KS test" label={t('dist.ksTest')}>
        <BarToggle label={t('dist.ksTestLong')} checked={s.ksTest} onCheckedChange={(ksTest) => onChange(setDist(chart, { ksTest }))} offIcon={<span className="text-xs">–</span>} onIcon={<span className="text-xs font-semibold">KS</span>} />
      </PropRow>
      <PropNote>{t('dist.ksNote')}</PropNote>
    </>
  )
}
