import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'

import type { ChartData } from '../editor/chart-model'
import { nodeColor, sankeyFlows, sankeyNodeNames, sankeySettings, type SankeySettings } from '../editor/chart-sankey'
import { Segmented } from './ChartProperties'
import { BarToggle, OffText, OnText } from './HeatmapProperties'
import { PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean, mergeKey?: string) => void
}

export const NODE_ROW = 'Node: '

const ID_BAND_STRENGTH = 'sankey-band-strength'
const ID_NODE_WIDTH = 'sankey-node-width'
const ID_NODE_GAP = 'sankey-node-gap'

const setSankey = (chart: ChartData, patch: Partial<SankeySettings>): Partial<ChartData> => ({ sankey: { ...sankeySettings(chart), ...patch } })

const nodesOf = (chart: ChartData) => sankeyNodeNames(sankeyFlows(chart))

export function SankeyColorRows({ chart, onChange, usedColors }: Props & { usedColors?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  const s = sankeySettings(chart)
  const names = nodesOf(chart)
  return (
    <>
      {names.map((name) => (
        <PropRow key={name} label={name} rowId={`${NODE_ROW}${name}`}>
          <ColorInput
            label={t('sankey.nodeColor', { name })}
            value={nodeColor(chart, names, name).toLowerCase()}
            onChange={(color) => color && onChange(setSankey(chart, { nodeColors: { ...s.nodeColors, [name]: color } }))}
            used={usedColors}
            className="min-w-0 flex-1"
          />
        </PropRow>
      ))}
      <PropRow id="Bands" label={t('sankey.bands')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('sankey.bandColor')}
            value={s.bandColor}
            options={[
              { id: 'source', name: t('sankey.fromNode'), hint: t('sankey.fromNodeHint') },
              { id: 'target', name: t('sankey.toNode'), hint: t('sankey.toNodeHint') },
              { id: 'gray', name: t('sankey.gray') },
            ]}
            onChange={(bandColor) => onChange(setSankey(chart, { bandColor }))}
          />
        </div>
      </PropRow>
      <PropRow id="Band strength" label={t('sankey.strength')}>
        <Slider look="bar" label={t('sankey.bandStrength')} hideLabel value={Math.round(s.bandStrength * 100)} min={15} max={100} step={5} unit="%" onValueChange={(v) => onChange(setSankey(chart, { bandStrength: v / 100 }), true, ID_BAND_STRENGTH)} className="min-w-0 flex-1" />
      </PropRow>
    </>
  )
}

export function SankeyNodeRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = sankeySettings(chart)
  return (
    <>
      <PropRow id="Node width" label={t('sankey.width')}>
        <Slider look="bar" label={t('sankey.nodeWidth')} hideLabel value={s.nodeWidth} min={2} max={40} step={1} unit={t('sankey.px')} onValueChange={(nodeWidth) => onChange(setSankey(chart, { nodeWidth }), true, ID_NODE_WIDTH)} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Node gap" label={t('sankey.gap')}>
        <Slider look="bar" label={t('sankey.nodeGap')} hideLabel value={s.nodeGap} min={0} max={40} step={1} unit={t('sankey.px')} onValueChange={(nodeGap) => onChange(setSankey(chart, { nodeGap }), true, ID_NODE_GAP)} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Ends" label={t('sankey.ends')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('sankey.endsLabel')}
            value={s.align}
            options={[
              { id: 'justify', name: t('sankey.lastColumn'), hint: t('sankey.lastColumnHint') },
              { id: 'left', name: t('sankey.afterFeed'), hint: t('sankey.afterFeedHint') },
            ]}
            onChange={(align) => onChange(setSankey(chart, { align }))}
          />
        </div>
      </PropRow>
      <PropRow id="Names" label={t('sankey.names')}>
        <BarToggle label={t('sankey.nodeNames')} checked={chart.tickLabels} onCheckedChange={(tickLabels) => onChange({ tickLabels })} offIcon={<OffText />} onIcon={<OnText />} />
      </PropRow>
      {chart.tickLabels && (
        <PropRow id="Amounts" label={t('sankey.amounts')}>
          <BarToggle label={t('sankey.amountsLabel')} checked={s.showValues} onCheckedChange={(showValues) => onChange(setSankey(chart, { showValues }))} offIcon={<OffText />} onIcon={<OnText />} />
        </PropRow>
      )}
    </>
  )
}

export function NodesSummary({ chart }: { chart: ChartData }) {
  const names = nodesOf(chart)
  return (
    <span className="flex gap-1">
      {names.slice(0, 6).map((name) => (
        <span key={name} className="size-3.5 rounded-sm ring-1 ring-border-strong ring-inset" style={{ background: nodeColor(chart, names, name) }} />
      ))}
    </span>
  )
}
