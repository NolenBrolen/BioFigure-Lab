import { t } from '@biofigure-lab/i18n'
import type { MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Ungroup } from 'lucide-react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'

export function detachPanelWithUndo(toasts: ReturnType<typeof useToast>, figure: FigureCanvas | null, title = t('toast.panelDetached')): void {
  if (!figure?.detachPanel()) return
  const toastId = toasts.add({
    title,
    actionProps: {
      children: t('toast.undo'),
      onClick: () => {
        toasts.close(toastId)
        figure.undo()
      },
    },
  })
}

export function withPanelMenu(sections: MenuSection[], selection: SelectionInfo | null, toasts: ReturnType<typeof useToast>, figure: FigureCanvas | null): MenuSection[] {
  if (selection?.kind !== 'panel' || selection.count !== 1) return sections
  const panel: MenuSection = selection.grid
    ? { label: t('menu.grid'), actions: [{ label: t('menu.detachGrid'), icon: Ungroup, onClick: () => detachPanelWithUndo(toasts, figure, t('toast.gridDetached')) }] }
    : { label: t('menu.panel'), actions: [{ label: t('menu.detachPanel'), icon: Ungroup, onClick: () => detachPanelWithUndo(toasts, figure) }] }
  return [...sections.slice(0, -1), panel, ...sections.slice(-1)]
}
