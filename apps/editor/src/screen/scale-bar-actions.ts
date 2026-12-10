import { t } from '@biofigure-lab/i18n'
import type { MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Unlink } from 'lucide-react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'

type Toasts = ReturnType<typeof useToast>

export function detachScaleBarWithUndo(toasts: Toasts, figure: FigureCanvas | null): void {
  if (!figure?.detachScaleBar()) return
  const toastId = toasts.add({
    title: t('scaleBar.detached', { ns: 'properties' }),
    actionProps: {
      children: t('scaleBar.undo', { ns: 'properties' }),
      onClick: () => {
        toasts.close(toastId)
        figure.undo()
      },
    },
  })
}

export function withScaleBarMenu(sections: MenuSection[], selection: SelectionInfo | null, toasts: Toasts, figure: FigureCanvas | null): MenuSection[] {
  if (selection?.kind !== 'scalebar' || selection.count !== 1) return sections
  const bar: MenuSection = { label: t('scaleBar.scaleBar', { ns: 'properties' }), actions: [{ label: t('scaleBar.detachScaleBar', { ns: 'properties' }), icon: Unlink, onClick: () => detachScaleBarWithUndo(toasts, figure) }] }
  return [...sections.slice(0, -1), bar, ...sections.slice(-1)]
}
