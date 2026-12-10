import { ChartDataSection } from '@biofigure-lab/ui/components/graph-panel/ChartDataSection'
import { ImportPreview } from '@biofigure-lab/ui/components/graph-panel/ImportPreview'
import { formatNumber, t } from '@biofigure-lab/i18n'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import type { FigureCanvas } from '../editor/FigureCanvas'
import type { ChartData, ChartGroup } from '../editor/chart-model'
import { buildGroups, ImportCanceled, importTools, pastedName, readFile, readText, type ImportChoice, type ImportSheet } from '../editor/data-import'
import type { DataSet, DatasetStore } from '../editor/storage'
import { importedRowNames } from '../editor/chart-heatmap'
import { usesRowNames } from '@biofigure-lab/ui/lib/graph-kinds'
import { intoGrouped } from '../editor/chart-grouped'
import { importedFlowNames } from '../editor/chart-sankey'
import { xyColumns } from '../editor/chart-xy'
import { announceChartGrew } from './chart-grew-toast'

const SHOW_PROGRESS_FROM = 500_000

type Pending = { fileName: string; sheets: ImportSheet[] }
type Importing = { name: string; fraction: number | null; size: string }

const megabytes = (bytes: number) =>
  formatNumber(Math.max(bytes / 1_000_000, 0.1), { style: 'unit', unit: 'megabyte', minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function useChartData(figure: FigureCanvas | null, chart: ChartData | undefined, store: DatasetStore, data: { onEditData: () => void; dataOpen: boolean; onCloseData: () => void }): { section: ReactNode; dialog: ReactNode } {
  const toasts = useToast()
  const [datasets, setDatasets] = useState<DataSet[] | undefined>(undefined)
  const [pending, setPending] = useState<Pending | undefined>(undefined)
  const [importing, setImporting] = useState<Importing | undefined>(undefined)
  const reading = useRef<AbortController | undefined>(undefined)

  const reload = useCallback(() => store.list().then(setDatasets, () => setDatasets([])), [store])
  useEffect(() => {
    void reload()
  }, [reload])

  const putInChart = (set: Pick<DataSet, 'id' | 'name'>, groups: ChartGroup[], importedAt: number, rowNames?: string[], flowNames?: { rowNames: string[]; toNames: string[] }, groupNames?: string[]) => {
    const names = (current: ChartData) => (usesRowNames(current.kind) ? { rowNames: current.kind === 'ellipses' ? groupNames : rowNames } : current.kind === 'sankey' ? { rowNames: flowNames?.rowNames, toNames: flowNames?.toNames } : {})
    announceChartGrew(toasts, figure, figure?.updateChart((current) => ({ ...current, ...intoGrouped(current, groups), ...names(current), source: { id: set.id, name: set.name, importedAt } }), true, undefined, true))
  }

  const importFile = async (file: File) => {
    reading.current?.abort()
    const controller = new AbortController()
    reading.current = controller
    if (file.size > SHOW_PROGRESS_FROM) setImporting({ name: file.name, fraction: null, size: megabytes(file.size) })
    try {
      const sheets = await readFile(file, {
        signal: controller.signal,
        onProgress: (fraction) => setImporting((now) => now && { ...now, fraction }),
      })
      setPending({ fileName: file.name, sheets })
    } catch (error) {
      if (!(error instanceof ImportCanceled)) toasts.add({ title: t('chartData.readFailedTitle', { name: file.name }), description: t('chartData.readFailedText') })
    } finally {
      if (reading.current === controller) {
        reading.current = undefined
        setImporting(undefined)
      }
    }
  }

  const paste = async () => {
    try {
      const rows = readText(await navigator.clipboard.readText())
      if (rows.length === 0) {
        toasts.add({ title: t('chartData.nothingToPasteTitle'), description: t('chartData.nothingToPasteText') })
        return
      }
      setPending({ fileName: pastedName(new Date()), sheets: [{ name: t('defaults.pastedSheet'), rows }] })
    } catch {
      toasts.add({ title: t('chartData.clipboardTitle'), description: t('chartData.clipboardText') })
    }
  }

  const applyChoice = async (choice: ImportChoice) => {
    if (!pending) return
    const sheet = pending.sheets.find((s) => s.name === choice.sheet) ?? pending.sheets[0]
    const groups = buildGroups(sheet?.rows ?? [], choice)
    if (groups.length === 0) return
    const name = pending.sheets.length > 1 ? `${pending.fileName} (${sheet?.name})` : pending.fileName
    setPending(undefined)
    const saved = await store.add(name, groups)
    putInChart(saved, groups, saved.createdAt, importedRowNames(sheet?.rows ?? [], choice), importedFlowNames(sheet?.rows ?? [], choice), importedRowNames(sheet?.rows ?? [], choice, true))
    void reload()
  }

  const remove = async (id: string) => {
    const removed = await store.remove(id)
    void reload()
    if (!removed) return
    const toastId = toasts.add({
      title: t('chartData.deleted', { name: removed.name }),
      actionProps: {
        children: t('toast.undo'),
        onClick: () => {
          toasts.close(toastId)
          void store.restore(removed).then(reload)
        },
      },
    })
  }

  const section = chart && (
    <ChartDataSection
      groups={chart.groups}
      colors={chart.colors}
      xy={xyColumns(chart)}
      source={chart.source}
      datasets={datasets}
      importing={importing}
      onEditData={data.onEditData}
      dataOpen={data.dataOpen}
      onCloseData={data.onCloseData}
      onImportFile={(file) => void importFile(file)}
      onPaste={() => void paste()}
      onUseDataset={(id) => {
        const set = datasets?.find((d) => d.id === id)
        if (set) putInChart(set, set.groups, set.updatedAt)
      }}
      onRename={(id, name) => void store.rename(id, name).then(reload)}
      onDuplicate={(id) => void store.duplicate(id).then(reload)}
      onDelete={(id) => void remove(id)}
      onCancelImport={() => reading.current?.abort()}
    />
  )
  const dialog = pending && chart && (
    <ImportPreview key={pending.fileName} open fileName={pending.fileName} sheets={pending.sheets} tools={importTools} colors={chart.colors} onUse={(choice) => void applyChoice(choice)} onCancel={() => setPending(undefined)} />
  )
  return { section, dialog }
}
