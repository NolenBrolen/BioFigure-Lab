import type { FigureCanvas } from '../editor/FigureCanvas'
import type { FigureStore } from '../editor/storage'

export const debugTargets: {
  figure: FigureCanvas | null
  store: FigureStore | null
  exportDelayMs: number
} = { figure: null, store: null, exportDelayMs: 0 }

export async function fakeProgress(ms: number, share: number, signal: AbortSignal, onProgress: (progress: number) => void): Promise<void> {
  const steps = 20
  for (let step = 1; step <= steps; step++) {
    if (signal.aborted) throw new DOMException('Canceled', 'AbortError')
    await new Promise((resolve) => setTimeout(resolve, ms / steps))
    onProgress((step / steps) * share)
  }
}
