import { useTranslation } from '@biofigure-lab/i18n/react'
import { ChartColumn, ChartLine, ChevronUp, GripVertical, Maximize2, Minimize2, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type DragEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'

import { cn } from '../../lib/cn'
import { useExpandedControls } from '../../lib/expanded-controls'
import { IconButton } from '../icon-button/IconButton'
import { Tabs } from '../tabs/Tabs'

export type DataView = 'table' | 'groups'
export type DataGroup = { name: string; values: (number | null)[] }
export type DataLine = {
  /** The bars' and the line's measures, as headings over their tables. */
  barsTitle: string
  title: string
  /** One list per group, in the groups' order. */
  values: (number | null)[][]
  onValue: (group: number, row: number, text: string) => void
  /** A block pasted into a cell of the line's table. */
  onPaste: (text: string, at: { group: number; row: number }) => void
  onAddRow: () => void
}

export type DataSets = {
  /** Every sub-group's name, the first included. */
  names: string[]
  /** One color per sub-group. */
  colors: string[]
  /** Sub-groups 2 onwards: [sub-group - 1][group] replicates. The first sub-group's are the groups' own values. */
  values: (number | null)[][][]
  onRename: (set: number, name: string) => void
  /** A value typed into sub-group `set` (1 onwards; the first sub-group's go to `onValue`). */
  onValue: (set: number, group: number, row: number, text: string) => void
  onPaste: (set: number, text: string, at: { group: number; row: number }) => void
  onAdd: () => void
  onRemove: (set: number) => void
}

export type ChartDataEditorProps = {
  groups: DataGroup[]
  colors: string[]
  view: DataView
  onViewChange: (view: DataView) => void
  /** A value typed into a cell (the text as typed; empty clears it). */
  onValue: (group: number, row: number, text: string) => void
  onRename: (group: number, name: string) => void
  /** A block pasted into a cell; `row` -1 is the names row. */
  onPaste: (text: string, at: { group: number; row: number }) => void
  onAddGroup: () => void
  onRemoveGroup: (group: number) => void
  /** A group dragged to another place: it lands before the group now at `to`. */
  onMoveGroup: (from: number, to: number) => void
  onAddRow: () => void
  /**
   * Heatmaps: each row's name, typed in the table's first column instead of its number (a missing name is empty).
   * A block pasted into that column has its names in its first column (`group` -1).
   */
  rowNames?: string[]
  onRenameRow?: (row: number, name: string) => void
  /** The row names' column heading in place of "Row name" (a Sankey diagram's "From"). */
  rowNamesTitle?: string
  /**
   * A second column of names after the row names (a Sankey diagram's "To"), only with `rowNames`. A block pasted
   * into it is told by `group` -2.
   */
  secondNames?: { title: string; names: string[]; onRename: (row: number, name: string) => void }
  /**
   * Bar + line charts: the line's values for each group (its second measure), shown as a second table, "Line", under
   * the bars' one, and under each group's values in the Groups view. `title` names the two parts' headings.
   */
  line?: DataLine
  /** Grouped bars: a table per sub-group (see DataSets). */
  sets?: DataSets
  /** Only the table view: no Table / Groups switch and no + Group button (a Sankey diagram's data is always a table of flows). */
  tableOnly?: boolean
  /** A cell that was typed in is done: left, or Enter pressed. */
  onEditEnd?: () => void
  /** Takes a row out of every group (the bin on a row's number; on phones the × in the Groups view). */
  onRemoveRow?: (row: number) => void
  /** Minimized: only the header bar shows. One button minimizes (×) and opens it again (↑). Without `onCollapsedChange` there is no such button. */
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  /** Closes the card (×). Takes the place of the minimize button when given. */
  onClose?: () => void
  /** Full screen: the card is shown over the whole canvas area (the app lays it out). Without `onFullScreenChange` there is no button, as on a phone. Escape inside the card leaves it. */
  fullScreen?: boolean
  onFullScreenChange?: (on: boolean) => void
  /** Shown in a card in the bottom-right corner while in full screen (the app passes a live picture of the chart). */
  preview?: ReactNode
  className?: string
  style?: CSSProperties
}

const show = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))

const EditEnd = createContext<(() => void) | undefined>(undefined)

const NUMBER_TYPING = /^["']?[+\-−]?(?:[\d.,\s]*\d[eE][+\-−]?\d*|[\d.,\s]*)%?["']?$/

function Cell({ value, label, onCommit, onPaste, onMove, numeric = false, className }: { value: string; label: string; onCommit: (text: string) => void; onPaste?: (text: string) => void; onMove?: (step: number) => void; numeric?: boolean; className?: string }) {
  const { t } = useTranslation('ui')
  const [text, setText] = useState(value)
  const [focused, setFocused] = useState(false)
  const [refusedAt, setRefusedAt] = useState<{ left: number; top: number } | null>(null)
  const refusedTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(refusedTimer.current), [])
  const refuse = (input: HTMLInputElement) => {
    const box = input.getBoundingClientRect()
    setRefusedAt({ left: box.left, top: box.bottom + 4 })
    clearTimeout(refusedTimer.current)
    refusedTimer.current = setTimeout(() => setRefusedAt(null), 2500)
  }
  const pasted = useRef(false)
  useEffect(() => {
    if (!focused || pasted.current) setText(value)
  }, [value, focused])
  const typed = useRef(false)
  const onEditEnd = useContext(EditEnd)
  const finish = () => {
    if (!typed.current) return
    typed.current = false
    onEditEnd?.()
  }
  const latestFinish = useRef(finish)
  latestFinish.current = finish
  useEffect(() => () => latestFinish.current(), [])
  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    const block = event.clipboardData.getData('text/plain')
    if (!onPaste || !/[\t\n]/.test(block.trim())) return
    event.preventDefault()
    pasted.current = true
    typed.current = false
    onPaste(block)
  }
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (onMove && event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault()
      onMove(event.key === 'ArrowLeft' ? -1 : 1)
      return
    }
    if (event.key === 'Enter') finish()
    const moves: Record<string, [number, number]> = { Enter: [1, 0], ArrowDown: [1, 0], ArrowUp: [-1, 0] }
    const move = moves[event.key]
    if (!move) return
    const cell = event.currentTarget.closest<HTMLElement>('[data-cell]')
    const [r = 0, c = 0] = (cell?.dataset.cell ?? '').split(',').map(Number)
    const next = cell?.closest('[data-grid]')?.querySelector<HTMLInputElement>(`[data-cell="${r + move[0]},${c}"] input`)
    if (!next) return
    event.preventDefault()
    next.focus()
    next.select()
  }
  return (
    <>
    <input
      aria-label={label}
      value={text}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false)
        setRefusedAt(null)
        finish()
      }}
      onChange={(event) => {
        if (numeric && !NUMBER_TYPING.test(event.target.value)) return refuse(event.target)
        setRefusedAt(null)
        pasted.current = false
        typed.current = true
        setText(event.target.value)
        onCommit(event.target.value)
      }}
      onPaste={paste}
      onKeyDown={keys}
      className={cn('w-full min-w-0 bg-transparent px-1.5 py-1 outline-none focus:bg-primary-subtle', className)}
    />
    {refusedAt && (
      <span role="status" style={{ left: refusedAt.left, top: refusedAt.top }} className="pointer-events-none fixed z-50 rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md">
        {t('chartDataEditor.numbersOnly')}
      </span>
    )}
    </>
  )
}

export function ChartDataEditor(props: ChartDataEditorProps) {
  const { t } = useTranslation('ui')
  const { view, onViewChange, onAddGroup, tableOnly = false, collapsed = false, onCollapsedChange, onClose, fullScreen = false, onFullScreenChange, preview, className, style } = props
  const expanded = useExpandedControls()
  return (
    <section aria-label={t('chartDataEditor.chartData')} className={cn('flex min-h-0 flex-col bg-panel text-sm text-foreground', className)} style={style}
      onKeyDown={(event) => {
        if (fullScreen && event.key === 'Escape' && onFullScreenChange) {
          event.stopPropagation()
          onFullScreenChange(false)
        }
      }}
    >
      {!(tableOnly && expanded) && (
      <div className={cn('flex h-10 shrink-0 items-center gap-3', expanded ? (view === 'groups' ? 'h-11 pl-[3.25rem]' : 'h-11 pl-8') : 'px-3', !collapsed && !expanded && 'border-b')}>
        {!expanded && <h2 className="font-medium">{t('chartDataEditor.data')}</h2>}
        {!tableOnly && (
          <Tabs
            variant="segmented"
            label={t('chartDataEditor.dataView')}
            value={view}
            onValueChange={(value) => onViewChange(value as DataView)}
            tabs={[
              { value: 'table', label: t('chartDataEditor.table') },
              { value: 'groups', label: t('chartDataEditor.groups') },
            ]}
          />
        )}
        <div className="ml-auto flex items-center gap-1">
          {tableOnly ? null : expanded ? (
            <button type="button" onClick={onAddGroup} className="flex h-11 items-center gap-1.5 rounded-md px-3 text-sm ring-1 ring-border ring-inset hover:bg-accent">
              <Plus className="size-4" aria-hidden="true" /> {t('chartDataEditor.groupButton')}
            </button>
          ) : (
            <IconButton icon={Plus} label={t('chartDataEditor.addGroup')} size="sm" onClick={onAddGroup} />
          )}
          {onFullScreenChange && <IconButton icon={fullScreen ? Minimize2 : Maximize2} label={fullScreen ? t('chartDataEditor.exitFullScreen') : t('chartDataEditor.fullScreen')} size="sm" onClick={() => onFullScreenChange(!fullScreen)} />}
          {onClose ? (
            <IconButton icon={X} label={t('chartDataEditor.closeData')} size="sm" onClick={onClose} />
          ) : onCollapsedChange && <IconButton icon={collapsed ? ChevronUp : X} label={collapsed ? t('chartDataEditor.showData') : t('chartDataEditor.minimizeData')} size="sm" aria-expanded={!collapsed} onClick={() => onCollapsedChange(!collapsed)} />}
        </div>
      </div>
      )}
      {!collapsed && (
        <EditEnd.Provider value={props.onEditEnd}>
          <Body {...props} expanded={expanded} showPreview={fullScreen && !!preview && !expanded} />
        </EditEnd.Provider>
      )}
    </section>
  )
}

const WINDOW_MIN = 30
const WINDOW_EXTRA = 10
const TABLE_ROW = 28
const CARD_ROW = 32

function useRowWindow(rows: number, rowHeight: number, grid: RefObject<HTMLElement | null>, least = WINDOW_MIN) {
  const [range, setRange] = useState({ start: 0, end: least })
  useEffect(() => {
    const element = grid.current
    const box = element?.closest<HTMLElement>('[data-scroll]')
    if (!element || !box) return
    let frame = 0
    const measure = () => {
      frame = 0
      const top = element.getBoundingClientRect().top - box.getBoundingClientRect().top
      const height = box.clientHeight || least * rowHeight
      const first = Math.floor(-top / rowHeight)
      const last = Math.ceil((height - top) / rowHeight)
      const start = Math.max(0, first - WINDOW_EXTRA)
      const end = Math.min(rows, Math.max(last + WINDOW_EXTRA, start + least))
      setRange((now) => (now.start === start && now.end === end ? now : { start, end }))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    box.addEventListener('scroll', schedule, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule)
    observer?.observe(box)
    return () => {
      box.removeEventListener('scroll', schedule)
      observer?.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [grid, rows, rowHeight, least])
  const end = Math.min(range.end, rows)
  return { start: Math.min(range.start, end), end }
}

const PREVIEW_MIN = 240
const PREVIEW_MAX_SHARE = 0.8

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

const CORNER_CLASS: Record<Corner, string> = {
  'top-left': 'top-3 left-3',
  'top-right': 'top-3 right-3',
  'bottom-left': 'bottom-3 left-3',
  'bottom-right': 'bottom-3 right-3',
}

const GRIP_FLIP: Record<Corner, string> = {
  'bottom-right': '',
  'bottom-left': 'scaleX(-1)',
  'top-right': 'scaleY(-1)',
  'top-left': 'scale(-1, -1)',
}

const opposite = (corner: Corner): Corner => `${corner.startsWith('top') ? 'bottom' : 'top'}-${corner.endsWith('left') ? 'right' : 'left'}` as Corner

function Body(props: ChartDataEditorProps & { expanded: boolean; showPreview: boolean }) {
  const { t } = useTranslation('ui')
  const { view, expanded, showPreview, preview } = props
  const [open, setOpen] = useState(true)
  const [corner, setCorner] = useState<Corner>('bottom-right')
  const [width, setWidth] = useState<number | null>(null)
  const [cardHeight, setCardHeight] = useState(0)
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const resize = useRef<{ x: number; width: number; max: number } | null>(null)
  const move = useRef<{ x: number; y: number; center: { x: number; y: number } } | null>(null)
  const settleFrom = useRef<DOMRect | null>(null)
  const top = corner.startsWith('top')
  const left = corner.endsWith('left')
  const gripAt = opposite(corner)

  useEffect(() => {
    const element = card.current
    if (!showPreview || !element) return
    const measure = () => setCardHeight(element.getBoundingClientRect().height)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [showPreview, open])

  useLayoutEffect(() => {
    const element = card.current
    const from = settleFrom.current
    settleFrom.current = null
    if (!element || !from) return
    const to = element.getBoundingClientRect()
    const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
    element.style.transition = 'none'
    element.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px)`
    void element.offsetWidth
    element.style.transition = calm ? 'transform 120ms ease-out' : 'transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1)'
    element.style.transform = ''
  }, [corner])

  const roomStyle = showPreview && !top ? { paddingBottom: `calc(0.75rem + 0.75rem + ${cardHeight}px)` } : undefined
  const data = (
    <div data-scroll className={cn('min-h-0 min-w-0', expanded ? 'pt-3' : 'h-full overflow-auto p-3', expanded && view === 'table' && 'overflow-auto')} style={roomStyle}>
      {view === 'table' ? <TableView {...props} /> : <GroupsView {...props} />}
    </div>
  )
  if (!showPreview) return <div className="min-h-0 flex-1">{data}</div>

  const capture = (event: ReactPointerEvent<HTMLElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // No pointer to capture (it is already gone); the move and up events still arrive where they can.
    }
  }

  const startResize = (event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const now = card.current?.getBoundingClientRect().width ?? 0
    const room = body.current?.getBoundingClientRect().width ?? 0
    resize.current = { x: event.clientX, width: now, max: Math.max(PREVIEW_MIN, room * PREVIEW_MAX_SHARE) }
    capture(event)
  }
  const moveResize = (event: ReactPointerEvent<HTMLElement>) => {
    const start = resize.current
    if (!start) return
    const grow = left ? event.clientX - start.x : start.x - event.clientX
    setWidth(Math.round(Math.min(start.max, Math.max(PREVIEW_MIN, start.width + grow))))
  }

  const startMove = (event: ReactPointerEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    event.preventDefault()
    const rect = card.current?.getBoundingClientRect()
    move.current = { x: event.clientX, y: event.clientY, center: { x: (rect?.left ?? 0) + (rect?.width ?? 0) / 2, y: (rect?.top ?? 0) + (rect?.height ?? 0) / 2 } }
    capture(event)
  }
  const doMove = (event: ReactPointerEvent<HTMLElement>) => {
    const start = move.current
    if (start) setOffset({ x: event.clientX - start.x, y: event.clientY - start.y })
  }
  const endMove = () => {
    const start = move.current
    move.current = null
    if (!start) return
    const dropped = card.current?.getBoundingClientRect()
    const room = body.current?.getBoundingClientRect()
    const dx = offset?.x ?? 0
    const dy = offset?.y ?? 0
    setOffset(null)
    if (!dropped || !room) return
    const x = start.center.x + dx
    const y = start.center.y + dy
    const next = `${y < room.top + room.height / 2 ? 'top' : 'bottom'}-${x < room.left + room.width / 2 ? 'left' : 'right'}` as Corner
    settleFrom.current = dropped
    setCorner(next)
  }

  const gripTop = gripAt.startsWith('top')
  const gripLeft = gripAt.endsWith('left')
  return (
    <div ref={body} className="relative min-h-0 flex-1">
      {data}
      {open ? (
        <div
          ref={card}
          role="group"
          aria-label={t('chartDataEditor.previewCard')}
          data-corner={corner}
          className={cn('absolute z-20 flex max-h-[70%] max-w-[80%] touch-none flex-col overflow-hidden rounded-lg border bg-panel shadow-(--elevation-lg) select-none', CORNER_CLASS[corner], offset ? 'cursor-grabbing' : 'cursor-grab')}
          style={{ width: width === null ? 'var(--data-preview-width, 360px)' : `${width}px`, ...(offset ? { transform: `translate(${offset.x}px, ${offset.y}px)`, transition: 'none' } : undefined) }}
          onPointerDown={startMove}
          onPointerMove={doMove}
          onPointerUp={endMove}
          onPointerCancel={endMove}
        >
          <div
            data-resize-grip
            data-grip={gripAt}
            aria-hidden="true"
            title={t('chartDataEditor.resizeHint')}
            className={cn('absolute z-10 grid size-4 place-items-center text-muted-foreground', gripTop ? 'top-0' : 'bottom-0', gripLeft ? 'left-0' : 'right-0', gripAt === 'top-left' || gripAt === 'bottom-right' ? 'cursor-nwse-resize' : 'cursor-nesw-resize')}
            onPointerDown={startResize}
            onPointerMove={moveResize}
            onPointerUp={() => (resize.current = null)}
            onPointerCancel={() => (resize.current = null)}
            onDoubleClick={() => setWidth(null)}
          >
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ transform: GRIP_FLIP[gripAt] }}>
              <path d="M11 4 4 11M11 8 8 11" />
            </svg>
          </div>
          <div className={cn('flex h-8 shrink-0 items-center justify-between text-xs font-medium text-muted-foreground', gripTop && gripLeft ? 'pr-1 pl-6' : gripTop ? 'pr-6 pl-3' : 'pr-1 pl-3')}>
            {t('chartDataEditor.chartPreview')}
            <IconButton icon={Minimize2} label={t('chartDataEditor.hidePreview')} size="sm" onClick={() => setOpen(false)} />
          </div>
          <div className="min-h-0 flex-1">{preview}</div>
        </div>
      ) : (
        <div ref={card} className={cn('absolute z-20 rounded-lg border bg-panel shadow-(--elevation-lg)', CORNER_CLASS[corner])}>
          <IconButton icon={ChartColumn} label={t('chartDataEditor.showPreview')} size="sm" onClick={() => setOpen(true)} />
        </div>
      )}
    </div>
  )
}

const STICKY_HEAD = 'sticky -top-3 z-10'
const HEAD_LINE = '0 1px 0 var(--border)'

function PartHeading({ part, title }: { part: string; title: string }) {
  return (
    <h3 className="text-xs font-medium">
      {part}
      {title.trim() && title.trim() !== part && <span className="font-normal text-muted-foreground"> · {title}</span>}
    </h3>
  )
}

function ValuesTable({ heading, label, cellLabel, groups, colors, values, rows: least = 1, onValue, onPaste, onAddRow }: {
  heading: ReactNode
  label: string
  cellLabel: (group: string, row: number) => string
  groups: DataGroup[]
  colors: string[]
  values: (number | null)[][]
  rows?: number
  onValue: (group: number, row: number, text: string) => void
  onPaste: (text: string, at: { group: number; row: number }) => void
  onAddRow?: () => void
}) {
  const { t } = useTranslation('ui')
  const rows = Math.max(least, ...values.map((list) => list.length))
  return (
    <div className="flex flex-col items-start gap-2">
      {heading}
      <table data-grid aria-label={label} className="border-collapse text-xs tabular-nums">
        <thead>
          <tr>
            <th scope="col" className={cn(STICKY_HEAD, 'w-8 border border-border bg-muted px-1.5 text-right font-normal text-muted-foreground')} style={{ boxShadow: HEAD_LINE }}>
              <span className="sr-only">{t('chartDataEditor.row')}</span>
            </th>
            {groups.map((g, c) => (
              <th key={c} scope="col" className={cn(STICKY_HEAD, 'w-32 border border-border bg-muted px-1.5 py-1 text-left font-medium')} style={{ boxShadow: `inset 0 3px ${colors[c % colors.length]}, ${HEAD_LINE}` }}>
                <div className="w-32 truncate pl-5">{g.name || t('chartDataEditor.group', { number: c + 1 })}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r} style={{ height: TABLE_ROW }}>
              <th scope="row" className="border border-border bg-muted px-1.5 text-right font-normal text-muted-foreground">{r + 1}</th>
              {groups.map((g, c) => (
                <td key={c} className="border border-border p-0" data-cell={`${r},${c}`}>
                  <Cell value={show(values[c]?.[r])} label={cellLabel(g.name || t('chartDataEditor.groupLower', { number: c + 1 }), r + 1)} onCommit={(text) => onValue(c, r, text)} numeric onPaste={(text) => onPaste(text, { group: c, row: r })} className="h-7 scroll-mt-8 text-right" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {onAddRow && (
        <button type="button" onClick={onAddRow} className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
          <Plus className="size-3.5" /> {t('chartDataEditor.row')}
        </button>
      )}
    </div>
  )
}

function LineTable({ groups, colors, line }: { groups: DataGroup[]; colors: string[]; line: DataLine }) {
  const { t } = useTranslation('ui')
  return (
    <ValuesTable
      heading={<PartHeading part={t('chartDataEditor.line')} title={line.title} />}
      label={t('chartDataEditor.lineValues')}
      cellLabel={(group, row) => t('chartDataEditor.lineRow', { group, row })}
      groups={groups}
      colors={colors}
      values={line.values}
      onValue={line.onValue}
      onPaste={line.onPaste}
      onAddRow={line.onAddRow}
    />
  )
}

function SetHeading({ sets, set }: { sets: DataSets; set: number }) {
  const { t } = useTranslation('ui')
  const name = sets.names[set] ?? ''
  const shown = name || t('chartDataEditor.subgroupN', { number: set + 1 })
  return (
    <div className="group flex h-7 w-48 items-center gap-1.5">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-border-strong" style={{ background: sets.colors[set % sets.colors.length] }} />
      <Cell value={name} label={t('chartDataEditor.subgroupName', { number: set + 1 })} onCommit={(text) => sets.onRename(set, text)} className="rounded text-xs font-medium" />
      {sets.names.length > 1 && <IconButton icon={Trash2} label={t('chartDataEditor.removeGroup', { name: shown })} size="sm" className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" onClick={() => sets.onRemove(set)} />}
    </div>
  )
}

function AddSetButton({ onAdd, className }: { onAdd: () => void; className?: string }) {
  const { t } = useTranslation('ui')
  return (
    <button type="button" onClick={onAdd} className={cn('flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground', className)}>
      <Plus aria-hidden="true" className="size-4" /> {t('chartDataEditor.addSubgroup')}
    </button>
  )
}

function SetTables(props: ChartDataEditorProps & { sets: DataSets }) {
  const { t } = useTranslation('ui')
  const { sets, groups } = props
  const rows = Math.max(1, ...groups.map((g) => g.values.length), ...sets.values.flatMap((set) => set.map((list) => list.length)))
  const color = (set: number) => [sets.colors[set % sets.colors.length] ?? '#000000']
  return (
    <div className="flex items-start gap-6">
      <div className="mr-[8.5rem] flex shrink-0 flex-col items-start gap-2">
        <SetHeading sets={sets} set={0} />
        <BarTable {...props} colors={color(0)} />
      </div>
      {sets.values.map((values, i) => (
        <ValuesTable
          key={i + 1}
          heading={<SetHeading sets={sets} set={i + 1} />}
          label={t('chartDataEditor.subgroupValues', { name: sets.names[i + 1] || t('chartDataEditor.subgroupN', { number: i + 2 }) })}
          cellLabel={(group, row) => t('chartDataEditor.subgroupRow', { name: sets.names[i + 1] || t('chartDataEditor.subgroupN', { number: i + 2 }), group, row })}
          groups={groups}
          colors={color(i + 1)}
          values={values}
          rows={rows}
          onValue={(c, r, text) => sets.onValue(i + 1, c, r, text)}
          onPaste={(text, at) => sets.onPaste(i + 1, text, at)}
        />
      ))}
      <AddSetButton onAdd={sets.onAdd} className="mt-9 h-24 w-32 shrink-0" />
    </div>
  )
}

function TableView(props: ChartDataEditorProps) {
  const { t } = useTranslation('ui')
  const { line, sets } = props
  if (sets) return <SetTables {...props} sets={sets} />
  if (!line) return <BarTable {...props} />
  return (
    <div className="flex items-start gap-6">
      <div className="mr-[8.5rem] flex shrink-0 flex-col items-start gap-2">
        <PartHeading part={t('chartDataEditor.bars')} title={line.barsTitle} />
        <BarTable {...props} />
      </div>
      <LineTable groups={props.groups} colors={props.colors} line={line} />
    </div>
  )
}

function BarTable({ groups, colors, onValue, onRename, onPaste, onAddGroup, onRemoveGroup, onMoveGroup, onAddRow, onRemoveRow, rowNames, onRenameRow, rowNamesTitle, secondNames }: ChartDataEditorProps) {
  const { t } = useTranslation('ui')
  const expanded = useExpandedControls()
  const removeRow = expanded ? undefined : onRemoveRow
  const named = rowNames !== undefined && onRenameRow !== undefined
  const second = named ? secondNames : undefined
  const nameColumns = second ? 2 : 1
  const drag = useGroupDrag(groups.length, onMoveGroup)
  const rows = Math.max(1, ...groups.map((g) => g.values.length))
  const body = useRef<HTMLTableSectionElement>(null)
  const { start, end } = useRowWindow(rows, TABLE_ROW, body)
  const headCell = 'border border-border bg-muted p-0 text-left font-medium'
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="relative mr-[calc(8rem+1.5rem)] w-max">
      <table data-grid className="border-collapse text-xs tabular-nums">
        <thead>
          <tr>
            <th scope="col" className={cn(STICKY_HEAD, 'border border-border bg-muted px-1.5 font-normal text-muted-foreground', named ? 'w-32 text-left' : 'w-8 text-right')} style={{ boxShadow: HEAD_LINE }}>
              {named ? (rowNamesTitle ?? t('chartDataEditor.rowName')) : <span className="sr-only">{t('chartDataEditor.row')}</span>}
            </th>
            {second && (
              <th scope="col" className={cn(STICKY_HEAD, 'w-32 border border-border bg-muted px-1.5 text-left font-normal text-muted-foreground')} style={{ boxShadow: HEAD_LINE }}>
                {second.title}
              </th>
            )}
            {groups.map((g, c) => (
              <th key={c} scope="col" className={cn(STICKY_HEAD, headCell, drag.over === c && 'shadow-[inset_2px_0_0_var(--primary)]')} style={{ boxShadow: drag.over === c ? undefined : `inset 0 3px ${colors[c % colors.length]}, ${HEAD_LINE}` }} {...drag.target(c)}>
                <div className={cn('group flex w-32 items-center', drag.from === c && 'opacity-40')} data-cell={`-1,${c}`}>
                  <Grip {...drag.grip(c)} />
                  <Cell value={g.name} label={t('chartDataEditor.groupName', { number: c + 1 })} onCommit={(text) => onRename(c, text)} onPaste={(text) => onPaste(text, { group: c, row: -1 })} onMove={(step) => onMoveGroup(c, c + step + (step > 0 ? 1 : 0))} className="font-medium" />
                  <IconButton icon={Trash2} label={t('chartDataEditor.removeGroup', { name: g.name || t('chartDataEditor.groupLower', { number: c + 1 }) })} size="sm" className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" onClick={() => onRemoveGroup(c)} />
                </div>
              </th>
            ))}
            <th aria-hidden="true" className={cn(STICKY_HEAD, 'w-2 p-0', drag.over === groups.length && 'shadow-[inset_2px_0_0_var(--primary)]')} {...drag.target(groups.length)} />
          </tr>
        </thead>
        <tbody ref={body}>
          {start > 0 && (
            <tr aria-hidden="true" style={{ height: start * TABLE_ROW }}>
              <td colSpan={groups.length + nameColumns} />
            </tr>
          )}
          {Array.from({ length: end - start }, (_, i) => {
            const r = start + i
            return (
              <tr key={r} style={{ height: TABLE_ROW }}>
                {named ? (
                  <th scope="row" className="w-32 border border-border bg-muted p-0 text-left font-medium" data-cell={`${r},-1`}>
                    <div className="group/row flex items-center">
                      <Cell value={rowNames[r] ?? ''} label={t('chartDataEditor.rowNameN', { number: r + 1 })} onCommit={(text) => onRenameRow(r, text)} onPaste={(text) => onPaste(text, { group: -1, row: r })} className="h-7 scroll-mt-8" />
                      {removeRow && <IconButton icon={Trash2} label={t('chartDataEditor.removeRow', { number: r + 1 })} size="sm" className="mr-0.5 opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100" onClick={() => removeRow(r)} />}
                    </div>
                  </th>
                ) : (
                  <th scope="row" className="group/row relative border border-border bg-muted px-1.5 text-right font-normal text-muted-foreground">
                    <span className={cn(removeRow && 'group-focus-within/row:invisible group-hover/row:invisible')}>{r + 1}</span>
                    {removeRow && (
                      <span className="absolute inset-0 flex items-center justify-center opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100">
                        <IconButton icon={Trash2} label={t('chartDataEditor.removeRow', { number: r + 1 })} size="sm" onClick={() => removeRow(r)} />
                      </span>
                    )}
                  </th>
                )}
                {second && (
                  <td className="w-32 border border-border bg-muted p-0 font-medium" data-cell={`${r},-2`}>
                    <Cell value={second.names[r] ?? ''} label={`${second.title} ${r + 1}`} onCommit={(text) => second.onRename(r, text)} onPaste={(text) => onPaste(text, { group: -2, row: r })} className="h-7 scroll-mt-8" />
                  </td>
                )}
                {groups.map((g, c) => (
                  <td key={c} className="border border-border p-0" data-cell={`${r},${c}`}>
                    <Cell value={show(g.values[r])} label={t('chartDataEditor.groupRow', { group: g.name || t('chartDataEditor.group', { number: c + 1 }), row: r + 1 })} onCommit={(text) => onValue(c, r, text)} numeric onPaste={(text) => onPaste(text, { group: c, row: r })} className="h-7 scroll-mt-8 text-right" />
                  </td>
                ))}
              </tr>
            )
          })}
          {end < rows && (
            <tr aria-hidden="true" style={{ height: (rows - end) * TABLE_ROW }}>
              <td colSpan={groups.length + nameColumns} />
            </tr>
          )}
        </tbody>
      </table>
      <button
        type="button"
        aria-label={t('chartDataEditor.addColumn')}
        onClick={onAddGroup}
        className="absolute top-0 bottom-0 left-full ml-2 flex w-32 flex-col items-stretch justify-center rounded-lg border border-dashed border-border-strong text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <span className="sticky top-[calc(50%-1.5rem)] bottom-[calc(50%-1.5rem)] flex h-12 flex-col items-center justify-center gap-1 text-sm">
          <Plus aria-hidden="true" className="size-6" />
          {t('chartDataEditor.newColumn')}
        </span>
      </button>
      </div>
      <button type="button" onClick={onAddRow} className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
        <Plus className="size-3.5" /> {t('chartDataEditor.row')}
      </button>
    </div>
  )
}

function GroupsView(props: ChartDataEditorProps) {
  const { t } = useTranslation('ui')
  const { groups, colors, onMoveGroup } = props
  const drag = useGroupDrag(groups.length, onMoveGroup)
  const expanded = useExpandedControls()
  const [part, setPart] = useState<'bars' | 'line'>('bars')
  if (expanded) {
    const { line, sets } = props
    if (sets) return <SetColumns {...props} sets={sets} />
    if (!line) return <GroupColumns {...props} />
    const shown: ChartDataEditorProps =
      part === 'line'
        ? { ...props, groups: groups.map((g, c) => ({ name: g.name, values: line.values[c] ?? [] })), onValue: line.onValue, onPaste: line.onPaste, onAddRow: line.onAddRow, onRemoveRow: undefined }
        : props
    return (
      <div className="flex flex-col gap-2">
        <Tabs
          variant="segmented"
          label={t('chartDataEditor.valuesShown')}
          value={part}
          onValueChange={(value) => setPart(value === 'line' ? 'line' : 'bars')}
          tabs={[
            {
              value: 'bars',
              label: (
                <span className="flex items-center gap-1.5">
                  <ChartColumn aria-hidden="true" className="size-4" /> {t('chartDataEditor.bars')}
                </span>
              ),
            },
            {
              value: 'line',
              label: (
                <span className="flex items-center gap-1.5">
                  <ChartLine aria-hidden="true" className="size-4" /> {t('chartDataEditor.line')}
                </span>
              ),
            },
          ]}
          className="[&_[role=tablist]]:h-11 [&_[role=tablist]]:w-full"
        />
        <GroupColumns key={part} {...shown} />
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-start gap-3">
      {groups.map((g, c) => (
        <GroupCard key={c} {...props} group={g} c={c} color={colors[c % colors.length] ?? '#000000'} drag={drag} />
      ))}
    </div>
  )
}

function SetColumns(props: ChartDataEditorProps & { sets: DataSets }) {
  const { t } = useTranslation('ui')
  const { sets, groups } = props
  const [picked, setPicked] = useState(0)
  const set = Math.min(picked, sets.names.length - 1)
  const name = (j: number) => sets.names[j] || t('chartDataEditor.subgroupN', { number: j + 1 })
  const shown: ChartDataEditorProps =
    set === 0
      ? props
      : {
          ...props,
          groups: groups.map((g, c) => ({ name: g.name, values: sets.values[set - 1]?.[c] ?? [] })),
          onValue: (c, r, text) => sets.onValue(set, c, r, text),
          onPaste: (text, at) => sets.onPaste(set, text, at),
          onRemoveRow: undefined,
        }
  return (
    <div className="flex flex-col gap-2">
      <Tabs
        variant="segmented"
        label={t('chartDataEditor.subgroupShown')}
        value={String(set)}
        onValueChange={(value) => setPicked(Number(value))}
        tabs={sets.names.map((_, j) => ({
          value: String(j),
          label: (
            <span className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-border-strong" style={{ background: sets.colors[j % sets.colors.length] }} />
              <span className="truncate">{name(j)}</span>
            </span>
          ),
        }))}
        className="[&_[role=tablist]]:h-11 [&_[role=tablist]]:w-full"
      />
      <div className="flex items-center gap-2">
        <div className="h-11 min-w-0 flex-1 rounded-md border border-input-border bg-input">
          <Cell key={set} value={sets.names[set] ?? ''} label={t('chartDataEditor.subgroupName', { number: set + 1 })} onCommit={(text) => sets.onRename(set, text)} className="h-full rounded-md px-3 text-sm" />
        </div>
        {sets.names.length > 1 && <IconButton icon={Trash2} label={t('chartDataEditor.removeGroup', { name: name(set) })} onClick={() => sets.onRemove(set)} />}
        <AddSetButton onAdd={sets.onAdd} className="h-11 shrink-0" />
      </div>
      <GroupColumns key={set} {...shown} />
    </div>
  )
}

function GroupCard({ group: g, c, color, drag, onValue, onRename, onPaste, onRemoveGroup, onMoveGroup, line, sets }:ChartDataEditorProps & { group: DataGroup; c: number; color: string; drag: ReturnType<typeof useGroupDrag> }) {
  const { t } = useTranslation('ui')
  const count = g.values.filter((v) => v !== null).length
  const total = g.values.length + 1
  const rows = Math.ceil(total / 4)
  const grid = useRef<HTMLDivElement>(null)
  const { start, end } = useRowWindow(rows, CARD_ROW, grid, 12)
  return (
    <div data-grid className={cn('w-56 rounded-lg border p-2', drag.from === c && 'opacity-40', drag.over === c && 'shadow-[-3px_0_0_var(--primary)]')} {...drag.target(c)}>
      <div className="mb-1.5 flex items-center gap-1.5" data-cell="-1,0">
        <Grip {...drag.grip(c)} />
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-border-strong" style={{ background: color }} />
        <Cell value={g.name} label={t('chartDataEditor.groupName', { number: c + 1 })} onCommit={(text) => onRename(c, text)} onMove={(step) => onMoveGroup(c, c + step + (step > 0 ? 1 : 0))} className="rounded font-medium" />
        <span className="shrink-0 text-xs text-muted-foreground">{t('chartDataEditor.count', { n: count })}</span>
        <IconButton icon={Trash2} label={t('chartDataEditor.removeGroup', { name: g.name || t('chartDataEditor.groupLower', { number: c + 1 }) })} size="sm" onClick={() => onRemoveGroup(c)} />
      </div>
      {sets && <SetLabel sets={sets} set={0} />}
      <div ref={grid} className="grid grid-cols-4 gap-1" style={{ paddingTop: start * CARD_ROW, paddingBottom: (rows - end) * CARD_ROW }}>
        {Array.from({ length: Math.min(end * 4, total) - start * 4 }, (_, i) => {
          const r = start * 4 + i
          return (
            <span key={r} data-cell={`${r},0`} className="h-7 rounded border border-input-border bg-input">
              <Cell value={show(g.values[r])} label={t('chartDataEditor.groupValue', { group: g.name || t('chartDataEditor.group', { number: c + 1 }), number: r + 1 })} onCommit={(text) => onValue(c, r, text)} numeric onPaste={(text) => onPaste(text, { group: c, row: r })} className="h-full text-center text-xs" />
            </span>
          )
        })}
      </div>
      {line && <GroupLineValues line={line} name={g.name || t('chartDataEditor.group', { number: c + 1 })} c={c} />}
      {sets?.values.map((values, i) => (
        <GroupSetValues key={i + 1} sets={sets} set={i + 1} values={values[c] ?? []} name={g.name || t('chartDataEditor.group', { number: c + 1 })} c={c} />
      ))}
    </div>
  )
}

function SetLabel({ sets, set }: { sets: DataSets; set: number }) {
  const { t } = useTranslation('ui')
  return (
    <p className="mb-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full ring-1 ring-border-strong" style={{ background: sets.colors[set % sets.colors.length] }} />
      {sets.names[set] || t('chartDataEditor.subgroupN', { number: set + 1 })}
    </p>
  )
}

function GroupSetValues({ sets, set, values, name, c }: { sets: DataSets; set: number; values: (number | null)[]; name: string; c: number }) {
  const { t } = useTranslation('ui')
  const subgroup = sets.names[set] || t('chartDataEditor.subgroupN', { number: set + 1 })
  return (
    <div data-grid className="mt-2 border-t pt-1.5">
      <SetLabel sets={sets} set={set} />
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: values.length + 1 }, (_, r) => (
          <span key={r} data-cell={`${r},0`} className="h-7 rounded border border-input-border bg-input">
            <Cell value={show(values[r])} label={t('chartDataEditor.subgroupValue', { name, subgroup, number: r + 1 })} onCommit={(text) => sets.onValue(set, c, r, text)} numeric onPaste={(text) => sets.onPaste(set, text, { group: c, row: r })} className="h-full text-center text-xs" />
          </span>
        ))}
      </div>
    </div>
  )
}

function GroupLineValues({ line, name, c }: { line: DataLine; name: string; c: number }) {
  const { t } = useTranslation('ui')
  const values = line.values[c] ?? []
  return (
    <div data-grid className="mt-2 border-t pt-1.5">
      <p className="mb-1 truncate text-xs text-muted-foreground">{t('chartDataEditor.line')}{line.title.trim() ? ` · ${line.title}` : ''}</p>
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: values.length + 1 }, (_, r) => (
          <span key={r} data-cell={`${r},0`} className="h-7 rounded border border-input-border bg-input">
            <Cell value={show(values[r])} label={t('chartDataEditor.lineValue', { name, number: r + 1 })} onCommit={(text) => line.onValue(c, r, text)} numeric onPaste={(text) => line.onPaste(text, { group: c, row: r })} className="h-full text-center text-xs" />
          </span>
        ))}
      </div>
    </div>
  )
}

const COLUMN_STEP = 128
const HOLD_MS = 350
const HOLD_SLOP = 8
const EDGE = 48

type HoldDrag = { from: number; dx: number; to: number }

function useHoldDrag(box: RefObject<HTMLDivElement | null>, count: number, onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<HoldDrag | null>(null)
  const live = useRef<{ from: number; startX: number; startScroll: number; centers: number[]; x: number; frame: number } | null>(null)
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const justDropped = useRef(false)

  useEffect(() => {
    const element = box.current
    if (!element) return
    const stop = (event: TouchEvent) => {
      if (live.current) event.preventDefault()
    }
    element.addEventListener('touchmove', stop, { passive: false })
    return () => element.removeEventListener('touchmove', stop)
  }, [box])

  const place = () => {
    const state = live.current
    const element = box.current
    if (!state || !element) return
    const dx = state.x - state.startX + (element.scrollLeft - state.startScroll)
    const center = (state.centers[state.from] ?? 0) + dx
    const before = state.centers.filter((c, i) => i !== state.from && c < center).length
    setDrag({ from: state.from, dx, to: before <= state.from ? before : before + 1 })
  }

  const edgeScroll = () => {
    const state = live.current
    const element = box.current
    if (!state || !element) return
    const view = element.getBoundingClientRect()
    const step = state.x < view.left + EDGE ? -10 : state.x > view.right - EDGE ? 10 : 0
    if (step) {
      element.scrollLeft += step
      place()
    }
  }

  const end = (drop: boolean) => {
    const state = live.current
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
    if (!state) return
    window.clearInterval(state.frame)
    live.current = null
    if (drop && drag && drag.to !== drag.from && drag.to !== drag.from + 1) onMove(drag.from, drag.to)
    setDrag(null)
    justDropped.current = true
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  const handle = (c: number) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      const target = event.currentTarget
      const { pointerId, clientX, clientY } = event
      hold.current = {
        x: clientX,
        y: clientY,
        timer: window.setTimeout(() => {
          const element = box.current
          if (!element) return
          hold.current = null
          const headers = [...element.querySelectorAll<HTMLElement>('[data-cell^="-1,"]')].slice(0, count)
          const centers = headers.map((h) => {
            const r = h.getBoundingClientRect()
            return r.left + r.width / 2
          })
          live.current = { from: c, startX: clientX, startScroll: element.scrollLeft, centers, x: clientX, frame: 0 }
          ;(document.activeElement as HTMLElement | null)?.blur()
          try {
            target.setPointerCapture(pointerId)
          } catch {
            // The pointer is already gone; its pointerup ends the drag anyway.
          }
          navigator.vibrate?.(10)
          setDrag({ from: c, dx: 0, to: c })
          live.current.frame = window.setInterval(edgeScroll, 16)
        }, HOLD_MS),
      }
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > HOLD_SLOP) {
        window.clearTimeout(hold.current.timer)
        hold.current = null
      }
      if (!live.current) return
      live.current.x = event.clientX
      place()
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onContextMenu: (event: ReactMouseEvent) => event.preventDefault(),
    onClickCapture: (event: ReactMouseEvent) => {
      if (!justDropped.current) return
      justDropped.current = false
      event.preventDefault()
    },
  })

  const shift = (c: number): CSSProperties | undefined => {
    if (!drag) return undefined
    if (c === drag.from) return { transform: `translateX(${drag.dx}px)`, zIndex: 30, position: 'relative', boxShadow: 'var(--elevation-lg)', transition: 'none' }
    const moved = drag.to > drag.from ? c > drag.from && c < drag.to ? -COLUMN_STEP : 0 : c >= drag.to && c < drag.from ? COLUMN_STEP : 0
    return { transform: `translateX(${moved}px)`, transition: 'transform 150ms ease-out' }
  }

  return { drag, handle, shift }
}

function GroupColumns({ groups, colors, onValue, onRename, onPaste, onAddGroup, onRemoveGroup, onAddRow, onRemoveRow, onMoveGroup }: ChartDataEditorProps) {
  const { t } = useTranslation('ui')
  const rows = Math.max(1, ...groups.map((g) => g.values.length))
  const box = useRef<HTMLDivElement>(null)
  const next = useRef<{ row: number; group: number } | null>(null)
  const filled = (r: number) => groups.some((g) => g.values[r] !== null && g.values[r] !== undefined)
  const { drag, handle, shift } = useHoldDrag(box, groups.length, onMoveGroup)

  useEffect(() => {
    const want = next.current
    if (!want || want.row >= rows) return
    next.current = null
    box.current?.querySelector<HTMLInputElement>(`[data-cell="${want.row},${want.group}"] input`)?.focus()
  }, [rows])

  const count = useRef(groups.length)
  useEffect(() => {
    if (groups.length > count.current) box.current?.scrollTo({ left: box.current.scrollWidth, behavior: 'smooth' })
    count.current = groups.length
  }, [groups.length])

  const leaveLastRow = (event: FocusEvent<HTMLElement>, r: number) => {
    const to = event.relatedTarget?.closest<HTMLElement>('[data-cell]')?.dataset.cell
    if (to !== undefined && Number(to.split(',')[0]) === r) return
    if (r === rows - 1 && filled(r)) onAddRow()
    else next.current = null
  }

  const sticky = 'sticky z-10 bg-panel'
  return (
    <div ref={box} className="max-h-[min(24rem,48dvh)] overflow-auto overscroll-contain">
      <div data-grid className="grid w-max gap-x-2" style={{ gridTemplateColumns: `2.75rem repeat(${groups.length + 1}, 7.5rem)` }}>
        <span aria-hidden="true" className={cn(sticky, 'top-0 left-0 z-20')} />
        {groups.map((g, c) => (
          <label
            key={c}
            data-cell={`-1,${c}`}
            {...handle(c)}
            style={shift(c)}
            className={cn(sticky, 'group/name top-0 flex h-11 min-w-0 cursor-text items-center select-none [-webkit-touch-callout:none]', drag?.from === c && 'rounded-md')}
          >
            <span className={cn('flex h-9 w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 focus-within:bg-primary-subtle', drag?.from === c && 'bg-primary-subtle')}>
              <span aria-hidden className="size-3 shrink-0 rounded-full ring-1 ring-border-strong" style={{ background: colors[c % colors.length] }} />
              <Cell value={g.name} label={t('chartDataEditor.groupName', { number: c + 1 })} onCommit={(text) => onRename(c, text)} className="h-full px-0 text-sm font-medium focus:bg-transparent" />
              <Pencil aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground group-focus-within/name:hidden" />
            </span>
          </label>
        ))}
        <span aria-hidden="true" className={cn(sticky, 'top-0 flex h-11 items-center px-1.5 text-sm text-muted-foreground')}>
          {t('chartDataEditor.newColumn')}
        </span>
        {Array.from({ length: rows }, (_, r) => (
          <Fragment key={r}>
            <span className={cn(sticky, 'left-0 flex h-10 items-center justify-between pr-0.5 text-xs text-muted-foreground tabular-nums')}>
              <span aria-hidden="true" className="w-4 text-right">
                {r + 1}
              </span>
              {onRemoveRow && (
                <button type="button" aria-label={t('chartDataEditor.removeRow', { number: r + 1 })} onClick={() => onRemoveRow(r)} className="grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground">
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </span>
            {groups.map((g, c) => (
              <span
                key={c}
                data-cell={`${r},${c}`}
                style={shift(c)}
                onBlur={(event) => leaveLastRow(event, r)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || r !== rows - 1 || !filled(r)) return
                  event.preventDefault()
                  next.current = { row: r + 1, group: c }
                  ;(event.target as HTMLElement).blur()
                }}
                className={cn('h-10 border-x border-b border-border-strong bg-input', r === 0 && 'rounded-t-lg border-t', r === rows - 1 && 'rounded-b-lg')}
              >
                <Cell
                  value={show(g.values[r])}
                  label={t('chartDataEditor.groupValue', { group: g.name || t('chartDataEditor.group', { number: c + 1 }), number: r + 1 })}
                  onCommit={(text) => onValue(c, r, text)} numeric
                  onPaste={(text) => onPaste(text, { group: c, row: r })}
                  className={cn('h-full text-center text-sm', r === 0 && 'rounded-t-lg', r === rows - 1 && 'rounded-b-lg')}
                />
              </span>
            ))}
            {r === 0 && (
              <button
                type="button"
                aria-label={t('chartDataEditor.addGroup')}
                onClick={onAddGroup}
                style={{ gridRow: `2 / span ${rows}`, gridColumn: groups.length + 2 }}
                className="flex items-center justify-center rounded-lg border border-dashed border-border-strong text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Plus aria-hidden="true" className="size-5" />
              </button>
            )}
          </Fragment>
        ))}
        <span aria-hidden="true" className={cn(sticky, 'left-0')} />
        <button
          type="button"
          onClick={onAddRow}
          style={{ gridColumn: `2 / span ${groups.length}` }}
          className="mt-2 flex h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('chartDataEditor.row')}
        </button>
        <span aria-hidden="true" />
        <span aria-hidden="true" className={cn(sticky, 'left-0')} />
        {groups.map((g, c) => (
          <button
            key={c}
            type="button"
            style={shift(c)}
            onClick={() => onRemoveGroup(c)}
            aria-label={t('chartDataEditor.removeGroup', { name: g.name || t('chartDataEditor.groupLower', { number: c + 1 }) })}
            className="mt-1 flex h-9 items-center justify-center gap-1.5 rounded-md text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            {t('chartDataEditor.remove')}
          </button>
        ))}
      </div>
    </div>
  )
}

function Grip(props: { draggable: true; onDragStart: (event: DragEvent) => void; onDragEnd: () => void }) {
  const { t } = useTranslation('ui')
  return (
    <span {...props} title={t('chartDataEditor.dragGroup')} className="flex h-6 w-3.5 shrink-0 cursor-grab items-center justify-center text-muted-foreground hover:text-foreground active:cursor-grabbing">
      <GripVertical aria-hidden className="size-3.5" />
    </span>
  )
}

function useGroupDrag(count: number, onMove: (from: number, to: number) => void) {
  const [from, setFrom] = useState<number>()
  const [over, setOver] = useState<number>()
  const end = () => {
    setFrom(undefined)
    setOver(undefined)
  }
  return {
    from,
    over: from !== undefined && over !== from && over !== from + 1 ? over : undefined,
    grip: (index: number) => ({
      draggable: true as const,
      onDragStart: (event: DragEvent) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', String(index))
        setFrom(index)
      },
      onDragEnd: end,
    }),
    target: (index: number) => ({
      onDragOver: (event: DragEvent) => {
        if (from === undefined) return
        event.preventDefault()
        const box = event.currentTarget.getBoundingClientRect()
        setOver(Math.min(event.clientX > box.left + box.width / 2 && index < count ? index + 1 : index, count))
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault()
        if (from !== undefined && over !== undefined && over !== from && over !== from + 1) onMove(from, over)
        end()
      },
    }),
  }
}
