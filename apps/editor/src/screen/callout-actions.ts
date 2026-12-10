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
      children: tp('callout.undo'),
      onClick: () => {
        toasts.close(toastId)
        figure.undo()
      },
    },
  })
}

export async function detachCalloutWithUndo(toasts: Toasts, figure: FigureCanvas | null): Promise<void> {
  if (figure && (await figure.detachCallout())) undoToast(toasts, figure, tp('callout.detached'))
}

export function removeLabelWithUndo(toasts: Toasts, figure: FigureCanvas | null, index: number): void {
  if (figure?.removeCalloutLabel(index)) undoToast(toasts, figure, tp('callout.labelRemoved', { n: index + 1 }))
}

export function withCalloutMenu(sections: MenuSection[], selection: SelectionInfo | null, toasts: Toasts, figure: FigureCanvas | null): MenuSection[] {
  if (selection?.kind !== 'callout' || selection.count !== 1) return sections
  const callout: MenuSection = { label: tp('callout.callout'), actions: [{ label: tp('callout.detachCallout'), icon: Unlink, onClick: () => void detachCalloutWithUndo(toasts, figure) }] }
  return [...sections.slice(0, -1), callout, ...sections.slice(-1)]
}
