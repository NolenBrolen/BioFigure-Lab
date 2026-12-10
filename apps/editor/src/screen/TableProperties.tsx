import { parseNumber, tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { Select } from '@biofigure-lab/ui/components/select/Select'
import { FontPicker, type FontOption } from '@biofigure-lab/ui/components/text-controls/FontPicker'
import { TextField } from '@biofigure-lab/ui/components/text-field/TextField'
import { LayoutPicture, LookPicture, TABLE_LAYOUTS, TABLE_LOOKS } from '@biofigure-lab/ui/components/table-panel/TablePanel'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { Tabs, TabsPanel } from '@biofigure-lab/ui/components/tabs/Tabs'
import { Tooltip } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { AlignCenter, AlignLeft, AlignRight, ArrowLeftRight, ArrowUpDown, Bold, Columns3, Rows3 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { toHex } from '../editor/color'
import type { SelectionInfo, StyleChange, TableInfo } from '../editor/FigureCanvas'
import type { Borders, HeaderStyle, TableCommand, TableStyle } from '../editor/table-model'
import { FONTS, fontCategoryName, fontStack } from '../editor/fonts'
import { formatMm, mmToPx } from '../editor/units'
import { PhoneCaption, Segmented } from './ChartProperties'
import { NumberField } from './fields'
import { OpacityRow, OptionPicker, PropNote, PropRow, PropRows, SizeRow, type SizeChange } from './properties-pane'

const tp = tFor('properties')

const ID_COLWIDTH = 'colWidth'
const MERGE_EVEN_COLS = 'even-cols'
const ID_ROWHEIGHT = 'rowHeight'
const MERGE_EVEN_ROWS = 'even-rows'

const BORDERS: { value: Borders; label: string; short: string }[] = [
  { value: 'all', get label() { return tp('table.allLines') }, get short() { return tp('table.all') } },
  { value: 'outer', get label() { return tp('table.outsideOnly') }, get short() { return tp('table.outside') } },
  { value: 'horizontal', get label() { return tp('table.horizontalOnly') }, get short() { return tp('table.rows') } },
  { value: 'rules', get label() { return tp('table.topHeaderAndBottom') }, get short() { return tp('table.minimal') } },
  { value: 'none', get label() { return tp('table.none') }, get short() { return tp('table.none') } },
]

const HEADERS: { value: HeaderStyle; label: string; short: string }[] = [
  { value: 'filled', get label() { return tp('table.boldFilled') }, get short() { return tp('table.filled') } },
  { value: 'bold', get label() { return tp('table.bold') }, get short() { return tp('table.bold') } },
  { value: 'plain', get label() { return tp('table.plain') }, get short() { return tp('table.plain') } },
]

const FONT_OPTIONS: FontOption[] = FONTS.map((font) => ({ name: font.name, get category() { return fontCategoryName(font.category) }, family: fontStack(font) }))

const FONT_SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24'] as const

const ALIGNS = [
  { align: 'left', icon: AlignLeft, get label() { return tp('table.alignTextLeft') } },
  { align: 'center', icon: AlignCenter, get label() { return tp('table.centerText') } },
  { align: 'right', icon: AlignRight, get label() { return tp('table.alignTextRight') } },
] as const

const LAYOUT_OPTIONS = TABLE_LAYOUTS.map((layout) => ({ id: layout.id, get name() { return layout.name }, picture: <LayoutPicture layout={layout.id} /> }))
const LOOK_OPTIONS = TABLE_LOOKS.map((look) => ({ id: look.id, get name() { return look.name }, picture: <LookPicture look={look.id} /> }))

type Props = {
  table: TableInfo
  selection: SelectionInfo
  onChange: (patch: Partial<TableStyle>) => void
  onCommand: (command: TableCommand) => void
  onPaint: (patch: StyleChange) => void
  onResize: (change: SizeChange, keepProportions: boolean) => void
  usedColors?: () => readonly string[]
}

export function TableProperties({ table, selection, onChange, onCommand, onPaint, onResize, usedColors }: Props) {
  const { t } = useTranslation('properties')
  const [tab, setTab] = useState('table')
  const expanded = useExpandedControls()
  const sizes = FONT_SIZES.includes(String(table.fontSize) as (typeof FONT_SIZES)[number]) ? FONT_SIZES : [...FONT_SIZES, String(table.fontSize)]
  const note = table.picked
    ? t('table.notePicked')
    : t('table.noteNone')
  const textStyleRow = (
    <>
      <PropRow id="Text style" label={t('table.textStyle')}>
        <div className="flex w-full min-w-0 gap-2">
          <div className="min-w-0 flex-1">
            <Segmented label={table.picked ? t('table.alignmentOfThePicked') : t('table.alignment')} value={table.align} options={ALIGNS.map(({ align, icon, label }) => ({ id: align, name: label, icon }))} onChange={(align) => onChange({ align })} />
          </div>
          <div className="w-14 shrink-0">
            <Segmented label={t('table.bold')} value={table.bold ? 'bold' : 'plain'} options={[{ id: 'bold', name: t('table.bold'), icon: Bold }]} onChange={() => onChange({ bold: !table.bold })} />
          </div>
        </div>
      </PropRow>
    </>
  )
  const tableRows = (
    <>
      <PropRow id="Look" label={t('table.look')}>
        <OptionPicker title={t('table.looks')} options={LOOK_OPTIONS} rowIds={LOOK_OPTIONS.map((each) => each.id)} more={false} value={table.look} onPick={(look) => onChange({ look })} />
      </PropRow>
      <PropRow id="Layout" label={t('table.layout')}>
        <OptionPicker title={t('table.layouts')} options={LAYOUT_OPTIONS} rowIds={LAYOUT_OPTIONS.map((each) => each.id)} more={false} value={table.layout} onPick={(layout) => onChange({ layout })} />
      </PropRow>
      {table.layout !== 'grid' && (
        <PropRow id="Header" label={t('table.header')}>
          {expanded ? (
            <PictureChoices label={t('table.headerStyle')} options={HEADERS.map((each) => ({ ...each, picture: <HeaderPicture header={each.value} /> }))} value={table.header} onChange={(header) => onChange({ header })} />
          ) : (
            <Select label={t('table.headerStyle')} hideLabel className="min-w-0 flex-1" options={HEADERS} value={table.header} onValueChange={(header) => onChange({ header })} />
          )}
        </PropRow>
      )}
      {table.look === 'classic' && (
        <PropRow id="Lines" label={t('table.lines')}>
          {expanded ? (
            <PictureChoices label={t('table.tableLines')} options={BORDERS.map((each) => ({ ...each, picture: <BordersPicture borders={each.value} /> }))} value={table.borders} onChange={(borders) => onChange({ borders })} />
          ) : (
            <Select label={t('table.tableLines')} hideLabel className="min-w-0 flex-1" options={BORDERS} value={table.borders} onValueChange={(borders) => onChange({ borders })} />
          )}
        </PropRow>
      )}
      <PropRow id={table.picked ? 'Picked fill' : 'Cell fill'} label={table.picked ? t('table.pickedFill') : t('table.cellFill')}>
        <ColorInput label={t('table.cellFill')} noneLabel={t('table.noFill')} value={toHex(selection.fill)} onChange={(fill) => onPaint({ fill: fill ?? '' })} used={usedColors} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Line color" label={t('table.lineColor')}>
        <NoLines
          off={table.borders === 'none'}
          why={table.look === 'soft' ? t('table.theSoftLookHas') : t('table.thisTableHasNo')}
        >
        {expanded ? (
          <div className="flex w-full min-w-0 flex-col gap-3">
            <PhoneCaption text={t('table.lineWidth')}>
              <Slider look="bar" label={t('table.lineWidth')} hideLabel value={Math.min(selection.strokeWidth ?? 0, 6)} min={0} max={6} step={0.25} unit={t('table.px')} onValueChange={(strokeWidth) => onPaint({ strokeWidth })} className="min-w-0 flex-1" />
            </PhoneCaption>
            <ColorInput label={t('table.lineColor')} value={toHex(selection.stroke)} onChange={(stroke) => stroke && onPaint({ stroke })} className="min-w-0 flex-1" />
          </div>
        ) : (
          <>
            <ColorInput label={t('table.lineColor')} value={toHex(selection.stroke)} onChange={(stroke) => stroke && onPaint({ stroke })} used={usedColors} className="min-w-0 flex-1" />
            <NumberField label={t('table.lineWidth')} value={selection.strokeWidth ?? 0} suffix={t('table.px')} min={0} max={50} onCommit={(strokeWidth) => onPaint({ strokeWidth })} className="w-[3.75rem] shrink-0" />
          </>
        )}
        </NoLines>
      </PropRow>
      {expanded && textStyleRow}
      {expanded && <OpacityRow opacity={selection.opacity} onChange={(opacity) => onPaint({ opacity })} />}
      {expanded ? (
        <PropRow id={table.picked ? 'Picked cells (mm)' : 'Cells (mm)'} label={table.picked ? t('table.pickedCellsMm') : t('table.cellsMm')} hideLabel>
          <div className="grid w-full grid-cols-2 gap-3 pt-2">
            {(
              [
                { caption: table.picked ? t('table.pickedColumnWidthMm') : t('table.columnWidthMm'), icon: ArrowLeftRight, label: table.picked ? t('table.widthOfThePicked') : t('table.widthOfEveryColumn'), px: table.colWidth, key: ID_COLWIDTH, even: MERGE_EVEN_COLS, evenLabel: table.picked ? t('table.makeThePickedColumns') : t('table.makeAllColumnsEven') },
                { caption: table.picked ? t('table.pickedRowHeightMm') : t('table.rowHeightMm'), icon: ArrowUpDown, label: table.picked ? t('table.heightOfThePicked') : t('table.heightOfEveryRow'), px: table.rowHeight, key: ID_ROWHEIGHT, even: MERGE_EVEN_ROWS, evenLabel: table.picked ? t('table.makeThePickedRows') : t('table.makeAllRowsEven') },
              ] as const
            ).map((each) => (
              <div key={each.key} className="flex min-w-0 flex-col gap-1">
                <span className="text-xs text-muted-foreground">{each.caption}</span>
                <div className="flex gap-1">
                  <CellSizeField label={each.label} prefix={<each.icon className="size-4" aria-hidden="true" />} hideUnit px={each.px} onCommit={(px) => onChange({ [each.key]: px })} />
                  <button
                    type="button"
                    aria-label={each.evenLabel}
                    onClick={() => onCommand(each.even)}
                    className="h-11 shrink-0 rounded-md px-2.5 text-sm ring-1 ring-border-strong ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-accent"
                  >
                    {t('table.even')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </PropRow>
      ) : (
        <>
      <PropRow id={table.picked ? 'Picked cols' : 'Columns'} label={table.picked ? t('table.pickedCols') : t('table.columns')}>
        <CellSizeField label={table.picked ? t('table.widthOfThePicked') : t('table.widthOfEveryColumn')} prefix={t('pane.widthShort')} px={table.colWidth} onCommit={(colWidth) => onChange({ colWidth })} />
        <IconButton icon={Columns3} label={table.picked ? t('table.makeThePickedColumns') : t('table.makeAllColumnsEven')} onClick={() => onCommand('even-cols')} />
      </PropRow>
      <PropRow id={table.picked ? 'Picked rows' : 'Rows'} label={table.picked ? t('table.pickedRows') : t('table.rows')}>
        <CellSizeField label={table.picked ? t('table.heightOfThePicked') : t('table.heightOfEveryRow')} prefix={t('pane.heightShort')} px={table.rowHeight} onCommit={(rowHeight) => onChange({ rowHeight })} />
        <IconButton icon={Rows3} label={table.picked ? t('table.makeThePickedRows') : t('table.makeAllRowsEven')} onClick={() => onCommand('even-rows')} />
      </PropRow>
        </>
      )}
      {!expanded && <SizeRow width={selection.width} height={selection.height} onResize={onResize} />}
      {!expanded && <OpacityRow opacity={selection.opacity} onChange={(opacity) => onPaint({ opacity })} />}
      {!expanded && <PropNote>{note}</PropNote>}
    </>
  )
  const textColorInput = <ColorInput label={t('table.textColor')} value={toHex(table.textColor)} onChange={(textColor) => textColor && onChange({ textColor })} used={usedColors} className="min-w-0 flex-1" />
  const phoneTextRows = (
    <>
      <PropRow id="Text size" label={t('table.textSize')}>
        <Slider look="bar" label={t('table.tableTextSize')} hideLabel value={table.fontSize} min={5} max={24} step={0.5} unit={t('table.pt')} onValueChange={(fontSize) => onChange({ fontSize })} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Text color" label={t('table.textColor')}>{textColorInput}</PropRow>
      <PropRow id="Font" label={t('table.font')}>
        <div className="min-w-0 flex-1">
          <FontPicker fonts={FONT_OPTIONS} value={table.fontFamily} onValueChange={(fontFamily) => onChange({ fontFamily })} />
        </div>
      </PropRow>
    </>
  )
  if (expanded) {
    return (
      <PropRows>
        {tableRows}
        {phoneTextRows}
      </PropRows>
    )
  }
  return (
    <Tabs
      label={t('table.tableProperties')}
      value={tab}
      onValueChange={setTab}
      tabs={[
        { value: 'table', label: t('table.table') },
        { value: 'text', label: t('table.text') },
      ]}
    >
      <TabsPanel value="table">
        <PropRows>{tableRows}</PropRows>
      </TabsPanel>
      <TabsPanel value="text">
        <PropRows>
          <PropRow id="Font" label={t('table.font')}>
            <div className="min-w-0 flex-1">
              <FontPicker fonts={FONT_OPTIONS} value={table.fontFamily} onValueChange={(fontFamily) => onChange({ fontFamily })} />
            </div>
          </PropRow>
          <PropRow id="Size" label={t('table.size')}>
            <Select label={t('table.textSize')} hideLabel className="min-w-0 flex-1" options={sizes.map((size) => ({ value: size, label: t('table.sizePt', { size }) }))} value={String(table.fontSize)} onValueChange={(size) => onChange({ fontSize: Number(size) })} />
          </PropRow>
          <PropRow id="Color" label={t('table.color')}>{textColorInput}</PropRow>
          <PropRow id="Style" label={t('table.style')}>
            {ALIGNS.map(({ align, icon, label }) => (
              <IconButton key={align} icon={icon} label={label} pressed={table.align === align} onClick={() => onChange({ align })} />
            ))}
            <span className="w-2" />
            <IconButton icon={Bold} label={t('table.bold')} pressed={table.bold} onClick={() => onChange({ bold: !table.bold })} />
          </PropRow>
          <PropNote>{table.picked ? t('table.sizeColorAlignmentAnd') : t('table.sizeColorAlignmentAnd2')}</PropNote>
        </PropRows>
      </TabsPanel>
    </Tabs>
  )
}

function CellSizeField({ label, prefix, hideUnit = false, px, onCommit }: { label: string; prefix: ReactNode; hideUnit?: boolean; px: number; onCommit: (px: number) => void }) {
  const { t } = useTranslation('properties')
  const shown = formatMm(px)
  return (
    <TextField
      key={shown}
      label={label}
      hideLabel
      prefix={prefix}
      suffix={hideUnit ? undefined : t('table.mm')}
      inputMode="decimal"
      defaultValue={shown}
      className="min-w-0 flex-1"
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      onBlur={(event) => {
        const mm = parseNumber(event.target.value)
        const typed = event.target.value
        event.target.value = shown
        if (mm !== null && mm > 0 && typed !== shown) onCommit(mmToPx(mm))
      }}
    />
  )
}

function NoLines({ off, why, children }: { off: boolean; why: string; children: ReactNode }) {
  const { t } = useTranslation('properties')
  const [told, setTold] = useState(false)
  useEffect(() => {
    if (!told) return
    const timer = window.setTimeout(() => setTold(false), 3000)
    return () => window.clearTimeout(timer)
  }, [told])
  if (!off) return <div className="flex w-full min-w-0 flex-1 items-center gap-1">{children}</div>
  return (
    <div className="relative flex w-full min-w-0 flex-1 items-center gap-1">
      <div inert className="flex w-full min-w-0 flex-1 items-center gap-1 opacity-40">
        {children}
      </div>
      <Tooltip label={why} side="top" multiline open={told} onOpenChange={setTold}>
        <button type="button" aria-label={t('table.lineColorAndWidthAreOff', { why })} onClick={() => setTold(true)} className="absolute inset-0 cursor-not-allowed rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </Tooltip>
    </div>
  )
}

function PictureChoices<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string; short: string; picture: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid w-full auto-cols-fr grid-flow-col gap-1.5">
      {options.map((option) => {
        const on = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={option.label}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex min-w-0 flex-col items-center gap-1 rounded-md border px-1 pt-2 pb-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'border-primary/25 bg-primary-subtle text-primary-subtle-foreground' : 'border-border-strong bg-panel text-foreground',
            )}
          >
            <span className="size-7 [&>svg]:size-full">{option.picture}</span>
            <span className={cn('w-full truncate text-center text-[11px] leading-tight', !on && 'text-muted-foreground')}>{option.short}</span>
          </button>
        )
      })}
    </div>
  )
}

function BordersPicture({ borders }: { borders: Borders }) {
  const [l, t, r, b] = [3, 5, 25, 23]
  const rows = [11, 17]
  const cols = [10.33, 17.67]
  const shown = {
    outer: borders === 'all' || borders === 'outer',
    sides: borders === 'all' || borders === 'outer',
    topBottom: borders !== 'none',
    rowLines: borders === 'all' || borders === 'horizontal',
    headerLine: borders === 'all' || borders === 'horizontal' || borders === 'rules',
    colLines: borders === 'all',
  }
  const line = (on: boolean) => ({ stroke: 'currentColor', strokeWidth: on ? 1.5 : 1, strokeOpacity: on ? 1 : 0.2 })
  return (
    <svg viewBox="0 0 28 28" fill="none" strokeLinecap="round" aria-hidden="true">
      <path d={`M${l} ${t}H${r}M${l} ${b}H${r}`} {...line(shown.topBottom)} />
      <path d={`M${l} ${t}V${b}M${r} ${t}V${b}`} {...line(shown.sides)} />
      <path d={`M${l} ${rows[0]}H${r}`} {...line(shown.headerLine)} />
      <path d={`M${l} ${rows[1]}H${r}`} {...line(shown.rowLines)} />
      <path d={cols.map((x) => `M${x} ${t}V${b}`).join('')} {...line(shown.colLines)} />
    </svg>
  )
}

function HeaderPicture({ header }: { header: HeaderStyle }) {
  const { t } = useTranslation('properties')
  return (
    <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
      {header === 'filled' && <rect x="2" y="3" width="24" height="10" rx="1" fill="currentColor" fillOpacity={0.35} stroke="none" />}
      <rect x="2" y="3" width="24" height="22" rx="1" strokeOpacity={0.35} strokeWidth={1} />
      <path d="M2 13h24" strokeOpacity={0.6} strokeWidth={1} />
      <text x="14" y="11" textAnchor="middle" fontSize="8.5" fontWeight={header === 'plain' ? 400 : 800} fill="currentColor" stroke="none">
        {t('table.aa')}
      </text>
      <path d="M6 17.5h5M17 17.5h5M6 21.5h5M17 21.5h5" strokeWidth={1} strokeOpacity={0.45} />
    </svg>
  )
}
