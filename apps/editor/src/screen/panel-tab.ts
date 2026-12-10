import { useEffect, useEffectEvent } from 'react'

export type PanelTab = 'icon-frame' | 'shape-style' | 'chart-colors' | 'chart-data'

const listeners = new Set<(tab: PanelTab) => void>()

let recent: { tab: PanelTab; at: number } | undefined
const RECENT_MS = 600

export function openPanelTab(tab: PanelTab): void {
  recent = { tab, at: Date.now() }
  for (const listener of listeners) listener(tab)
}

export function usePanelTab(onOpen: (tab: PanelTab) => void): void {
  const listener = useEffectEvent(onOpen)
  useEffect(() => {
    const each = (tab: PanelTab) => listener(tab)
    if (recent && Date.now() - recent.at < RECENT_MS) listener(recent.tab)
    listeners.add(each)
    return () => {
      listeners.delete(each)
    }
  }, [])
}
