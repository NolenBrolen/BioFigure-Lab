import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorMenu } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'

import { areaSettings } from '../editor/chart-area'
import { COLOR_BLIND_SAFE, groupColor, type ChartData } from '../editor/chart-model'
import { PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
}

export function AreaRows({ chart, onChange }: Props) {
  const { t } = useTranslation('properties')
  const s = areaSettings(chart)
  return (
    <PropRow id="100%" label={t('area.percent')}>
      <Toggle label={t('area.percentHint')} hideLabel checked={s.percent} onCheckedChange={(percent) => onChange({ area: { ...s, percent } })} />
    </PropRow>
  )
}

export function AreaColorRows({ chart, onChange, usedColors }: Props & { usedColors?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  const layers = chart.groups.slice(1)
  const setColor = (layer: number, color: string) => {
    const colors = Array.from({ length: Math.max(layers.length, layer + 1) }, (_, j) => groupColor(chart, j))
    colors[layer] = color
    onChange({ colors })
  }
  return (
    <PropRow id="Colors" label={t('chart.colors')} top>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {layers.map((group, i) => {
          const name = group.name.trim() || t('chart.groupNLower', { n: i + 1 })
          return (
            <ColorMenu
              key={i}
              label={t('chart.colorOf', { name })}
              value={groupColor(chart, i).toLowerCase()}
              used={usedColors}
              onChange={(color) => color && setColor(i, color)}
              trigger={
                <button
                  type="button"
                  aria-label={t('chart.colorOf', { name })}
                  title={name}
                  style={{ background: groupColor(chart, i) }}
                  className="size-6 cursor-pointer rounded-sm ring-1 ring-border-strong ring-inset focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                />
              }
            />
          )
        })}
        <button type="button" onClick={() => onChange({ colors: [...COLOR_BLIND_SAFE] })} className="h-6 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
          {t('chart.reset')}
        </button>
      </div>
    </PropRow>
  )
}
