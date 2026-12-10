import { useTranslation } from '@biofigure-lab/i18n/react'
import { FileUp } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { Button } from '../button/Button'
import { ErrorBarPicker, type ErrorBars } from './ErrorBarPicker'
import { GraphTypePicker, GraphTypePicture, usesErrorBars, type ChartKind } from './GraphTypePicker'

export type { ChartKind }
export type { ErrorBars }

export const ChartPicture = GraphTypePicture

export type GraphPanelProps = {
  /** The chart kind whose placing tool is on, if any. */
  picked?: ChartKind
  onPick: (kind: ChartKind) => void
  errorBars: ErrorBars
  onErrorBarsChange: (bars: ErrorBars) => void
  /** A chart is selected: the tiles and buttons show and change it. */
  editing?: boolean
  /** Opens the matplotlib import (a button under the pickers); left out, there is no such button. */
  onImportMatplotlib?: () => void
  className?: string
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="pt-1">
      <h3 className="section-label flex h-7 items-center">{label}</h3>
      {children}
    </section>
  )
}

export function GraphPanel({ picked, onPick, errorBars, onErrorBarsChange, editing = false, onImportMatplotlib, className }: GraphPanelProps) {
  const { t } = useTranslation('ui')
  return (
    <div className={cn('flex flex-col', className)}>
      <Section label={t('graphPanel.chart')}>
        <GraphTypePicker value={picked} onChange={onPick} />
      </Section>
      {(picked === undefined || usesErrorBars(picked)) && (
        <Section label={t('graphPanel.errorBars')}>
          <ErrorBarPicker value={errorBars} onChange={onErrorBarsChange} />
        </Section>
      )}
      {onImportMatplotlib && !editing && (
        <Section label={t('graphPanel.fromMatplotlib')}>
          <Button variant="secondary" className="w-full" onClick={onImportMatplotlib}>
            <FileUp aria-hidden="true" /> {t('graphPanel.importMatplotlib')}
          </Button>
        </Section>
      )}
      {editing && <p className="pt-3 text-xs text-muted-foreground">{t('graphPanel.editingNote')}</p>}
    </div>
  )
}
