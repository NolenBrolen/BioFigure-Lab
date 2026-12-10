import { tFor } from '@biofigure-lab/i18n'
import type { MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Unlink } from 'lucide-react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'

const tp = tFor('properties')

type Toasts = ReturnType<typeof useToast>

function undoToast(toasts: Toasts, figure: FigureCanvas, title: string): void {
  const toastId = toasts.add({
    title,
    actionProps: {
      children: tp('legend.undo'),
      onClick: () => {
        toasts.close(toastId)
        figure.undo()
      },
    },
  })
}

export async function detachLegendWithUndo(toasts: Toasts, figure: FigureCanvas | null): Promise<void> {
  if (figure && (await figure.detachLegend())) undoToast(toasts, figure, tp('legend.detached'))
}

export function removeLegendRowWithUndo(toasts: Toasts, figure: FigureCanvas | null, id: string, label: string): void {
  if (figure?.removeLegendRow(id)) undoToast(toasts, figure, tp('legend.removed', { name: label.trim() || tp('legend.row2') }))
}

export function withLegendMenu(sections: MenuSection[], selection: SelectionInfo | null, toasts: Toasts, figure: FigureCanvas | null): MenuSection[] {
  if (selection?.kind !== 'legend' || selection.count !== 1) return sections
  const legend: MenuSection = { label: tp('legend.legend'), actions: [{ label: tp('legend.detachLegend'), icon: Unlink, onClick: () => void detachLegendWithUndo(toasts, figure) }] }
  return [...sections.slice(0, -1), legend, ...sections.slice(-1)]
}
