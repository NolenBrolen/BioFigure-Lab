import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { ReferenceLines } from '@biofigure-lab/ui/components/reference-lines/ReferenceLines'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import type { ReactNode } from 'react'

import { parseNumber, type ChartData } from '../editor/chart-model'
import { rasterSettings, timeAxis, type RasterSettings } from '../editor/chart-raster'
import { Segmented } from './ChartProperties'
import { BarToggle, OffText, OnText, ValueField } from './HeatmapProperties'
import { PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean, mergeKey?: string) => void
  onSave: () => void
}

const ID_TICK_HEIGHT = 'raster-tick-height'
const ID_TICK_WIDTH = 'raster-tick-width'

const setRaster = (chart: ChartData, patch: Partial<RasterSettings>): Partial<ChartData> => ({ raster: { ...rasterSettings(chart), ...patch } })

export function RasterColorRows({ chart, onChange, rowColors, usedColors }: Props & { rowColors: ReactNode; usedColors?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  const s = rasterSettings(chart)
  return (
    <>
      <PropRow id="Tick colors" label={t('raster.ticks')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('raster.tickColors')}
            value={s.colorByRow ? 'rows' : 'one'}
            options={[
              { id: 'one', name: t('raster.oneColor') },
              { id: 'rows', name: t('raster.byRow'), hint: t('raster.byRowHint') },
            ]}
            onChange={(choice) => onChange(setRaster(chart, { colorByRow: choice === 'rows' }))}
          />
        </div>
      </PropRow>
      {s.colorByRow ? (
        rowColors
      ) : (
        <PropRow id="Tick color" label={t('raster.color')}>
          <ColorInput label={t('raster.tickColor')} value={s.tickColor.toLowerCase()} onChange={(color) => color && onChange(setRaster(chart, { tickColor: color }))} used={usedColors} className="min-w-0 flex-1" />
        </PropRow>
      )}
      <PropRow id="Tick height" label={t('raster.height')}>
        <Slider look="bar" label={t('raster.tickHeight')} hideLabel value={Math.round(s.tickHeight * 100)} min={20} max={100} step={5} unit="%" onValueChange={(v) => onChange(setRaster(chart, { tickHeight: v / 100 }), true, ID_TICK_HEIGHT)} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Tick thickness" label={t('raster.thickness')}>
        <Slider look="bar" label={t('raster.tickThickness')} hideLabel value={s.tickWidth} min={0.25} max={4} step={0.25} unit={t('raster.px')} onValueChange={(tickWidth) => onChange(setRaster(chart, { tickWidth }), true, ID_TICK_WIDTH)} className="min-w-0 flex-1" />
      </PropRow>
    </>
  )
}

export function RasterRangeRows({ chart, onChange }: Pick<Props, 'chart' | 'onChange'>) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const s = rasterSettings(chart)
  const axis = timeAxis(chart)
  const custom = s.xMin !== null || s.xMax !== null
  return (
    <>
      <PropRow id="Time range" label={t('raster.timeRange')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('raster.timeAxisRange')}
            value={custom ? 'custom' : 'auto'}
            options={[
              { id: 'auto', name: t('xy.auto'), hint: t('raster.autoHint') },
              { id: 'custom', name: t('xy.custom'), hint: t('raster.customHint') },
            ]}
            onChange={(choice) => onChange(setRaster(chart, choice === 'auto' ? { xMin: null, xMax: null } : { xMin: axis.min, xMax: axis.max }))}
          />
        </div>
      </PropRow>
      {custom && (
        <PropRow label="">
          <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
            <ValueField label={t('raster.timeFrom')} value={axis.min} onCommit={(xMin) => onChange(setRaster(chart, { xMin }))} />
            <ValueField label={t('raster.timeTo')} value={axis.max} onCommit={(xMax) => onChange(setRaster(chart, { xMax }))} />
          </div>
        </PropRow>
      )}
    </>
  )
}

export function RasterStimulusRows({ chart, onChange, onSave, usedColors }: Props & { usedColors?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const toasts = useToast()
  const s = rasterSettings(chart)
  const axis = timeAxis(chart)
  const windowOn = s.windowFrom !== null && s.windowTo !== null
  const span = axis.max - axis.min
  return (
    <>
      <PropRow id="Stimulus lines" label={t('raster.stimulusLines')} top wide>
        <ReferenceLines
          lines={chart.referenceLines}
          newValue={axis.ticks[Math.floor(axis.ticks.length / 2)] ?? axis.min}
          parseValue={parseNumber}
          onChange={(referenceLines, typing) => onChange({ referenceLines }, typing ? false : undefined)}
          onTypingDone={onSave}
          onRemove={(_index, line) => {
            const before = chart.referenceLines
            const id = toasts.add({
              title: line.label.trim() ? t('chart.removedLineNamed', { name: line.label.trim() }) : t('chart.removedLineAt', { value: Number(line.value.toPrecision(6)) }),
              actionProps: {
                children: t('chart.undo'),
                onClick: () => {
                  toasts.close(id)
                  onChange({ referenceLines: before })
                },
              },
            })
          }}
        />
      </PropRow>
      <PropRow id="Stimulus window" label={t('raster.window')}>
        <BarToggle
          label={t('raster.shadedWindow')}
          checked={windowOn}
          onCheckedChange={(on) => onChange(setRaster(chart, on ? { windowFrom: axis.min + span * 0.4, windowTo: axis.min + span * 0.6 } : { windowFrom: null, windowTo: null }))}
          offIcon={<OffText />}
          onIcon={<OnText />}
        />
      </PropRow>
      {windowOn && (
        <>
          <PropRow label="">
            <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
              <ValueField label={t('raster.windowFrom')} value={s.windowFrom ?? 0} onCommit={(windowFrom) => onChange(setRaster(chart, { windowFrom }))} />
              <ValueField label={t('raster.windowTo')} value={s.windowTo ?? 0} onCommit={(windowTo) => onChange(setRaster(chart, { windowTo }))} />
            </div>
          </PropRow>
          <PropRow id="Window color" label={t('raster.color')}>
            <ColorInput label={t('raster.windowColor')} value={s.windowColor.toLowerCase()} onChange={(color) => color && onChange(setRaster(chart, { windowColor: color }))} used={usedColors} className="min-w-0 flex-1" />
          </PropRow>
        </>
      )}
    </>
  )
}

export function TicksSummary({ chart }: { chart: ChartData }) {
  const { t } = useTranslation('properties')
  const s = rasterSettings(chart)
  if (s.colorByRow) return <span>{t('raster.byRow')}</span>
  return <span className="size-3.5 rounded-sm ring-1 ring-border-strong ring-inset" style={{ background: s.tickColor }} />
}
