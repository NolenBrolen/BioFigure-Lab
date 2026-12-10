import { t } from '@biofigure-lab/i18n'
import type { Tool } from '@biofigure-lab/ui/components/tool-rail/ToolRail'
import { ShapesToolIcon } from '@biofigure-lab/ui/components/tool-rail/ShapesToolIcon'
import { ChartColumn, ImageUp, Puzzle, Shell, Table, Type } from 'lucide-react'
import type { ReactNode } from 'react'

import type { SelectionInfo } from '../editor/FigureCanvas'
import type { Tool as DrawTool } from '../editor/shapes'

export const panelForTool: Partial<Record<DrawTool, string>> = { rectangle: 'shapes', ellipse: 'shapes', shape: 'shapes', line: 'arrows', arrow: 'arrows', text: 'text', chart: 'graph', table: 'table' }

export function toolForPanel(tool: DrawTool, panel: string): DrawTool {
  const home = panelForTool[tool]
  return home === undefined || home === panel ? tool : 'select'
}

export const panelForSelection: Partial<Record<SelectionInfo['kind'], string>> = { shape: 'shapes', line: 'arrows', text: 'text', icon: 'icons', chart: 'graph', table: 'table', panel: 'blocks', space: 'icons', sequence: 'blocks', timeline: 'blocks', callout: 'blocks', 'chart-space': 'graph', plate: 'blocks', legend: 'blocks', scalebar: 'blocks', picture: 'uploads' }

const PANEL_IDS = ['icons', 'arrows', 'shapes', 'blocks', 'text', 'graph', 'table', 'uploads'] as const

export const panelName = (id: string): string | undefined => (PANEL_IDS.some((panel) => panel === id) ? t(`tools.name.${id as (typeof PANEL_IDS)[number]}`) : undefined)

export function editorTools({ iconsPanel, arrowsPanel, shapesPanel, blocksPanel, textPanel, graphPanel, tablePanel, uploadsPanel }: { iconsPanel: ReactNode; arrowsPanel: ReactNode; shapesPanel: ReactNode; blocksPanel: ReactNode; textPanel: ReactNode; graphPanel: ReactNode; tablePanel: ReactNode; uploadsPanel: ReactNode }): Tool[] {
  return [
    { id: 'icons', label: t('tools.label.icons'), icon: Shell, panel: iconsPanel, keepMounted: true },
    { id: 'blocks', label: t('tools.label.blocks'), icon: Puzzle, panel: blocksPanel, tip: 'blocks' },
    { id: 'arrows', label: t('tools.label.arrows'), icon: ArrowsAndLinesIcon, panel: arrowsPanel, shortcut: 'A, L' },
    { id: 'shapes', label: t('tools.label.shapes'), icon: ShapesToolIcon, panel: shapesPanel, shortcut: 'R, O' },
    { id: 'text', label: t('tools.label.text'), icon: Type, panel: textPanel, shortcut: 'T' },
    { id: 'graph', label: t('tools.label.graph'), icon: ChartColumn, panel: graphPanel },
    { id: 'table', label: t('tools.label.table'), icon: Table, panel: tablePanel },
    { id: 'uploads', label: t('tools.label.uploads'), icon: ImageUp, panel: uploadsPanel },
  ]
}

function ArrowsAndLinesIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 14 14 4M8 4h6v6" />
      <path d="M10 20 20 10" />
    </svg>
  )
}
