import { formatNumber } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'

import { toHex } from '../editor/color'
import type { FigureCanvas, SelectionInfo, SizeChange, StyleChange } from '../editor/FigureCanvas'
import { MAX_MM, MIN_MM, type PageMm } from '../editor/page-size'
import { NumberField } from './fields'
import { MultiFrameRows } from './FrameProperties'
import { OpacityRow, PropNote, PropRow, PropRows, SizeRow } from './properties-pane'

type PropertiesPanelProps = {
  selection: SelectionInfo | null
  home?: string
  onShowHome: () => void
  pageMm: PageMm
  onPageSize: (page: PageMm) => void
  gridMm: number
  snapToGrid: boolean
  onSnapToGrid: (on: boolean) => void
  onChange: (patch: StyleChange) => void
  onResize: (change: SizeChange, keepProportions: boolean) => void
  usedColors?: () => readonly string[]
  figure?: FigureCanvas | null
}

export function PropertiesPanel({ selection, home, onShowHome, pageMm, onPageSize, gridMm, snapToGrid, onSnapToGrid, onChange, onResize, usedColors, figure }: PropertiesPanelProps) {
  const { t } = useTranslation('properties')
  return (
    <aside aria-label={t('page.properties')} className="relative flex min-h-0 shrink-0 flex-col overflow-y-auto bg-panel">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <span className="truncate font-medium">{selection ? selection.name : t('page.page')}</span>
      </div>
      {selection && home ? (
        <div className="flex items-center justify-between gap-2 px-3 py-3">
          <p className="text-xs text-muted-foreground">{t('page.itsPropertiesAreIn', { home })}</p>
          <Button size="sm" onClick={onShowHome}>
            {t('page.show')}
          </Button>
        </div>
      ) : selection ? (
        <PropRows className="grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3">
          <SizeRow width={selection.width} height={selection.height} onResize={onResize} />
          {!selection.noPaint && (
            <>
              <PropRow id="Fill" label={t('page.fill')}>
                <ColorInput label={t('page.fill')} noneLabel={t('page.noFill')} value={toHex(selection.fill)} mixed={selection.fillMixed} onChange={(fill) => onChange({ fill: fill ?? '' })} used={usedColors} className="min-w-0 flex-1" />
              </PropRow>
              <PropRow id="Outline" label={t('page.outline')}>
                <ColorInput label={t('page.outline')} noneLabel={t('page.noOutline')} value={toHex(selection.stroke)} mixed={selection.strokeMixed} onChange={(stroke) => onChange({ stroke: stroke ?? '' })} used={usedColors} className="min-w-0 flex-1" />
              </PropRow>
              <PropRow id="Width" label={t('page.width')}>
                <NumberField label={t('page.outlineWidth')} value={selection.strokeWidthMixed ? undefined : (selection.strokeWidth ?? 0)} suffix={t('page.px')} min={0} max={50} onCommit={(strokeWidth) => onChange({ strokeWidth })} className="w-[4.5rem]" />
              </PropRow>
            </>
          )}
          <OpacityRow opacity={selection.opacityMixed ? undefined : selection.opacity} onChange={(opacity) => onChange({ opacity })} />
          {selection.frames && <MultiFrameRows figure={figure ?? null} frames={selection.frames} used={usedColors} />}
        </PropRows>
      ) : (
        <PropRows className="grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3">
          <PropRow id="Size" label={t('page.size')}>
            <NumberField label={t('page.pageWidth')} prefix={t('pane.widthShort')} value={pageMm.width} min={MIN_MM} max={MAX_MM} onCommit={(width) => onPageSize({ ...pageMm, width: Math.round(width * 10) / 10 })} className="min-w-0 flex-1" />
            <NumberField label={t('page.pageHeight')} prefix={t('pane.heightShort')} value={pageMm.height} min={MIN_MM} max={MAX_MM} onCommit={(height) => onPageSize({ ...pageMm, height: Math.round(height * 10) / 10 })} className="min-w-0 flex-1" />
            <span className="text-xs text-muted-foreground">{t('page.mm')}</span>
          </PropRow>
          <PropRow id="Grid" label={t('page.grid')}>
            <Toggle label={t('page.snapToGrid')} hideLabel checked={snapToGrid} onCheckedChange={onSnapToGrid} />
          </PropRow>
          <PropNote>
            {t('page.gridNote', { mm: formatNumber(gridMm) })}
          </PropNote>
        </PropRows>
      )}
    </aside>
  )
}
