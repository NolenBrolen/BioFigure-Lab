import type { ExportSettings } from '@biofigure-lab/export/export-figure'
import { PNG_DPIS } from '@biofigure-lab/export/sizing'
import { useState } from 'react'

export const KEY = 'biofigure-lab:export-settings'
const DEFAULTS: ExportSettings = { format: 'png', dpi: 300, transparent: false }

export function loadExportSettings(): ExportSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<keyof ExportSettings, unknown>> | null
    return {
      format: (['png', 'svg', 'pdf'] as const).find((format) => format === saved?.format) ?? DEFAULTS.format,
      dpi: PNG_DPIS.find((dpi) => dpi === saved?.dpi) ?? DEFAULTS.dpi,
      transparent: typeof saved?.transparent === 'boolean' ? saved.transparent : DEFAULTS.transparent,
    }
  } catch {
    return DEFAULTS
  }
}

export function useExportSettings(): [ExportSettings, (settings: ExportSettings) => void] {
  const [settings, setSettings] = useState(loadExportSettings)
  const change = (next: ExportSettings) => {
    setSettings(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
    }
  }
  return [settings, change]
}
