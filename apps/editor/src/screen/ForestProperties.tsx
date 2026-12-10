import { useTranslation } from '@biofigure-lab/i18n/react'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'

import { forestSettings, hiddenOnForestLog, type ForestSettings } from '../editor/chart-forest'
import type { ChartData } from '../editor/chart-model'
import { xySettings } from '../editor/chart-xy'
import { Segmented } from './ChartProperties'
import { PropNote, PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
}

const setForest = (chart: ChartData, patch: Partial<ForestSettings>): Partial<ChartData> => ({ forest: { ...forestSettings(chart), ...patch } })

export function ForestPlotRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = forestSettings(chart)
  const hidden = hiddenOnForestLog(chart)
  return (
    <>
      <PropRow id="Measure" label={t('forest.measure')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('forest.measureLabel')}
            value={s.measure}
            options={[
              { id: 'ratio', name: t('forest.ratio'), hint: t('forest.ratioHint') },
              { id: 'difference', name: t('forest.difference'), hint: t('forest.differenceHint') },
            ]}
            onChange={(measure) => onChange({ ...setForest(chart, { measure }), xy: { ...xySettings(chart), xMin: null, xMax: null } })}
          />
        </div>
      </PropRow>
      {hidden > 0 && <PropNote>{t('forest.hiddenOnLog', { count: hidden })}</PropNote>}
      <PropRow id="Overall" label={t('forest.overall')}>
        <Toggle label={t('forest.overallHint')} hideLabel checked={s.overall} onCheckedChange={(overall) => onChange(setForest(chart, { overall }))} />
      </PropRow>
      <PropRow id="Values" label={t('forest.values')}>
        <Toggle label={t('forest.valuesHint')} hideLabel checked={s.values} onCheckedChange={(values) => onChange(setForest(chart, { values }))} />
      </PropRow>
    </>
  )
}
