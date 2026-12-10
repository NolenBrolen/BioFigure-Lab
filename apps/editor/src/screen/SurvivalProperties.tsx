import { useTranslation } from '@biofigure-lab/i18n/react'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'

import type { ChartData } from '../editor/chart-model'
import { survivalSettings, type SurvivalSettings } from '../editor/chart-survival'
import { PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
}

const setSurvival = (chart: ChartData, patch: Partial<SurvivalSettings>): Partial<ChartData> => ({ survival: { ...survivalSettings(chart), ...patch } })

const PLOT_ROWS = [
  { id: 'Censor ticks', key: 'censorTicks', label: 'survival.censorTicks', hint: 'survival.censorTicksHint' },
  { id: 'CI band', key: 'band', label: 'survival.band', hint: 'survival.bandHint' },
  { id: 'At risk', key: 'atRisk', label: 'survival.atRisk', hint: 'survival.atRiskHint' },
  { id: 'Percent', key: 'percent', label: 'survival.percent', hint: 'survival.percentHint' },
] as const

export function SurvivalPlotRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = survivalSettings(chart)
  return (
    <>
      {PLOT_ROWS.map((row) => (
        <PropRow key={row.id} id={row.id} label={t(row.label)}>
          <Toggle label={t(row.hint)} hideLabel checked={s[row.key]} onCheckedChange={(on) => onChange(setSurvival(chart, { [row.key]: on }))} />
        </PropRow>
      ))}
    </>
  )
}

export function SurvivalStatsRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = survivalSettings(chart)
  return (
    <>
      <PropRow id="Log-rank" label={t('survival.logRank')}>
        <Toggle label={t('survival.logRankHint')} hideLabel checked={s.logRank} onCheckedChange={(logRank) => onChange(setSurvival(chart, { logRank }))} />
      </PropRow>
      <PropRow id="Test note" label={t('chart.testNote')}>
        <Toggle label={t('survival.noteHint')} hideLabel checked={chart.testNote} onCheckedChange={(testNote) => onChange({ testNote })} />
      </PropRow>
    </>
  )
}
