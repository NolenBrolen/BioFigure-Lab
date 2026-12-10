import { t } from '@biofigure-lab/i18n'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'

import type { FigureCanvas } from '../editor/FigureCanvas'

export function announceChartGrew(toasts: ReturnType<typeof useToast>, figure: FigureCanvas | null, grewFrom: number | undefined): void {
  if (grewFrom === undefined) return
  const toastId = toasts.add({
    title: t('toast.chartGrew'),
    actionProps: {
      children: t('toast.undo'),
      onClick: () => {
        toasts.close(toastId)
        figure?.shrinkChartBack()
      },
    },
  })
}
