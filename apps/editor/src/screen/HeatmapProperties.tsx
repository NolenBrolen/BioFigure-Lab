import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorScalePicker } from '@biofigure-lab/ui/components/color-scale-picker/ColorScalePicker'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { TextField } from '@biofigure-lab/ui/components/text-field/TextField'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'
import { isTwoSided, scaleGradient } from '@biofigure-lab/ui/lib/color-scales'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useState, type ReactNode } from 'react'

import type { ChartData } from '../editor/chart-model'
import { parseNumber } from '../editor/chart-model'
import { heatmapScale, heatmapSettings, type HeatmapSettings, type HeatmapValues } from '../editor/chart-heatmap'
import { Segmented } from './ChartProperties'
import { useTyped } from './fields'
import { LopsidedIcon, NamesIcon, NamesOffIcon, PearsonIcon, SpearmanIcon, SymmetricIcon, TypedValuesIcon } from './heatmap-icons'
import { PropRow } from './properties-pane'

const tp = tFor('properties')
const tu = tFor('ui')

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
  onSave: () => void
}

const BAR_TITLES: Record<HeatmapValues, string> = { typed: '', pearson: 'Pearson r', spearman: 'Spearman ρ' }
const Z_TITLE = 'Row z-score'
const isAutoTitle = (title: string) => title === '' || Object.values(BAR_TITLES).includes(title) || title === 'log₂ expression' || title === Z_TITLE

const valueOptions = () => [
  { value: 'typed', icon: TypedValuesIcon, label: tp('heatmap.asTyped') },
  { value: 'pearson', icon: PearsonIcon, label: tp('heatmap.pearson') },
  { value: 'spearman', icon: SpearmanIcon, label: tp('heatmap.spearman') },
] as const

export function OffText() {
  const { t } = useTranslation('properties')
  return <span className="text-xs font-medium">{t('heatmap.off')}</span>
}
export function OnText() {
  const { t } = useTranslation('properties')
  return <span className="text-xs font-medium">{t('heatmap.on')}</span>
}

export function BarToggle({ label, checked, onCheckedChange, offIcon, onIcon }: { label: string; checked: boolean; onCheckedChange: (on: boolean) => void; offIcon: ReactNode; onIcon: ReactNode }) {
  return <Toggle variant="bar" label={label} hideLabel checked={checked} onCheckedChange={onCheckedChange} offIcon={offIcon} onIcon={onIcon} className="min-w-0 flex-1" />
}

export function LiveField({ label, value, placeholder, onType, onDone }: { label: string; value: string; placeholder?: string; onType: (text: string) => void; onDone: () => void }) {
  const { text, setText, setFocused } = useTyped(value)
  return (
    <TextField
      label={label}
      hideLabel
      value={text}
      placeholder={placeholder}
      onFocus={() => setFocused(true)}
      onChange={(event) => {
        setText(event.target.value)
        onType(event.target.value)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      onBlur={() => {
        setFocused(false)
        onDone()
      }}
    />
  )
}

export function ValueField({ label, value, onCommit, isValid, invalidHint }: { label: string; value: number; onCommit: (value: number) => void; isValid?: (value: number) => boolean; invalidHint?: string }) {
  const shown = String(Number(value.toPrecision(6)))
  const [refused, setRefused] = useState(false)
  return (
    <TextField
      key={shown}
      label={label}
      hideLabel
      inputMode="decimal"
      exponent
      defaultValue={shown}
      {...(refused && invalidHint ? { error: invalidHint } : {})}
      onFocus={() => setRefused(false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      onBlur={(event) => {
        const next = parseNumber(event.target.value)
        if (next !== null && isValid && !isValid(next)) {
          event.target.value = shown
          setRefused(true)
        } else if (next !== null && next !== value) onCommit(next)
        else event.target.value = shown
      }}
    />
  )
}

export function HeatmapColorRows({ chart, onChange, onSave }: Props) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const s = heatmapSettings(chart)
  const set = (patch: Partial<HeatmapSettings>, save?: boolean) => onChange({ heatmap: { ...s, ...patch } }, save)
  const scale = heatmapScale(chart)
  const twoSided = isTwoSided(s.scale)
  const custom = s.min !== null || s.max !== null
  const center = s.center
  const setEnd = (end: 'min' | 'max', value: number) => {
    if (!twoSided || !s.symmetric) return set(end === 'min' ? { min: value, max: scale.max } : { min: scale.min, max: value })
    const reach = Math.abs(value - center)
    set({ min: center - reach, max: center + reach })
  }
  return (
    <>
      <PropRow id="Values" label={t('heatmap.values')} top wide={!expanded}>
        <SegmentedToggle
          label={t('heatmap.whatTheCellsShow')}
          stacked
          className="w-full"
          options={valueOptions()}
          value={s.values}
          onValueChange={(values) => {
            const correlation = values !== 'typed'
            const autoTitle = isAutoTitle(s.barTitle)
            set({
              values,
              ...(correlation && s.values === 'typed' ? { scale: 'blue-red', min: null, max: null, center: 0, symmetric: true } : {}),
              ...(autoTitle ? { barTitle: BAR_TITLES[values] } : {}),
            })
          }}
        />
      </PropRow>
      <PropRow id="Scale" label={t('heatmap.scale')} top wide={!expanded} hideLabel={!expanded}>
        <ColorScalePicker value={s.scale} onChange={(scale) => set({ scale })} />
      </PropRow>
      <PropRow id="Color range" label={t('heatmap.colorRange')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('heatmap.colorRange')}
            value={custom ? 'custom' : 'auto'}
            options={[
              { id: 'auto', name: t('heatmap.auto'), hint: s.values === 'typed' ? t('heatmap.fromTheSmallestTo') : t('heatmap.from1To1') },
              { id: 'custom', name: t('heatmap.custom'), hint: t('heatmap.typeWhereTheColors') },
            ]}
            onChange={(choice) => set(choice === 'auto' ? { min: null, max: null } : { min: scale.min, max: scale.max })}
          />
        </div>
      </PropRow>
      {custom && (
        <PropRow label="">
          <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
            <ValueField label={t('heatmap.colorsFrom')} value={scale.min} onCommit={(v) => setEnd('min', v)} />
            <ValueField label={t('heatmap.colorsTo')} value={scale.max} onCommit={(v) => setEnd('max', v)} />
          </div>
        </PropRow>
      )}
      {twoSided && (
        <>
          <PropRow id="Center" label={t('heatmap.center')}>
            <div className="min-w-0 flex-1">
              <ValueField label={t('heatmap.valueAtTheWhite')} value={center} onCommit={(next) => set({ center: next, ...(custom && s.symmetric ? { min: next - (scale.max - scale.min) / 2, max: next + (scale.max - scale.min) / 2 } : {}) })} />
            </div>
          </PropRow>
          <PropRow id="Symmetric" label={t('heatmap.symmetric')}>
            <BarToggle label={t('heatmap.asFarBelowThe')} checked={s.symmetric} onCheckedChange={(symmetric) => set({ symmetric })} offIcon={<LopsidedIcon />} onIcon={<SymmetricIcon />} />
          </PropRow>
        </>
      )}
      <PropRow id="Cell values" label={t('heatmap.cellValues')}>
        <BarToggle label={t('heatmap.printEachCellS')} checked={s.cellValues} onCheckedChange={(cellValues) => set({ cellValues })} offIcon={<OffText />} onIcon={<OnText />} />
      </PropRow>
      {s.cellValues && (
        <PropRow id="Decimals" label={t('heatmap.decimals')}>
          <div className="min-w-0 flex-1">
            <Segmented label={t('heatmap.decimalsInTheCells')} value={String(s.decimals)} options={['0', '1', '2', '3'].map((d) => ({ id: d, name: d }))} onChange={(d) => set({ decimals: Number(d) })} />
          </div>
        </PropRow>
      )}
      <PropRow id="Color bar" label={t('heatmap.colorBar')}>
        <BarToggle label={t('heatmap.colorBar')} checked={s.colorBar} onCheckedChange={(colorBar) => set({ colorBar })} offIcon={<OffText />} onIcon={<OnText />} />
      </PropRow>
      {s.colorBar && (
        <PropRow id="Bar title" label={t('heatmap.barTitle')}>
          <div className="min-w-0 flex-1">
            <LiveField label={t('heatmap.colorBarTitle')} placeholder={t('heatmap.eGPearsonR')} value={s.barTitle} onType={(barTitle) => set({ barTitle }, false)} onDone={onSave} />
          </div>
        </PropRow>
      )}
    </>
  )
}

export function HeatmapLabelRows({ chart, onChange, onSave }: Props) {
  const { t } = useTranslation('properties')
  const s = heatmapSettings(chart)
  const set = (patch: Partial<HeatmapSettings>) => onChange({ heatmap: { ...s, ...patch } })
  const clustered = s.clusterRows || s.clusterColumns
  return (
    <>
      <PropRow id="Row title" label={t('heatmap.rowTitle')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('heatmap.titleOfTheRows')} placeholder={t('heatmap.none')} value={chart.yTitle} onType={(yTitle) => onChange({ yTitle }, false)} onDone={onSave} />
        </div>
      </PropRow>
      <PropRow id="Column title" label={t('heatmap.columnTitle')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('heatmap.titleOfTheColumns')} placeholder={t('heatmap.none')} value={chart.xTitle} onType={(xTitle) => onChange({ xTitle }, false)} onDone={onSave} />
        </div>
      </PropRow>
      <PropRow id="Names" label={t('heatmap.names')}>
        <BarToggle label={t('heatmap.rowAndColumnNames')} checked={chart.tickLabels} onCheckedChange={(tickLabels) => onChange({ tickLabels })} offIcon={<NamesOffIcon />} onIcon={<NamesIcon />} />
      </PropRow>
      {s.values === 'typed' && (
        <PropRow id="Row z-score" label={t('heatmap.zScore')}>
          <BarToggle
            label={t('heatmap.zScoreHint')}
            checked={s.zScore}
            onCheckedChange={(zScore) =>
              set(zScore ? { zScore, scale: 'blue-red', min: null, max: null, center: 0, symmetric: true, ...(isAutoTitle(s.barTitle) ? { barTitle: Z_TITLE } : {}) } : { zScore, ...(s.barTitle === Z_TITLE ? { barTitle: '' } : {}) })
            }
            offIcon={<OffText />}
            onIcon={<OnText />}
          />
        </PropRow>
      )}
      <PropRow id="Cluster rows" label={t('heatmap.clusterRows')}>
        <BarToggle label={t('heatmap.reorderRows')} checked={s.clusterRows} onCheckedChange={(clusterRows) => set({ clusterRows })} offIcon={<OffText />} onIcon={<OnText />} />
      </PropRow>
      <PropRow id="Cluster columns" label={t('heatmap.clusterColumns')}>
        <BarToggle label={t('heatmap.reorderColumns')} checked={s.clusterColumns} onCheckedChange={(clusterColumns) => set({ clusterColumns })} offIcon={<OffText />} onIcon={<OnText />} />
      </PropRow>
      {clustered && (
        <>
          <PropRow id="Distance" label={t('heatmap.distance')}>
            <div className="min-w-0 flex-1">
              <Segmented
                label={t('heatmap.distance')}
                value={s.distance}
                options={[
                  { id: 'euclidean', name: t('heatmap.euclidean'), hint: t('heatmap.euclideanHint') },
                  { id: 'correlation', name: t('heatmap.correlation'), hint: t('heatmap.correlationHint') },
                ]}
                onChange={(distance) => set({ distance })}
              />
            </div>
          </PropRow>
          <PropRow id="Linkage" label={t('heatmap.linkage')}>
            <div className="min-w-0 flex-1">
              <Segmented
                label={t('heatmap.linkage')}
                value={s.linkage}
                options={[
                  { id: 'average', name: t('heatmap.average'), hint: t('heatmap.averageHint') },
                  { id: 'complete', name: t('heatmap.complete'), hint: t('heatmap.completeHint') },
                ]}
                onChange={(linkage) => set({ linkage })}
              />
            </div>
          </PropRow>
        </>
      )}
    </>
  )
}

export function ScaleSummary({ chart }: { chart: ChartData }) {
  const s = heatmapSettings(chart)
  return (
    <span className="flex items-center gap-1.5">
      {tu(`colorScalePicker.name.${s.scale}`)}
      <span className="h-3.5 w-10 rounded-sm ring-1 ring-border-strong ring-inset" style={{ background: scaleGradient(s.scale) }} />
    </span>
  )
}
