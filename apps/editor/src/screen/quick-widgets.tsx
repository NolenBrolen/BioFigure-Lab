import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorSwatches } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { ArrowEndTiles } from '@biofigure-lab/ui/components/arrows-panel/ArrowsPanel'
import { ARROW_PRESETS, OPEN_SHAPES, type ArrowLook } from '@biofigure-lab/ui/lib/arrow-geometry'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { ColumnLeft, ColumnRight, DeleteColumn, DeleteRow, RowAbove, RowBelow } from '@biofigure-lab/ui/lib/quick-action-icons'
import type { LucideIcon } from 'lucide-react'

import type { WidgetKind } from '../editor/canvas-actions'
import { groupColor, withGroupColor } from '../editor/chart-model'
import { toHex } from '../editor/color'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import type { TableCommand } from '../editor/table-model'
import { ArrowStyleGrid } from './ArrowProperties'
import { FrameStyleTiles } from './FrameProperties'
import { openPanelTab, type PanelTab } from './panel-tab'
import { PRESET_GROUPS, PresetSwatch, type Preset } from './ShapeProperties'

type Props = { kind: WidgetKind; figure: FigureCanvas; selection: SelectionInfo; close: () => void }

export function QuickWidget({ kind, figure, selection, close }: Props) {
  const { t } = useTranslation()
  const picked = (tab: PanelTab) => {
    close()
    openPanelTab(tab)
  }
  switch (kind) {
    case 'group-color': {
      const chart = selection.chart
      const part = selection.chartPart
      if (!chart || part?.kind !== 'group') return null
      const index = part.index
      const name = chart.groups[index]?.name
      return (
        <ColorSwatches
          label={name ? t('quickWidgets.colorOf', { name }) : t('quickWidgets.color')}
          value={groupColor(chart, index).toLowerCase()}
          onChange={(color) => {
            if (!color) return
            figure.updateChart((current) => ({ ...current, colors: withGroupColor(current, index, color) }))
            picked('chart-colors')
          }}
          used={() => figure.usedColors()}
        />
      )
    }
    case 'frame':
      return <FrameStyleTiles figure={figure} icon={selection} className="w-64" onPicked={() => picked('icon-frame')} />
    case 'style':
      return <StyleGrid figure={figure} shape={selection} onPicked={() => picked('shape-style')} />
    case 'frame-style':
      return <FrameStyleGrid figure={figure} icon={selection} onPicked={() => picked('icon-frame')} />
    case 'arrow-style':
      return <ArrowStyleGrid figure={figure} arrow={selection} />
    case 'ends':
      return <EndsPicker figure={figure} look={selection.arrowLook} onPicked={close} />
    case 'row':
      return (
        <ActionList
          close={close}
          run={(command) => figure.tableCommand(command)}
          items={[
            { label: t('quickWidgets.rowAbove'), icon: RowAbove, command: 'row-above' },
            { label: t('quickWidgets.rowBelow'), icon: RowBelow, command: 'row-below' },
            { label: t('quickWidgets.deleteRow'), icon: DeleteRow, command: 'delete-rows', danger: true },
          ]}
        />
      )
    case 'column':
      return (
        <ActionList
          close={close}
          run={(command) => figure.tableCommand(command)}
          items={[
            { label: t('quickWidgets.columnLeft'), icon: ColumnLeft, command: 'col-left' },
            { label: t('quickWidgets.columnRight'), icon: ColumnRight, command: 'col-right' },
            { label: t('quickWidgets.deleteColumn'), icon: DeleteColumn, command: 'delete-cols', danger: true },
          ]}
        />
      )
  }
}

function StyleGrid({ figure, shape, onPicked }: { figure: FigureCanvas; shape: SelectionInfo; onPicked: () => void }) {
  const open = shape.shapeKind !== undefined && OPEN_SHAPES.has(shape.shapeKind)
  const fill = toHex(shape.fill)?.toLowerCase() ?? ''
  const stroke = toHex(shape.stroke)?.toLowerCase()
  const isOn = (preset: Preset) => stroke === preset.stroke && (open || fill === preset.fill)
  const pick = (preset: Preset) => {
    const patch = open ? { stroke: preset.stroke } : { fill: preset.fill, stroke: preset.stroke }
    figure.change(patch)
    figure.setDrawChoice({ style: patch })
    if (!open) void figure.changeShapeText({ color: preset.text })
    onPicked()
  }
  return <PresetGrid open={open} isOn={isOn} onPick={pick} />
}

function FrameStyleGrid({ figure, icon, onPicked }: { figure: FigureCanvas; icon: SelectionInfo; onPicked: () => void }) {
  const frame = icon.frame
  const isOn = (preset: Preset) => (frame?.fill ?? '').toLowerCase() === preset.fill && frame?.outline?.toLowerCase() === preset.stroke
  return (
    <PresetGrid
      open={false}
      isOn={isOn}
      onPick={(preset) => {
        figure.setFrame({ fill: preset.fill || null, outline: preset.stroke })
        onPicked()
      }}
    />
  )
}

function PresetGrid({ open, isOn, onPick }: { open: boolean; isOn: (preset: Preset) => boolean; onPick: (preset: Preset) => void }) {
  return (
    <div className="grid grid-cols-[auto_repeat(16,22px)] items-center gap-1">
      {PRESET_GROUPS.map((group) => (
        <div key={group.id} role="group" aria-label={group.name} className="contents">
          <span className="pr-2 text-xs text-muted-foreground">{group.name}</span>
          {group.presets.map((preset) => (
            <PresetSwatch key={preset.id} preset={preset} on={isOn(preset)} open={open} onPick={onPick} />
          ))}
          {group.presets.length < 16 && <span style={{ gridColumn: `span ${16 - group.presets.length}` }} />}
        </div>
      ))}
    </div>
  )
}

function EndsPicker({ figure, look, onPicked }: { figure: FigureCanvas; look: ArrowLook | undefined; onPicked: () => void }) {
  if (!look) return null
  const picked = ARROW_PRESETS.find((preset) => preset.start === look.start && preset.end === look.end && preset.mid === look.mid)?.id
  return (
    <ArrowEndTiles
      className="w-80"
      route={look.route}
      line={look.line}
      picked={picked}
      drawTitles={false}
      onPick={(preset) => {
        figure.setDrawChoice({ look: { start: preset.start, end: preset.end, mid: preset.mid } }, true)
        onPicked()
      }}
    />
  )
}

function ActionList({ items, run, close }: { items: { label: string; icon: LucideIcon; command: TableCommand; danger?: boolean }[]; run: (command: TableCommand) => void; close: () => void }) {
  return (
    <div className="flex w-48 flex-col">
      {items.map(({ label, icon: Icon, command, danger }) => (
        <button
          key={command}
          type="button"
          onClick={() => {
            run(command)
            close()
          }}
          className={cn(
            'flex h-8 items-center gap-2 rounded-sm px-2 text-left outline-none',
            'transition-colors duration-(--duration-instant) hover:bg-accent focus-visible:bg-accent',
            danger ? 'mt-1 text-destructive-text hover:bg-destructive/10' : '',
          )}
        >
          <Icon className={cn('size-[18px]', !danger && 'text-muted-foreground')} strokeWidth={1.75} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}
