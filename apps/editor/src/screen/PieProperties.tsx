import { useTranslation } from '@biofigure-lab/i18n/react'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'

import type { ChartData } from '../editor/chart-model'
import { HOLE_MAX, HOLE_MIN, pieSettings, type PieSettings } from '../editor/chart-pie'
import { Segmented } from './ChartProperties'
import { PropNote, PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean, mergeKey?: string) => void
}

const ID_HOLE = 'pieHole'

export function PieRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = pieSettings(chart)
  const set = (patch: Partial<PieSettings>, save?: boolean, mergeKey?: string) => onChange({ pie: { ...s, ...patch } }, save, mergeKey)
  const donut = chart.kind === 'donut'
  const hidesSubgroups = chart.groups.some((g) => (g.sets ?? []).length > 0)
  return (
    <>
      <PropRow id="Labels" label={t('pie.labels')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('pie.labelPlace')}
            value={s.labels}
            options={[
              { id: 'inside', name: t('pie.inside'), hint: t('pie.insideHint') },
              { id: 'outside', name: t('pie.outside'), hint: t('pie.outsideHint') },
              { id: 'none', name: t('pie.none') },
            ]}
            onChange={(labels) => set({ labels })}
          />
        </div>
      </PropRow>
      {s.labels !== 'none' && (
        <PropRow id="Show" label={t('pie.show')}>
          <div className="min-w-0 flex-1">
            <Segmented
              label={t('pie.showWhat')}
              value={s.show}
              options={[
                { id: 'percent', name: t('pie.percent'), hint: t('pie.percentHint') },
                { id: 'value', name: t('pie.value'), hint: t('pie.valueHint') },
              ]}
              onChange={(show) => set({ show })}
            />
          </div>
        </PropRow>
      )}
      <PropRow id="Order" label={t('pie.order')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('pie.sliceOrder')}
            value={s.order}
            options={[
              { id: 'data', name: t('pie.asTyped'), hint: t('pie.asTypedHint') },
              { id: 'largest', name: t('pie.largestFirst') },
            ]}
            onChange={(order) => set({ order })}
          />
        </div>
      </PropRow>
      {donut && (
        <>
          <PropRow id="Hole" label={t('pie.hole')}>
            <Slider
              look="bar"
              label={t('pie.holeSize')}
              hideLabel
              value={Math.round(s.hole * 100)}
              min={HOLE_MIN * 100}
              max={HOLE_MAX * 100}
              step={5}
              unit="%"
              onValueChange={(value) => set({ hole: value / 100 }, true, ID_HOLE)}
              className="min-w-0 flex-1"
            />
          </PropRow>
          <PropRow id="Total" label={t('pie.total')}>
            <Toggle label={t('pie.totalInHole')} hideLabel checked={s.total} onCheckedChange={(total) => set({ total })} />
          </PropRow>
        </>
      )}
      {hidesSubgroups && <PropNote>{t('pie.subgroupsHidden')}</PropNote>}
    </>
  )
}
