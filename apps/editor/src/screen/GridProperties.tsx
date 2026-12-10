import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { Tooltip } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { LayoutGrid, Ungroup } from 'lucide-react'
import { useMemo } from 'react'

import { figureGridSvg } from '../editor/blocks'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { GAP_RANGE, GRID_LAYOUTS, type GridLayout } from '../editor/grid-block'
import { detachPanelWithUndo } from './detach-panel'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { SlideLettersRows } from './SlideLetters'

const MERGE_GRID_GAP = 'grid-gap'

export function GridLayoutPicture({ layout, className }: { layout: GridLayout; className?: string }) {
  const svg = useMemo(() => figureGridSvg(layout.id), [layout.id])
  return <span aria-hidden="true" className={cn('block', className)} dangerouslySetInnerHTML={{ __html: svg }} />
}

type Props = {
  figure: FigureCanvas | null
  grid: SelectionInfo
  onBack: () => void
}

export function GridProperties({ figure, grid, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const expanded = useExpandedControls()
  const settings = grid.grid
  if (!settings) return null
  return (
    <>
      <PropertiesHeader backLabel={t('grid.backToBlocks')} picture={<LayoutGrid />} name={t('grid.figureGrid')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <PropRows className="rounded-lg border border-border bg-muted/40">
        <PropRow id="Layout" label={t('grid.layout')} wide>
          <div role="group" aria-label={t('grid.gridLayout')} className="grid w-full grid-cols-5 gap-1.5">
            {GRID_LAYOUTS.map((layout) => {
              const on = settings.layout === layout.id
              const off = !on && layout.cells.length < settings.filled
              return (
                <Tooltip key={layout.id} side="top" label={off ? t('grid.fewerCellsNamed', { name: layout.name }) : layout.name}>
                  <button
                    type="button"
                    aria-label={layout.name}
                    aria-pressed={on}
                    aria-disabled={off || undefined}
                    aria-description={off ? t('grid.fewerCells') : undefined}
                    onClick={off ? undefined : () => figure?.setGridLayout(layout.id)}
                    className={cn(
                      'flex h-10 items-center justify-center rounded-md border p-1 transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-ring',
                      on ? 'border-primary/25 bg-primary-subtle text-primary-subtle-foreground' : 'border-border-strong bg-panel text-muted-foreground',
                      off ? 'cursor-default opacity-40' : on ? 'hover:bg-primary-subtle-hover' : 'hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <GridLayoutPicture layout={layout} className="h-full w-full" />
                  </button>
                </Tooltip>
              )
            })}
          </div>
        </PropRow>
        <PropRow id="Letters" label={t('grid.letters')}>
          <Toggle label={t('grid.panelLetters')} hideLabel checked={settings.letters} onCheckedChange={(letters) => figure?.setFigureGrid({ letters })} />
        </PropRow>
          {settings.letters && grid.letters && <SlideLettersRows figure={figure} letters={grid.letters} />}
        <PropRow id="Legend" label={t('grid.legend')}>
          <Toggle label={t('grid.sharedLegend')} hideLabel checked={settings.legend} onCheckedChange={(legend) => figure?.setFigureGrid({ legend })} />
        </PropRow>
        </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3">
        <PropRow id="Gap" label={t('grid.gap')}>
          <Slider
            look={expanded ? 'bar' : undefined}
            label={t('grid.gap')}
            hideLabel
            min={GAP_RANGE.min}
            max={GAP_RANGE.max}
            value={Math.round(settings.gap)}
            unit={t('grid.px')}
            onValueChange={(gap) => figure?.setFigureGrid({ gap }, MERGE_GRID_GAP)}
            className="min-w-0 flex-1"
          />
        </PropRow>
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachPanelWithUndo(toasts, figure, t('grid.gridDetached'))}>
          <Ungroup aria-hidden="true" />
          {t('grid.detachGrid')}
        </Button>
      </div>
    </>
  )
}
