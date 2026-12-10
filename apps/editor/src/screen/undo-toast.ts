import { t } from '@biofigure-lab/i18n'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'

import type { FigureCanvas } from '../editor/FigureCanvas'

type Toasts = Pick<ReturnType<typeof useToast>, 'add' | 'close'>
type Undoable = Pick<FigureCanvas, 'undo' | 'stillLastStep' | 'subscribe'>

export function undoToast(toasts: Toasts, figure: Undoable, title: string, description?: string): void {
  const stillLast = figure.stillLastStep()
  const id = toasts.add({
    title,
    description,
    actionProps: {
      children: t('toast.undo'),
      onClick: () => {
        toasts.close(id)
        if (stillLast()) figure.undo()
      },
    },
    onClose: () => stop(),
  })
  const stop: () => void = figure.subscribe(() => {
    if (!stillLast()) toasts.close(id)
  })
}

export function announceDeletes(toasts: () => Toasts, figure: Undoable & Pick<FigureCanvas, 'onDelete'>): () => void {
  return figure.onDelete((count) => undoToast(toasts(), figure, t('toast.deletedObjects', { count })))
}
