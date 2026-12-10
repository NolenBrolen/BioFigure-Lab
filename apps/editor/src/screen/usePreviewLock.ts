import { useEffect } from 'react'

import type { FigureCanvas } from '../editor/FigureCanvas'

export function usePreviewLock(figure: Pick<FigureCanvas, 'clearSelection' | 'setTool'> | null | undefined, previewing: boolean) {
  useEffect(() => {
    if (!previewing) return
    figure?.setTool('select')
    figure?.clearSelection()
  }, [figure, previewing])
}
