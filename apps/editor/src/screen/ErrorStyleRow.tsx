import { useTranslation } from '@biofigure-lab/i18n/react'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'

import { canBand, type ChartData, type ErrorStyle } from '../editor/chart-model'
import { replicatesOf } from '../editor/chart-xy'
import { PropRow } from './properties-pane'

type IconProps = { className?: string }

const LINE = 'M3 15 8 11l5 2 8-7'

function ErrorBarsIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LINE} />
      <path d="M8 7v8M6.5 7h3M6.5 15h3M13 9v8M11.5 9h3M11.5 17h3" strokeWidth={1.25} />
    </svg>
  )
}

function ErrorBandIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12 8 7.5l5 2 8-7.5V9l-8 7.5-5-2L3 18Z" fill="currentColor" fillOpacity={0.25} stroke="none" />
      <path d={LINE} />
    </svg>
  )
}

export const showsErrorStyle = (chart: ChartData): boolean => canBand(chart.kind) && (chart.kind === 'line' || replicatesOf(chart) > 1) && chart.errorBars !== 'none'

export function ErrorStyleRow({ chart, onChange }: { chart: ChartData; onChange: (patch: Partial<ChartData>) => void }) {
  const { t } = useTranslation('properties')
  return (
    <PropRow id="Error style" label={t('chart.errorStyle')} top>
      <SegmentedToggle<ErrorStyle>
        label={t('chart.errorStyleHint')}
        stacked
        className="w-full"
        value={chart.errorStyle ?? 'bars'}
        options={[
          { value: 'bars', label: t('chart.errorStyleBars'), icon: ErrorBarsIcon },
          { value: 'band', label: t('chart.errorStyleBand'), icon: ErrorBandIcon },
        ]}
        onValueChange={(errorStyle) => onChange({ errorStyle })}
      />
    </PropRow>
  )
}
