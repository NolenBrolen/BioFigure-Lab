import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ChartDataEditor, type DataLine, type DataSets, type DataView } from '@biofigure-lab/ui/components/graph-panel/ChartDataEditor'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ChartPicture, GraphPanel, type ChartKind, type ErrorBars } from '@biofigure-lab/ui/components/graph-panel/GraphPanel'
import { GraphList } from '@biofigure-lab/ui/components/graph-panel/GraphTypePicker'
import { MatplotlibImportDialog } from '@biofigure-lab/ui/components/matplotlib-import/MatplotlibImportDialog'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { isGrouped } from '@biofigure-lab/ui/lib/graph-kinds'
import { useEditorPhoneLayout } from '@biofigure-lab/ui/lib/use-media-query'
import { useEffect, useRef, useState } from 'react'

import { measureText } from '../editor/ChartObject'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import type { Tool } from '../editor/shapes'
import type { DatasetStore } from '../editor/storage'
import { undoToast } from './undo-toast'
import { addGroup, addRow, chartSvg, groupColor, moveGroup, parseNumber, parsePasted, pasteInto, removeGroup, removeRow, renameGroup, restoreRow, setValue, type ChartData } from '../editor/chart-model'
import { applyChartChange } from '../editor/chart-kind-switch'
import { addLineRow, comboOf, isCombo, pasteIntoLine, setLineValue } from '../editor/chart-combo'
import { addSubgroup, cellValues, pasteIntoCell, removeSubgroup, renameSubgroup, setCellValue, subgroupCount, subgroupNames, subgroupLabel } from '../editor/chart-grouped'
import { pasteHeatmap, renameRow } from '../editor/chart-heatmap'
import { pasteFlows, renameSource, renameTarget } from '../editor/chart-sankey'
import { isSankey, usesRowNames } from '@biofigure-lab/ui/lib/graph-kinds'
import { tableColors } from '../editor/chart-xy'
import { ChartProperties } from './ChartProperties'
import { PropertiesHeader } from './properties-pane'
import { announceChartGrew } from './chart-grew-toast'
import { useChartData } from './useChartData'

type GraphViewProps = {
  figure: FigureCanvas | null
  tool: Tool
  selection?: SelectionInfo
  open: boolean
  onBack: () => void
  onShowData: () => void
  dataOpen: boolean
  onCloseData: () => void
  datasets: DatasetStore
  waiting?: { onCancel: () => void }
  onImportChart: (file: File) => Promise<boolean>
}

export function GraphView({ figure, tool, selection, open, onBack, onShowData, dataOpen, onCloseData, datasets, waiting, onImportChart }: GraphViewProps) {
  const { t } = useTranslation('canvas')
  const [kind, setKind] = useState<ChartKind>('bar')
  const [chosenBars, setChosenBars] = useState<ErrorBars>('sd')
  const toasts = useToast()
  const chart = selection?.chart
  const expanded = useExpandedControls()
  const phone = useEditorPhoneLayout()
  const [importing, setImporting] = useState<'closed' | 'open' | 'busy'>('closed')
  const data = useChartData(figure, chart, datasets, { onEditData: onShowData, dataOpen, onCloseData })
  if (open && selection && chart) {
    return (
      <aside aria-label={t('graph.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
        {expanded && <PropertiesHeader backLabel={t('graph.backToGraphs')} picture={<ChartPicture kind={chart.kind} />} name={selection.name} onBack={onBack} />}
        <ChartProperties
          header={{ backLabel: t('graph.backToGraphs'), picture: <ChartPicture kind={chart.kind} className="size-5" />, name: selection.name, onBack }}
          chart={chart}
          onChange={(patch, save, mergeKey) => {
            const fit = 'test' in patch || 'showNs' in patch || 'correction' in patch
            announceChartGrew(toasts, figure, figure?.updateChart((current) => applyChartChange(current, patch), save, mergeKey && `chart:${mergeKey}`, fit))
          }}
          onSave={() => figure?.saveChart()}
          onShowData={onShowData}
          dataSection={data.section}
          data={<ChartDataSheet figure={figure} chart={chart} />}
          usedColors={() => figure?.usedColors() ?? []}
          size={{ width: selection.width, height: selection.height }}
          opacity={selection.opacity}
          onResize={(change, keep) => figure?.resize(change, keep)}
          onOpacity={(opacity) => figure?.change({ opacity })}
        />
        {data.dialog}
      </aside>
    )
  }
  if (waiting) {
    return (
      <aside aria-label={t('graph.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel p-3 [scrollbar-gutter:stable]">
        <div role="status" className="mb-3 flex items-center gap-2 rounded-md border border-primary/25 bg-primary-subtle px-2.5 py-2 text-xs text-primary-subtle-foreground">
          <span className="min-w-0 flex-1">{t('graph.pickForSpace')}</span>
          <Button size="sm" variant="ghost" onClick={waiting.onCancel}>
            {t('graph.cancel')}
          </Button>
        </div>
        <GraphList
          onPick={(next) => {
            setKind(next)
            figure?.fillChartSpace(next)
          }}
        />
      </aside>
    )
  }
  return (
    <aside aria-label={t('graph.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel p-3 [scrollbar-gutter:stable]">
      <MatplotlibImportDialog
        open={importing !== 'closed'}
        busy={importing === 'busy'}
        placement={phone ? 'sheet' : 'center'}
        onOpenChange={(open) => setImporting(open ? 'open' : 'closed')}
        onFile={(file) => {
          setImporting('busy')
          void onImportChart(file).finally(() => setImporting('closed'))
        }}
      />
      <GraphPanel
        onImportMatplotlib={figure ? () => setImporting('open') : undefined}
        picked={chart?.kind ?? (tool === 'chart' ? kind : undefined)}
        editing={chart !== undefined}
        onPick={(next) => {
          setKind(next)
          figure?.setChartChoice({ kind: next })
          if (chart) figure?.updateChart((d) => applyChartChange(d, { kind: next }))
          else figure?.setTool('chart')
        }}
        errorBars={chart?.errorBars ?? chosenBars}
        onErrorBarsChange={(errorBars) => {
          setChosenBars(errorBars)
          figure?.setChartChoice({ errorBars })
        }}
      />
    </aside>
  )
}

const DATA_PANEL_HEIGHT = 224
const DATA_PANEL_GAP = 12

export function dataPanelRoom() {
  return DATA_PANEL_HEIGHT + 2 * DATA_PANEL_GAP + 16
}

export function ChartDataDrawer({ figure, chart, onClose, fullScreen, onFullScreenChange }: { figure: FigureCanvas | null; chart: ChartData; onClose: () => void; fullScreen: boolean; onFullScreenChange: (on: boolean) => void }) {
  const [view, setView] = useState<DataView>('table')
  const update = (change: (chart: ChartData) => ChartData) => figure?.updateChart(change)
  const type = typing(figure)
  const removeRowWithUndo = useRemoveRow(figure, chart)
  const removals = useRemovals(figure, chart)
  return (
    <ChartDataEditor
      className="absolute z-20 overflow-hidden rounded-lg border shadow-(--elevation-lg)"
      style={{ left: DATA_PANEL_GAP, right: DATA_PANEL_GAP, bottom: DATA_PANEL_GAP, ...(fullScreen ? { top: DATA_PANEL_GAP } : { height: DATA_PANEL_HEIGHT }) }}
      onClose={onClose}
      fullScreen={fullScreen}
      onFullScreenChange={onFullScreenChange}
      preview={<ChartPreview chart={chart} />}
      groups={chart.groups}
      colors={dataColors(chart)}
      view={isSankey(chart.kind) ? 'table' : view}
      tableOnly={isSankey(chart.kind)}
      onViewChange={setView}
      onValue={(c, r, text) => type((d) => setValue(d, c, r, text))}
      onRename={(c, name) => type((d) => renameGroup(d, c, name))}
      onEditEnd={() => figure?.saveChart()}
      onPaste={(text, at) => update((d) => pasteData(d, text, at))}
      {...rowNameProps(chart, type)}
      line={lineProps(chart, update, type)}
      sets={setsProps(chart, update, type, removals.subgroup)}
      onRemoveRow={removeRowWithUndo}
      onAddGroup={() => update(addGroup)}
      onRemoveGroup={removals.group}
      onMoveGroup={(from, to) => update((d) => moveGroup(d, from, to > from ? to - 1 : to))}
      onAddRow={() => update(addRow)}
    />
  )
}

const typing = (figure: FigureCanvas | null) => (change: (chart: ChartData) => ChartData) => figure?.updateChart(change, false)

function useRemoveRow(figure: FigureCanvas | null, chart: ChartData) {
  const { t } = useTranslation('canvas')
  const toasts = useToast()
  const shown = useRef(new Set<string>())
  const id = figure?.chartId()
  const close = useRef(toasts.close)
  close.current = toasts.close
  useEffect(() => {
    const open = shown.current
    return () => {
      for (const toastId of open) close.current(toastId)
      open.clear()
    }
  }, [id])
  return (r: number) => {
    const before = chart
    figure?.updateChart((d) => removeRow(d, r))
    const toastId = toasts.add({
      title: t('graph.removedRow', { number: r + 1 }),
      actionProps: {
        children: t('graph.undo'),
        onClick: () => {
          toasts.close(toastId)
          figure?.updateChart((d) => restoreRow(d, before, r))
        },
      },
    })
    shown.current.add(toastId)
  }
}

function ChartPreview({ chart }: { chart: ChartData }) {
  const { t } = useTranslation('canvas')
  const svg = chartSvg(chart, measureText).join('')
  return (
    <div className="grid size-full min-h-0 min-w-0 place-items-center p-3">
      <svg
        role="img"
        aria-label={t('graph.chartPreview')}
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        className="max-h-full max-w-full rounded-md bg-white shadow-sm dark:brightness-(--page-dim)"
        style={{ aspectRatio: `${chart.width} / ${chart.height}`, width: '100%' }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  )
}

function useRemovals(figure: FigureCanvas | null, chart: ChartData) {
  const { t } = useTranslation('canvas')
  const toasts = useToast()
  const remove = (change: (chart: ChartData) => ChartData, title: string, description?: string) => {
    if (!figure) return
    figure.updateChart(change)
    undoToast(toasts, figure, title, description)
  }
  return {
    group: (c: number) => {
      const group = chart.groups[c]
      const values = group?.values.filter((v) => v !== null).length ?? 0
      remove((d) => removeGroup(d, c), t('graph.removedGroup', { name: group?.name || t('graph.groupNumber', { number: c + 1 }) }), t('graph.groupValues', { count: values }))
    },
    row: (r: number) => remove((d) => removeRow(d, r), t('graph.removedRow', { number: r + 1 })),
    subgroup: (j: number) => {
      const values = chart.groups.reduce((n, g) => n + cellValues(g, j).filter((v) => v !== null).length, 0)
      remove((d) => removeSubgroup(d, j), t('graph.removedGroup', { name: subgroupLabel(chart, j) }), t('graph.groupValues', { count: values }))
    },
  }
}

function ChartDataSheet({ figure, chart }: { figure: FigureCanvas | null; chart: ChartData }) {
  const [view, setView] = useState<DataView>('groups')
  const update = (change: (chart: ChartData) => ChartData) => figure?.updateChart(change)
  const type = typing(figure)
  const removals = useRemovals(figure, chart)
  return (
    <ChartDataEditor
      className="w-full"
      groups={chart.groups}
      colors={dataColors(chart)}
      view={isSankey(chart.kind) ? 'table' : view}
      tableOnly={isSankey(chart.kind)}
      onViewChange={setView}
      onValue={(c, r, text) => type((d) => setValue(d, c, r, text))}
      onRename={(c, name) => type((d) => renameGroup(d, c, name))}
      onEditEnd={() => figure?.saveChart()}
      onPaste={(text, at) => update((d) => pasteData(d, text, at))}
      {...rowNameProps(chart, type)}
      line={lineProps(chart, update, type)}
      sets={setsProps(chart, update, type, removals.subgroup)}
      onAddGroup={() => update(addGroup)}
      onRemoveGroup={removals.group}
      onRemoveRow={removals.row}
      onMoveGroup={(from, to) => update((d) => moveGroup(d, from, to > from ? to - 1 : to))}
      onAddRow={() => update(addRow)}
    />
  )
}

const pasteData = (chart: ChartData, text: string, at: { group: number; row: number }) =>
  isSankey(chart.kind) ? pasteFlows(chart, text, at) : usesRowNames(chart.kind) ? pasteHeatmap(chart, text, { r: Math.max(at.row, 0), c: at.group }) : pasteInto(chart, text, { r: Math.max(at.row, 0), c: at.group })

const tc = tFor('canvas')

const rowNameProps = (chart: ChartData, update: (change: (chart: ChartData) => ChartData) => void) =>
  isSankey(chart.kind)
    ? {
        rowNames: chart.rowNames ?? [],
        onRenameRow: (r: number, name: string) => update((d) => renameSource(d, r, name)),
        rowNamesTitle: tc('graph.sankeyFrom'),
        secondNames: { title: tc('graph.sankeyTo'), names: chart.toNames ?? [], onRename: (r: number, name: string) => update((d) => renameTarget(d, r, name)) },
      }
    : usesRowNames(chart.kind) ? { rowNames: chart.rowNames ?? [], onRenameRow: (r: number, name: string) => update((d) => renameRow(d, r, name)) } : {}

function lineProps(chart: ChartData, update: (change: (chart: ChartData) => ChartData) => void, type: (change: (chart: ChartData) => ChartData) => void): DataLine | undefined {
  if (!isCombo(chart.kind)) return undefined
  return {
    barsTitle: chart.yTitle,
    title: comboOf(chart).title,
    values: chart.groups.map((g) => g.line ?? []),
    onValue: (c, r, text) => type((d) => setLineValue(d, c, r, parseNumber(text))),
    onPaste: (text, at) => {
      const columns = parsePasted(text)
      const rows = Array.from({ length: Math.max(0, ...columns.map((col) => col.values.length)) }, (_, r) => columns.map((col) => col.values[r] ?? null))
      update((d) => pasteIntoLine(d, rows, { r: Math.max(at.row, 0), c: at.group }))
    },
    onAddRow: () => update(addLineRow),
  }
}

const dataColors = (chart: ChartData) => (isGrouped(chart.kind) ? [groupColor(chart, 0)] : tableColors(chart))

function setsProps(chart: ChartData, update: (change: (chart: ChartData) => ChartData) => void, type: (change: (chart: ChartData) => ChartData) => void, onRemove: (set: number) => void): DataSets | undefined {
  if (!isGrouped(chart.kind)) return undefined
  const k = subgroupCount(chart)
  return {
    names: subgroupNames(chart),
    colors: Array.from({ length: k }, (_, j) => groupColor(chart, j)),
    values: Array.from({ length: k - 1 }, (_, j) => chart.groups.map((g) => cellValues(g, j + 1))),
    onRename: (set, name) => type((d) => renameSubgroup(d, set, name)),
    onValue: (set, c, r, text) => type((d) => setCellValue(d, set, c, r, parseNumber(text))),
    onPaste: (set, text, at) => {
      const columns = parsePasted(text)
      const rows = Array.from({ length: Math.max(0, ...columns.map((col) => col.values.length)) }, (_, r) => columns.map((col) => col.values[r] ?? null))
      update((d) => pasteIntoCell(d, set, rows, { r: Math.max(at.row, 0), c: at.group }))
    },
    onAdd: () => update(addSubgroup),
    onRemove,
  }
}
