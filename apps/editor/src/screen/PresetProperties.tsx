import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorMenu } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { ColorScalePicker } from '@biofigure-lab/ui/components/color-scale-picker/ColorScalePicker'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { Fragment, type ReactNode } from 'react'

import { groupColor, type ChartData } from '../editor/chart-model'
import { blandAltmanSettings, type BlandAltmanSettings } from '../editor/chart-bland-altman'
import { dotPlotSettings, type DotPlotSettings } from '../editor/chart-dot-plot'
import { ELLIPSE_LEVELS, ellipseGroups, ellipseSettings, type EllipseSettings } from '../editor/chart-group-ellipses'
import { BandOffIcon, BandOnIcon } from './xy-icons'
import { manhattanSettings, type ManhattanSettings } from '../editor/chart-manhattan'
import { volcanoSettings, type VolcanoSettings } from '../editor/chart-volcano'
import { Segmented } from './ChartProperties'
import { DashedLineOffIcon, DashedLineOnIcon, ValuesOffIcon, ValuesOnIcon } from './preset-icons'
import { BarToggle, LiveField, ValueField } from './HeatmapProperties'
import { NumberField } from './fields'
import { PropRow } from './properties-pane'

const tp = tFor('properties')

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
  onSave: () => void
  usedColors?: () => readonly string[]
}

function Swatch({ id, name, color, onPick, usedColors }: { id: string; name: string; color: string; onPick: (color: string) => void; usedColors?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  return (
    <PropRow id={id} label={name}>
      <ColorMenu
        label={t('xy.colorOf', { name })}
        value={color.toLowerCase()}
        used={usedColors}
        onChange={(next) => next && onPick(next)}
        trigger={
          <button
            type="button"
            aria-label={t('xy.colorOf', { name })}
            style={{ background: color }}
            className="size-7 shrink-0 cursor-pointer rounded-md ring-1 ring-border-strong ring-inset focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          />
        }
      />
    </PropRow>
  )
}


const setVolcano = (chart: ChartData, patch: Partial<VolcanoSettings>): Partial<ChartData> => ({ volcano: { ...volcanoSettings(chart), ...patch } })

function VolcanoColorRows({ chart, onChange, usedColors }: Props) {
  const { t } = useTranslation('properties')
  const s = volcanoSettings(chart)
  const names = [t('presets.volcano.up'), t('presets.volcano.down'), t('presets.volcano.none')]
  return (
    <>
      {names.map((name, i) => (
        <Swatch
          key={i}
          id={`Dots ${i + 1}`}
          name={name}
          color={s.colors[i] ?? '#888888'}
          usedColors={usedColors}
          onPick={(color) => {
            const colors: VolcanoSettings['colors'] = [...s.colors]
            colors[i] = color
            onChange(setVolcano(chart, { colors }))
          }}
        />
      ))}
    </>
  )
}

function VolcanoStatsRows({ chart, onChange, onSave }: Props) {
  const { t } = useTranslation('properties')
  const s = volcanoSettings(chart)
  return (
    <>
      <PropRow id="Fold cut-off" label={t('presets.volcano.foldCut')}>
        <ValueField label={t('presets.volcano.foldCutHint')} value={s.foldCut} isValid={(v) => v >= 0} invalidHint={t('presets.volcano.foldCutInvalid')} onCommit={(v) => onChange(setVolcano(chart, { foldCut: v }))} />
      </PropRow>
      <PropRow id="p cut-off" label={t('presets.volcano.pCut')}>
        <ValueField label={t('presets.volcano.pCutHint')} value={s.pCut} isValid={(v) => v > 0 && v <= 1} invalidHint={t('presets.volcano.pCutInvalid')} onCommit={(v) => onChange(setVolcano(chart, { pCut: v }))} />
      </PropRow>
      <PropRow id="Cut-off lines" label={t('presets.lines')}>
        <BarToggle label={t('presets.volcano.cutLines')} checked={s.lines} onCheckedChange={(lines) => onChange(setVolcano(chart, { lines }))} offIcon={<DashedLineOffIcon className="size-4" />} onIcon={<DashedLineOnIcon className="size-4" />} />
      </PropRow>
      <div aria-hidden="true" className="col-span-2 border-t" />
      <PropRow id="Top genes" label={t('presets.volcano.top')}>
        <NumberField label={t('presets.volcano.topHint')} value={s.top} min={0} max={200} format={(n) => String(Math.round(n))} onCommit={(n) => onChange(setVolcano(chart, { top: Math.max(0, Math.round(n)) }))} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Named genes" label={t('presets.volcano.picked')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('presets.volcano.pickedHint')} placeholder={t('presets.volcano.pickedPlaceholder')} value={s.picked} onType={(picked) => onChange(setVolcano(chart, { picked }), false)} onDone={onSave} />
        </div>
      </PropRow>
    </>
  )
}


const setManhattan = (chart: ChartData, patch: Partial<ManhattanSettings>): Partial<ChartData> => ({ manhattan: { ...manhattanSettings(chart), ...patch } })

function ManhattanColorRows({ chart, onChange, usedColors }: Props) {
  const { t } = useTranslation('properties')
  const s = manhattanSettings(chart)
  const names = [t('presets.manhattan.odd'), t('presets.manhattan.even')]
  return (
    <>
      {names.map((name, i) => (
        <Swatch
          key={i}
          id={`Dots ${i + 1}`}
          name={name}
          color={s.colors[i] ?? '#888888'}
          usedColors={usedColors}
          onPick={(color) => {
            const colors: ManhattanSettings['colors'] = [...s.colors]
            colors[i] = color
            onChange(setManhattan(chart, { colors }))
          }}
        />
      ))}
    </>
  )
}

function ManhattanStatsRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = manhattanSettings(chart)
  return (
    <>
      <PropRow id="Significance" label={t('presets.manhattan.genomeWide')}>
        <ValueField label={t('presets.manhattan.genomeWideHint')} value={s.genomeWide} isValid={(v) => v > 0 && v < 1} invalidHint={t('presets.manhattan.pLineInvalid')} onCommit={(v) => onChange(setManhattan(chart, { genomeWide: v }))} />
      </PropRow>
      <PropRow id="Suggestive" label={t('presets.manhattan.suggestive')}>
        <ValueField label={t('presets.manhattan.suggestiveHint')} value={s.suggestive} isValid={(v) => v > 0 && v < 1} invalidHint={t('presets.manhattan.pLineInvalid')} onCommit={(v) => onChange(setManhattan(chart, { suggestive: v }))} />
      </PropRow>
      <PropRow id="Significance lines" label={t('presets.lines')}>
        <BarToggle label={t('presets.manhattan.sigLines')} checked={s.lines} onCheckedChange={(lines) => onChange(setManhattan(chart, { lines }))} offIcon={<DashedLineOffIcon className="size-4" />} onIcon={<DashedLineOnIcon className="size-4" />} />
      </PropRow>
      <div aria-hidden="true" className="col-span-2 border-t" />
      <PropRow id="Top variants" label={t('presets.manhattan.top')}>
        <NumberField label={t('presets.manhattan.topHint')} value={s.top} min={0} max={50} format={(n) => String(Math.round(n))} onCommit={(n) => onChange(setManhattan(chart, { top: Math.max(0, Math.round(n)) }))} className="min-w-0 flex-1" />
      </PropRow>
    </>
  )
}


const setBlandAltman = (chart: ChartData, patch: Partial<BlandAltmanSettings>): Partial<ChartData> => ({ blandAltman: { ...blandAltmanSettings(chart), ...patch } })

function BlandAltmanStatsRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = blandAltmanSettings(chart)
  return (
    <>
      <PropRow id="Difference" label={t('presets.ba.difference')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('presets.ba.differenceHint')}
            value={s.difference}
            options={[
              { id: 'absolute', name: t('presets.ba.absolute'), hint: t('presets.ba.absoluteHint') },
              { id: 'percent', name: t('presets.ba.percent'), hint: t('presets.ba.percentHint') },
            ]}
            onChange={(difference) => onChange(setBlandAltman(chart, { difference }))}
          />
        </div>
      </PropRow>
      <PropRow id="Printed values" label={t('presets.ba.values')}>
        <BarToggle label={t('presets.ba.valuesHint')} checked={s.values} onCheckedChange={(values) => onChange(setBlandAltman(chart, { values }))} offIcon={<ValuesOffIcon className="size-4" />} onIcon={<ValuesOnIcon className="size-4" />} />
      </PropRow>
    </>
  )
}


const setDotPlot = (chart: ChartData, patch: Partial<DotPlotSettings>): Partial<ChartData> => ({ dotPlot: { ...dotPlotSettings(chart), ...patch } })

function DotPlotColorRows({ chart, onChange, onSave, usedColors }: Props) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const s = dotPlotSettings(chart)
  if (!s.paired) return <Swatch id="Dots 1" name={t('presets.dotPlot.dots')} color={s.color} usedColors={usedColors} onPick={(color) => onChange(setDotPlot(chart, { color }))} />
  return (
    <>
      <PropRow id="Color scale" label={t('xy.scale')} top wide={!expanded} hideLabel={!expanded}>
        <ColorScalePicker value={s.scale} onChange={(scale) => onChange(setDotPlot(chart, { scale }))} />
      </PropRow>
      <PropRow id="Color bar title" label={t('presets.dotPlot.colorTitle')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('presets.dotPlot.colorTitleHint')} value={s.colorTitle} onType={(colorTitle) => onChange(setDotPlot(chart, { colorTitle }), false)} onDone={onSave} />
        </div>
      </PropRow>
    </>
  )
}

function DotPlotStatsRows({ chart, onChange, onSave }: Props) {
  const { t } = useTranslation('properties')
  const s = dotPlotSettings(chart)
  return (
    <>
      <PropRow id="Columns" label={t('presets.dotPlot.columns')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('presets.dotPlot.columns')}
            value={s.paired ? 'paired' : 'single'}
            options={[
              { id: 'paired', name: t('presets.dotPlot.paired'), hint: t('presets.dotPlot.pairedHint') },
              { id: 'single', name: t('presets.dotPlot.single'), hint: t('presets.dotPlot.singleHint') },
            ]}
            onChange={(choice) => onChange(setDotPlot(chart, { paired: choice === 'paired' }))}
          />
        </div>
      </PropRow>
      <PropRow id="Size legend" label={t('presets.dotPlot.sizeTitle')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('presets.dotPlot.sizeTitleHint')} value={s.sizeTitle} onType={(sizeTitle) => onChange(setDotPlot(chart, { sizeTitle }), false)} onDone={onSave} />
        </div>
      </PropRow>
    </>
  )
}


const setEllipses = (chart: ChartData, patch: Partial<EllipseSettings>): Partial<ChartData> => ({ ellipses: { ...ellipseSettings(chart), ...patch } })

function EllipseColorRows({ chart, onChange, usedColors }: Props) {
  const groups = ellipseGroups(chart)
  return (
    <>
      {groups.map((g, i) => (
        <Swatch
          key={i}
          id={`Dots ${i + 1}`}
          name={g.name}
          color={groupColor(chart, i)}
          usedColors={usedColors}
          onPick={(color) => {
            const colors = Array.from({ length: Math.max(groups.length, chart.colors.length) }, (_, j) => groupColor(chart, j))
            colors[i] = color
            onChange({ colors })
          }}
        />
      ))}
    </>
  )
}

function EllipseStatsRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = ellipseSettings(chart)
  return (
    <>
      <PropRow id="Ellipses" label={t('presets.ellipses.ellipse')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('presets.ellipses.ellipseHint')}
            value={String(s.level ?? 0)}
            options={[
              { id: String(0), name: t('presets.ellipses.off'), hint: t('presets.ellipses.offHint') },
              ...ELLIPSE_LEVELS.map((level) => ({ id: String(level), name: `${Math.round(level * 100)}%`, hint: t('presets.ellipses.levelHint', { level: Math.round(level * 100) }) })),
            ]}
            onChange={(choice) => onChange(setEllipses(chart, { level: Number(choice) || null }))}
          />
        </div>
      </PropRow>
      {s.level !== null && (
        <PropRow id="Ellipse fill" label={t('presets.ellipses.fill')}>
          <BarToggle label={t('presets.ellipses.fillHint')} checked={s.fill} onCheckedChange={(fill) => onChange(setEllipses(chart, { fill }))} offIcon={<BandOffIcon className="size-4" />} onIcon={<BandOnIcon className="size-4" />} />
        </PropRow>
      )}
    </>
  )
}


export function presetPanel(props: Props): { colors: ReactNode; stats: ReactNode; swatches: string[]; statsSummary: string; xRange: boolean } | undefined {
  const { chart } = props
  if (chart.kind === 'volcano') {
    const s = volcanoSettings(chart)
    return {
      colors: <VolcanoColorRows {...props} />,
      stats: <VolcanoStatsRows {...props} />,
      swatches: [...s.colors],
      statsSummary: `|log2 FC| ≥ ${s.foldCut}, p ≤ ${s.pCut}`,
      xRange: true,
    }
  }
  if (chart.kind === 'manhattan') {
    const s = manhattanSettings(chart)
    return {
      colors: <ManhattanColorRows {...props} />,
      stats: <ManhattanStatsRows {...props} />,
      swatches: [...s.colors],
      statsSummary: `p ≤ ${s.genomeWide}`,
      xRange: false,
    }
  }
  if (chart.kind === 'dot-plot') {
    const s = dotPlotSettings(chart)
    return {
      colors: <DotPlotColorRows {...props} />,
      stats: <DotPlotStatsRows {...props} />,
      swatches: s.paired ? [] : [s.color],
      statsSummary: s.paired ? tp('presets.dotPlot.paired') : tp('presets.dotPlot.single'),
      xRange: false,
    }
  }
  if (chart.kind === 'ellipses') {
    const s = ellipseSettings(chart)
    return {
      colors: <EllipseColorRows {...props} />,
      stats: <EllipseStatsRows {...props} />,
      swatches: ellipseGroups(chart).map((_, i) => groupColor(chart, i)),
      statsSummary: s.level === null ? tp('presets.ellipses.off') : `${Math.round(s.level * 100)}%`,
      xRange: true,
    }
  }
  if (chart.kind === 'bland-altman') {
    const s = blandAltmanSettings(chart)
    return {
      colors: <Swatch id="Dots 1" name={tp('presets.ba.dots')} color={s.color} usedColors={props.usedColors} onPick={(color) => props.onChange(setBlandAltman(chart, { color }))} />,
      stats: <BlandAltmanStatsRows {...props} />,
      swatches: [s.color],
      statsSummary: s.difference === 'percent' ? tp('presets.ba.percent') : tp('presets.ba.absolute'),
      xRange: true,
    }
  }
  return undefined
}

export function PresetSwatches({ colors }: { colors: string[] }) {
  return (
    <span className="flex gap-1">
      {colors.map((color, i) => (
        <Fragment key={i}>
          <span className="size-3.5 rounded-sm ring-1 ring-border-strong ring-inset" style={{ background: color }} />
        </Fragment>
      ))}
    </span>
  )
}
