import { useTranslation } from '@biofigure-lab/i18n/react'
import { TablePanel } from '@biofigure-lab/ui/components/table-panel/TablePanel'
import { useEditorPhoneLayout } from '@biofigure-lab/ui/lib/use-media-query'
import { Table } from 'lucide-react'
import { useState } from 'react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { DEFAULT_TABLE_CHOICE, type TableChoice } from '../editor/table-model'
import { PropertiesHeader } from './properties-pane'
import { TableProperties } from './TableProperties'

type TableViewProps = {
  figure: FigureCanvas | null
  selection?: SelectionInfo
  open: boolean
  onBack: () => void
}

export function TableView({ figure, selection, open, onBack }: TableViewProps) {
  const { t } = useTranslation('canvas')
  const [choice, setChoice] = useState<TableChoice>(DEFAULT_TABLE_CHOICE)
  const phone = useEditorPhoneLayout()
  const change = (patch: Partial<TableChoice>, restyle = false) => {
    setChoice({ ...choice, ...patch })
    figure?.setTableChoice(patch, restyle)
  }
  if (open && selection?.table) {
    return (
      <aside aria-label={t('table.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
        <PropertiesHeader backLabel={t('table.backToTables')} picture={<Table className="size-5" />} name={selection.name} onBack={onBack} />
        <TableProperties
          table={selection.table}
          selection={selection}
          usedColors={() => figure?.usedColors() ?? []}
          onChange={(patch) => figure?.setTableStyle(patch)}
          onCommand={(command) => figure?.tableCommand(command)}
          onPaint={(patch) => figure?.change(patch)}
          onResize={(change, keep) => figure?.resize(change, keep)}
        />
      </aside>
    )
  }
  return (
    <aside aria-label={t('table.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel p-3 [scrollbar-gutter:stable]">
      <TablePanel
        layout={choice.layout}
        look={choice.look}
        onLayoutChange={(layout) => change({ layout }, true)}
        onLookChange={(look) => change({ look }, true)}
        picked={phone ? { rows: choice.rows, cols: choice.cols } : undefined}
        onPickSize={(size) => {
          change(size)
          if (!phone) figure?.addTable()
        }}
      />
    </aside>
  )
}
