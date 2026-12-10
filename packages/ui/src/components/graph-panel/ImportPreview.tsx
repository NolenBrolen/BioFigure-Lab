import { useTranslation } from '@biofigure-lab/i18n/react'
import { FileSpreadsheet } from 'lucide-react'
import { useState } from 'react'

import { cn } from '../../lib/cn'
import type { UiT } from '../../lib/ui-t'
import { Button } from '../button/Button'
import { Dialog, DialogClose } from '../dialog/Dialog'
import { SegmentedToggle } from '../segmented-toggle/SegmentedToggle'
import { Select } from '../select/Select'
import { Toggle } from '../toggle/Toggle'

export type ImportOrientation = 'columns' | 'rows'

export type ImportSheet = { name: string; rows: string[][] }

export type ImportChoice = { sheet: string; header: boolean; orientation: ImportOrientation; leftOut: number[] }

export type ImportTools = {
  /** The table with groups running down its columns. */
  orient: (rows: string[][], orientation: ImportOrientation) => string[][]
  looksLikeHeader: (rows: string[][], orientation: ImportOrientation) => boolean
  /** Columns without a single number: they start out left out. */
  textColumns: (rows: string[][], orientation: ImportOrientation, header: boolean) => boolean[]
}

export type ImportPreviewProps = {
  open: boolean
  fileName: string
  sheets: ImportSheet[]
  tools: ImportTools
  /** The colors of the groups, in turn. */
  colors?: string[]
  onUse: (choice: ImportChoice) => void
  /** Cancel, Escape or the close button. */
  onCancel: () => void
}

const COLORS = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00', '#F0E442', '#000000']
const SHOWN_ROWS = 8

const dims = (t: UiT, rows: string[][]) => t('importPreview.size', { rows: t('importPreview.rowCount', { count: rows.length }), columns: t('importPreview.columnCount', { count: Math.max(0, ...rows.map((r) => r.length)) }) })

export function ImportPreview({ open, fileName, sheets, tools, colors = COLORS, onUse, onCancel }: ImportPreviewProps) {
  const { t } = useTranslation('ui')
  const [sheetName, setSheetName] = useState(sheets[0]?.name ?? '')
  const sheet = sheets.find((s) => s.name === sheetName) ?? sheets[0]
  const rows = sheet?.rows ?? []
  const [orientation, setOrientation] = useState<ImportOrientation>('columns')
  const [header, setHeader] = useState(() => tools.looksLikeHeader(rows, 'columns'))
  const [picked, setPicked] = useState<number[] | null>(null)

  const table = tools.orient(rows, orientation)
  const defaultLeftOut = tools.textColumns(rows, orientation, header).flatMap((text, i) => (text ? [i] : []))
  const leftOut = picked ?? defaultLeftOut
  const width = table[0]?.length ?? 0
  const names = header ? (table[0] ?? []) : []
  const body = header ? table.slice(1) : table
  const kept = Array.from({ length: width }, (_, c) => c).filter((c) => !leftOut.includes(c))
  const more = body.length - SHOWN_ROWS

  const changeSheet = (name: string) => {
    const next = sheets.find((s) => s.name === name)
    setSheetName(name)
    setPicked(null)
    setOrientation('columns')
    setHeader(tools.looksLikeHeader(next?.rows ?? [], 'columns'))
  }
  const changeOrientation = (next: ImportOrientation) => {
    setOrientation(next)
    setPicked(null)
    setHeader(tools.looksLikeHeader(rows, next))
  }
  const toggle = (c: number) => setPicked(leftOut.includes(c) ? leftOut.filter((i) => i !== c) : [...leftOut, c])

  const use = () => onUse({ sheet: sheet?.name ?? '', header, orientation, leftOut })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onCancel()}
      size="wide"
      title={t('importPreview.title')}
      actions={
        <>
          <DialogClose render={<Button variant="ghost" />}>{t('importPreview.cancel')}</DialogClose>
          <Button variant="primary" disabled={kept.length === 0} onClick={use}>
            {t('importPreview.import')}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[17rem_minmax(0,1fr)] gap-6 max-md:grid-cols-1">
        <div className="flex flex-col gap-4 border-r pr-6 max-md:border-r-0 max-md:pr-0">
          {sheets.length > 1 && (
            <Select
              label={t('importPreview.sheet')}
              labelPosition="above"
              options={sheets.map((s) => ({ value: s.name, label: s.name, detail: dims(t, s.rows) }))}
              value={sheet?.name}
              onValueChange={changeSheet}
            />
          )}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{t('importPreview.groupsAreIn')}</span>
            <SegmentedToggle
              label={t('importPreview.groupsAreIn')}
              showLabels
              value={orientation}
              onValueChange={changeOrientation}
              options={[
                { value: 'columns', label: t('importPreview.columns') },
                { value: 'rows', label: t('importPreview.rows') },
              ]}
            />
          </div>
          <div className="rounded-md border p-3">
            <Toggle label={t('importPreview.firstRowNames')} checked={header} onCheckedChange={setHeader} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
        <div className="text-sm">
          <p className="flex items-center gap-2">
            <FileSpreadsheet className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate font-medium">{fileName}</span>
          </p>
          <p className="pl-[1.375rem] text-xs text-muted-foreground">
            {dims(t, rows)}
          </p>
        </div>
        <div className="min-w-0 overflow-auto rounded-md border [scrollbar-width:thin]">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="bg-muted">
                {table[0]?.map((_, c) => {
                  const out = leftOut.includes(c)
                  const label = names[c]?.trim() || t('importPreview.columnN', { number: c + 1 })
                  return (
                    <th key={c} className={cn('border-b px-3 py-2 text-left font-medium', out && 'text-muted-foreground')}>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={!out} onChange={() => toggle(c)} aria-label={t('importPreview.use', { label })} />
                        <span className="size-2 shrink-0 rounded-full" style={{ background: out ? 'transparent' : colors[kept.indexOf(c) % colors.length] }} aria-hidden="true" />
                        <span className={cn('max-w-40 truncate', out && 'line-through')}>{label}</span>
                      </label>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {body.slice(0, SHOWN_ROWS).map((row, r) => (
                <tr key={r} className="border-b last:border-b-0">
                  {row.map((cell, c) => (
                    <td key={c} className={cn('max-w-40 truncate px-3 py-1.5', leftOut.includes(c) && 'text-muted-foreground/50')}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
              {more > 0 && (
                <tr>
                  <td colSpan={Math.max(width, 1)} className="px-3 py-1.5 text-xs text-muted-foreground">
                    <span className="sticky left-3">{t('importPreview.moreRows', { count: more })}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>
    </Dialog>
  )
}
