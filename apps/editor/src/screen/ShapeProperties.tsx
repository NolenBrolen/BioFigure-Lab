import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { Popover } from '@biofigure-lab/ui/components/popover/Popover'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { ShapePicture } from '@biofigure-lab/ui/components/shapes-panel/ShapesPanel'
import { Tabs, TabsPanel } from '@biofigure-lab/ui/components/tabs/Tabs'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { BRACKETS, CORNER_SHAPES, CURLY_BRACKETS, DOUBLE_BRACKETS, OPEN_SHAPES, SHAPES, bracketKind, defaultCornerRadius, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ALargeSmall, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Braces, Brackets, Ellipsis, Scaling, TextCursorInput, WrapText } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { toHex } from '../editor/color'
import { presetGroupName, presetName } from '../editor/panel-block'
import { TYPE_TEXT } from './mobile-props'
import { usePanelTab } from './panel-tab'
import type { SelectionInfo } from '../editor/FigureCanvas'
import { OUTSIDE_TEXT, type TextFit, type TextSide } from '../editor/shape-text'
import { clickSize, type ShapeStyle } from '../editor/shapes'
import { NumberOrSlider, OpacityRow, OptionPicker, popupAlignOffset, PropRow, PropRows, type PickerOption } from './properties-pane'

const tp = tFor('properties')
const tuLoose = tFor('ui') as unknown as (key: string, options?: object) => string

export type ShapePropertiesProps = {
  shape?: SelectionInfo
  next: { shape: ShapeKind; style: ShapeStyle }
  onStyle: (patch: Partial<Omit<ShapeStyle, 'size' | 'textFit'>>) => void
  onTextFit: (fit: TextFit) => void
  onTextSide: (side: TextSide) => void
  onTextColor: (color: string) => void
  onBracketStyle: (kind: ShapeKind) => void
  onShapeKind: (kind: ShapeKind) => void
  onCornerRadius: (radius: number) => void
  usedColors?: () => readonly string[]
  textControls?: ReactNode
  onTextTab?: () => void
  onTypeText?: () => void
}

const BRACKET_STYLES = [
  { value: 'square', icon: Brackets, get label() { return tp('shape.square') } },
  { value: 'curly', icon: Braces, get label() { return tp('shape.curly') } },
] as const

const TEXT_SIDES = [
  { value: 'left', icon: ArrowLeft, get label() { return tp('shape.left') } },
  { value: 'right', icon: ArrowRight, get label() { return tp('shape.right') } },
  { value: 'top', icon: ArrowUp, get label() { return tp('shape.above') } },
  { value: 'bottom', icon: ArrowDown, get label() { return tp('shape.below') } },
] as const

const TEXT_FITS = [
  { value: 'shrink', icon: ALargeSmall, get label() { return tp('shape.shrink') } },
  { value: 'grow', icon: Scaling, get label() { return tp('shape.grow') } },
  { value: 'wrap', icon: WrapText, get label() { return tp('shape.wrap') } },
] as const

export type Preset = { id: string; name: string; fill: string; stroke: string; text: string }

export const PRESET_GROUPS: readonly { id: string; name: string; presets: readonly Preset[] }[] = [
  {
    id: 'Light',
    get name() { return presetGroupName(this.id) },
    presets: [
      { id: 'Vermilion', get name() { return presetName(this.id) }, fill: '#f2cfb2', stroke: '#d55e00', text: '#8a3d00' },
      { id: 'Orange', get name() { return presetName(this.id) }, fill: '#f8e2b2', stroke: '#e69f00', text: '#7f5700' },
      { id: 'Brown', get name() { return presetName(this.id) }, fill: '#e0d1c2', stroke: '#996633', text: '#6b4724' },
      { id: 'Sand', get name() { return presetName(this.id) }, fill: '#f5f0d6', stroke: '#ddcc77', text: '#6e663c' },
      { id: 'Yellow', get name() { return presetName(this.id) }, fill: '#fbf7c6', stroke: '#f0e442', text: '#6c671e' },
      { id: 'Olive', get name() { return presetName(this.id) }, fill: '#e0e0c2', stroke: '#999933', text: '#5c5c1f' },
      { id: 'Teal', get name() { return presetName(this.id) }, fill: '#b2e2d5', stroke: '#009e73', text: '#005f45' },
      { id: 'Sky', get name() { return presetName(this.id) }, fill: '#cce8f8', stroke: '#56b4e9', text: '#2f6380' },
      { id: 'Blue', get name() { return presetName(this.id) }, fill: '#b2d5e8', stroke: '#0072b2', text: '#00507d' },
      { id: 'Steel', get name() { return presetName(this.id) }, fill: '#c7d6e5', stroke: '#4477aa', text: '#305377' },
      { id: 'Violet', get name() { return presetName(this.id) }, fill: '#c2bddb', stroke: '#332288', text: '#24185f' },
      { id: 'Purple', get name() { return presetName(this.id) }, fill: '#f0d7e5', stroke: '#cc79a7', text: '#7a4964' },
      { id: 'Wine', get name() { return presetName(this.id) }, fill: '#dbbdcc', stroke: '#882255', text: '#5f183b' },
      { id: 'Magenta', get name() { return presetName(this.id) }, fill: '#fac2d6', stroke: '#ee3377', text: '#9b214d' },
      { id: 'Rose', get name() { return presetName(this.id) }, fill: '#f0d1d6', stroke: '#cc6677', text: '#85424d' },
      { id: 'Pink', get name() { return presetName(this.id) }, fill: '#ffe5eb', stroke: '#ffaabb', text: '#80555e' },
    ],
  },
  {
    id: 'Bold',
    get name() { return presetGroupName(this.id) },
    presets: [
      { id: 'Vermilion, bold', get name() { return presetName(this.id) }, fill: '#d55e00', stroke: '#8a3d00', text: '#2b1300' },
      { id: 'Orange, bold', get name() { return presetName(this.id) }, fill: '#e69f00', stroke: '#966700', text: '#503800' },
      { id: 'Brown, bold', get name() { return presetName(this.id) }, fill: '#996633', stroke: '#634221', text: '#ffffff' },
      { id: 'Sand, bold', get name() { return presetName(this.id) }, fill: '#ddcc77', stroke: '#90854d', text: '#585230' },
      { id: 'Yellow, bold', get name() { return presetName(this.id) }, fill: '#f0e442', stroke: '#9c942b', text: '#605b1a' },
      { id: 'Olive, bold', get name() { return presetName(this.id) }, fill: '#999933', stroke: '#636321', text: '#2e2e0f' },
      { id: 'Teal, bold', get name() { return presetName(this.id) }, fill: '#009e73', stroke: '#00674b', text: '#00271d' },
      { id: 'Sky, bold', get name() { return presetName(this.id) }, fill: '#56b4e9', stroke: '#387597', text: '#1e3f52' },
      { id: 'Blue, bold', get name() { return presetName(this.id) }, fill: '#0072b2', stroke: '#004a74', text: '#ffffff' },
      { id: 'Steel, bold', get name() { return presetName(this.id) }, fill: '#4477aa', stroke: '#2c4d6e', text: '#ffffff' },
      { id: 'Violet, bold', get name() { return presetName(this.id) }, fill: '#332288', stroke: '#211658', text: '#ffffff' },
      { id: 'Purple, bold', get name() { return presetName(this.id) }, fill: '#cc79a7', stroke: '#854f6d', text: '#3d2432' },
      { id: 'Wine, bold', get name() { return presetName(this.id) }, fill: '#882255', stroke: '#581637', text: '#ffffff' },
      { id: 'Magenta, bold', get name() { return presetName(this.id) }, fill: '#ee3377', stroke: '#9b214d', text: '#300a18' },
      { id: 'Rose, bold', get name() { return presetName(this.id) }, fill: '#cc6677', stroke: '#85424d', text: '#291418' },
      { id: 'Pink, bold', get name() { return presetName(this.id) }, fill: '#ffaabb', stroke: '#a66e7a', text: '#66444b' },
    ],
  },
  {
    id: 'Dark',
    get name() { return presetGroupName(this.id) },
    presets: [
      { id: 'Vermilion, dark', get name() { return presetName(this.id) }, fill: '#6a2f00', stroke: '#401c00', text: '#ffffff' },
      { id: 'Orange, dark', get name() { return presetName(this.id) }, fill: '#735000', stroke: '#453000', text: '#ffffff' },
      { id: 'Brown, dark', get name() { return presetName(this.id) }, fill: '#4c331a', stroke: '#2e1f0f', text: '#ffffff' },
      { id: 'Sand, dark', get name() { return presetName(this.id) }, fill: '#6e663c', stroke: '#423d24', text: '#ffffff' },
      { id: 'Yellow, dark', get name() { return presetName(this.id) }, fill: '#787221', stroke: '#484414', text: '#ffffff' },
      { id: 'Olive, dark', get name() { return presetName(this.id) }, fill: '#4c4c1a', stroke: '#2e2e0f', text: '#ffffff' },
      { id: 'Teal, dark', get name() { return presetName(this.id) }, fill: '#004f3a', stroke: '#002f23', text: '#ffffff' },
      { id: 'Sky, dark', get name() { return presetName(this.id) }, fill: '#2b5a74', stroke: '#1a3646', text: '#ffffff' },
      { id: 'Blue, dark', get name() { return presetName(this.id) }, fill: '#003959', stroke: '#002235', text: '#ffffff' },
      { id: 'Steel, dark', get name() { return presetName(this.id) }, fill: '#223c55', stroke: '#142433', text: '#ffffff' },
      { id: 'Violet, dark', get name() { return presetName(this.id) }, fill: '#24185f', stroke: '#000000', text: '#ffffff' },
      { id: 'Purple, dark', get name() { return presetName(this.id) }, fill: '#663c54', stroke: '#3d2432', text: '#ffffff' },
      { id: 'Wine, dark', get name() { return presetName(this.id) }, fill: '#44112a', stroke: '#290a1a', text: '#ffffff' },
      { id: 'Magenta, dark', get name() { return presetName(this.id) }, fill: '#771a3c', stroke: '#470f24', text: '#ffffff' },
      { id: 'Rose, dark', get name() { return presetName(this.id) }, fill: '#66333c', stroke: '#3d1f24', text: '#ffffff' },
      { id: 'Pink, dark', get name() { return presetName(this.id) }, fill: '#80555e', stroke: '#4d3338', text: '#ffffff' },
    ],
  },
  {
    id: 'Outline',
    get name() { return presetGroupName(this.id) },
    presets: [
      { id: 'Vermilion, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#d55e00', text: '#954200' },
      { id: 'Orange, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#e69f00', text: '#966700' },
      { id: 'Brown, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#996633', text: '#6b4724' },
      { id: 'Sand, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#ddcc77', text: '#7a7041' },
      { id: 'Yellow, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#f0e442', text: '#787221' },
      { id: 'Olive, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#999933', text: '#6b6b24' },
      { id: 'Teal, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#009e73', text: '#006f50' },
      { id: 'Sky, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#56b4e9', text: '#387597' },
      { id: 'Blue, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#0072b2', text: '#00507d' },
      { id: 'Steel, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#4477aa', text: '#305377' },
      { id: 'Violet, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#332288', text: '#24185f' },
      { id: 'Purple, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#cc79a7', text: '#8f5575' },
      { id: 'Wine, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#882255', text: '#5f183b' },
      { id: 'Magenta, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#ee3377', text: '#a72453' },
      { id: 'Rose, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#cc6677', text: '#8f4753' },
      { id: 'Pink, outline', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#ffaabb', text: '#996670' },
    ],
  },
  {
    id: 'Neutral',
    get name() { return presetGroupName(this.id) },
    presets: [
      { id: 'Gray', get name() { return presetName(this.id) }, fill: '#e2e8f0', stroke: '#94a3b8', text: '#334155' },
      { id: 'Stone', get name() { return presetName(this.id) }, fill: '#e7e5e4', stroke: '#a8a29e', text: '#44403c' },
      { id: 'White', get name() { return presetName(this.id) }, fill: '#ffffff', stroke: '#a1a1aa', text: '#18181b' },
      { id: 'Dark', get name() { return presetName(this.id) }, fill: '#52525b', stroke: '#27272a', text: '#ffffff' },
      { id: 'Black', get name() { return presetName(this.id) }, fill: '#18181b', stroke: '#000000', text: '#ffffff' },
      { id: 'Outline only', get name() { return presetName(this.id) }, fill: '', stroke: '#3f3f46', text: '#3f3f46' },
    ],
  },
]
const ROW_NAMES = ['Blue', 'Orange', 'Purple', 'Yellow', 'Sky']
const ROW_PRESETS: readonly Preset[] = presetsNamed(ROW_NAMES)

function presetsNamed(names: readonly string[]): Preset[] {
  return names.flatMap((name) => PRESET_GROUPS.flatMap((group) => group.presets).find((preset) => preset.id === name) ?? [])
}

export type SwatchLook = { fill: string; stroke: string; text: string }

export function PresetSwatch({ preset, on, open, onPick }: { preset: Preset; on: boolean; open: boolean; onPick: (preset: Preset) => void }) {
  return <LookSwatch preset={preset} look={preset} on={on} blank={open} onPick={onPick} />
}

export function LookSwatch<P extends { id: string; name: string }>({ preset, look, on, blank, onPick }: { preset: P; look: SwatchLook; on: boolean; blank: boolean; onPick: (preset: P) => void }) {
  const { t } = useTranslation('properties')
  return (
    <button
      type="button"
      title={preset.name}
      aria-label={t('shape.presetNamed', { name: preset.name })}
      aria-pressed={on}
      onClick={() => onPick(preset)}
      className={`grid aspect-square place-items-center rounded-md border-2 shadow-[0_0_0_1px_var(--border-strong)] text-xs leading-none font-semibold tracking-tight outline-offset-2 transition-transform duration-(--duration-instant) hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring ${on ? 'outline-2 outline-foreground' : ''}`}
      style={{ background: blank || !look.fill ? 'transparent' : look.fill, borderColor: look.stroke, color: look.text }}
    >
      {blank ? null : t('shape.aa')}
    </button>
  )
}

export type PresetPickerProps<P extends { id: string; name: string }> = {
  groups: readonly { id: string; name: string; presets: readonly P[] }[]
  row: readonly P[]
  look: (preset: P) => SwatchLook
  isOn: (preset: P) => boolean
  onPick: (preset: P) => void
  blank?: boolean
  columns?: number
  custom?: ReactNode
  customLabel?: string
}

export function PresetPicker<P extends { id: string; name: string }>({ groups, row, look, isOn, onPick, blank = false, columns = 6, custom, customLabel = tp('shape.custom') }: PresetPickerProps<P>) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const all = (
    <div className="flex flex-col gap-2">
      {custom && (
        <div role="group" aria-label={customLabel} className="mb-1 flex flex-col gap-2 border-b border-border pb-3">
          <span className="text-xs text-muted-foreground">{customLabel}</span>
          {custom}
        </div>
      )}
      {groups.map((group) => (
        <div key={group.id} role="group" aria-label={group.name} className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">{group.name}</span>
          <div className="grid grid-cols-8 gap-1">
            {group.presets.map((preset) => (
              <LookSwatch key={preset.id} preset={preset} look={look(preset)} on={isOn(preset)} blank={blank} onPick={onPick} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
  if (expanded) return <div className="min-w-0 flex-1">{all}</div>
  return (
    <div className="grid flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {row.map((preset) => (
        <LookSwatch key={preset.id} preset={preset} look={look(preset)} on={isOn(preset)} blank={blank} onPick={onPick} />
      ))}
      <Popover
        title={t('shape.presets')}
        side="right"
        align="start"
        alignOffset={popupAlignOffset}
        divider={false}
        className="w-80"
        trigger={
          <button
            type="button"
            aria-label={t('shape.morePresets')}
            title={t('shape.morePresets')}
            className="grid aspect-square place-items-center rounded-md border border-input-border text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Ellipsis className="size-4" aria-hidden="true" />
          </button>
        }
      >
        {all}
      </Popover>
    </div>
  )
}

type PresetsProps = {
  fill?: string
  stroke?: string
  open: boolean
  onPick: (preset: Preset) => void
  rowNames?: readonly string[]
  columns?: number
  custom?: ReactNode
}

export function Presets({ fill, stroke, open, onPick, rowNames, columns = 6, custom }: PresetsProps) {
  const isOn = (preset: Preset) => stroke?.toLowerCase() === preset.stroke && (open || (fill?.toLowerCase() ?? '') === preset.fill)
  return (
    <PresetPicker
      groups={PRESET_GROUPS}
      row={rowNames ? presetsNamed(rowNames) : ROW_PRESETS}
      look={(preset) => preset}
      isOn={isOn}
      onPick={onPick}
      blank={open}
      columns={columns}
      custom={custom}
    />
  )
}

const CLOSED_SHAPES: PickerOption<ShapeKind>[] = SHAPES.filter((each) => each.inPanel !== false && !OPEN_SHAPES.has(each.id)).map((each) => ({
  id: each.id,
  get name() { return tuLoose(`shapes.name.${each.id}`, { defaultValue: each.name }) },
  picture: <ShapePicture shape={each.id} />,
}))

const ROW_SHAPES: readonly ShapeKind[] = ['rectangle', 'rounded', 'ellipse', 'triangle', 'diamond']

export function RoundCorner() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M5 20V12a7 7 0 0 1 7-7h8" />
    </svg>
  )
}

export function Thickness() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h16" strokeWidth={1} />
      <path d="M4 12h16" strokeWidth={2} />
      <path d="M4 19h16" strokeWidth={4} />
    </svg>
  )
}

export function ShapeProperties({ shape, next, onStyle, onTextFit, onTextSide, onTextColor, onBracketStyle, onShapeKind, onCornerRadius, usedColors, textControls, onTextTab, onTypeText }: ShapePropertiesProps) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const [tab, setTab] = useState('shape')
  const typing = shape?.typingInShape === true || shape?.textPicked === true
  const [wasTyping, setWasTyping] = useState(typing)
  if (typing !== wasTyping) {
    setWasTyping(typing)
    setTab(typing ? 'text' : 'shape')
  }
  usePanelTab((open) => open === 'shape-style' && setTab('shape'))
  const kind = shape ? shape.shapeKind : next.shape
  const style = shape ? { fill: shape.fill, stroke: shape.stroke, strokeWidth: shape.strokeWidth ?? 0, opacity: shape.opacity } : next.style
  const open = kind !== undefined && OPEN_SHAPES.has(kind)
  const noText = open && !BRACKETS.has(kind)
  const textFit = shape ? shape.textFit : (open && !DOUBLE_BRACKETS.has(kind)) || (kind !== undefined && OUTSIDE_TEXT.has(kind)) ? undefined : next.style.textFit
  const textSide = shape ? shape.textSide : kind === 'pie' ? (next.style.textSide ?? 'right') : undefined
  const nextCorners = (kind: ShapeKind) => {
    const size = clickSize(kind, next.style)
    return next.style.cornerRadius ?? defaultCornerRadius(kind, size.width, size.height)
  }
  const cornerRadius = kind === undefined || !CORNER_SHAPES.has(kind) ? undefined : shape ? shape.cornerRadius : nextCorners(kind)
  const textSideToggle = textSide && (
    <div className="w-full" onMouseDown={(event) => event.preventDefault()}>
      <SegmentedToggle label={t('shape.textSide')} options={TEXT_SIDES} value={textSide} onValueChange={onTextSide} className="w-full" />
    </div>
  )
  const shapeRows = (
    <PropRows>
      {kind !== undefined && BRACKETS.has(kind) && (
        <PropRow id="Bracket" label={t('shape.bracket')}>
          <SegmentedToggle
            label={t('shape.bracketStyle')}
            options={BRACKET_STYLES}
            value={CURLY_BRACKETS.has(kind) ? 'curly' : 'square'}
            onValueChange={(style) => onBracketStyle(bracketKind(DOUBLE_BRACKETS.has(kind), style === 'curly'))}
          />
        </PropRow>
      )}
      {kind !== undefined && !open && (
        <PropRow id="Shape" label={t('shape.shape')}>
          <OptionPicker title={t('shape.shapes')} options={CLOSED_SHAPES} rowIds={ROW_SHAPES} value={kind} onPick={onShapeKind} />
        </PropRow>
      )}
      {kind !== undefined && !open && expanded && (
        <PropRow id="Corners" label={t('shape.corners')} off={cornerRadius === undefined}>
          <NumberOrSlider label={t('shape.cornerRadius')} prefix={<RoundCorner />} value={Math.round(cornerRadius ?? 0)} suffix={t('shape.px')} max={500} sliderMax={100} onCommit={onCornerRadius} className="w-[5.5rem]" />
        </PropRow>
      )}
      <PropRow id="Preset" label={t('shape.preset')}>
        <Presets
          fill={toHex(style.fill)}
          stroke={toHex(style.stroke)}
          open={open}
          onPick={(preset) => {
            if (open) return onStyle({ stroke: preset.stroke })
            onStyle({ fill: preset.fill, stroke: preset.stroke })
            onTextColor(preset.text)
          }}
        />
      </PropRow>
      <PropRow id={expanded ? 'Fill' : 'Fill color'} label={expanded ? t('shape.fill') : t('shape.fillColor')}>
        <ColorInput label={t('shape.fill')} noneLabel={t('shape.noFill')} disabled={open} value={open ? undefined : toHex(style.fill)} onChange={(fill) => onStyle({ fill: fill ?? '' })} used={usedColors} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id={expanded ? 'Outline' : 'Outline color'} label={expanded ? t('shape.outline') : t('shape.outlineColor')}>
        <ColorInput
          label={t('shape.outline')}
          noneLabel={t('shape.noOutline')}
          value={toHex(style.stroke)}
          onChange={(stroke) => onStyle({ stroke: stroke ?? '' })}
          used={usedColors}
          className="min-w-0 flex-1"
          aside={expanded ? <NumberOrSlider label={t('shape.outlineWidth')} showLabel value={style.strokeWidth} suffix={t('shape.px')} max={50} sliderMax={20} onCommit={(strokeWidth) => onStyle({ strokeWidth })} className="w-[3.75rem] shrink-0" /> : undefined}
        />
      </PropRow>
      {!expanded && (
        <PropRow id="Thickness" label={t('shape.thickness')}>
          <NumberOrSlider label={t('shape.lineThickness')} prefix={<Thickness />} value={style.strokeWidth} suffix={t('shape.px')} max={50} sliderMax={20} onCommit={(strokeWidth) => onStyle({ strokeWidth })} className="w-[5.5rem] shrink-0" />
        </PropRow>
      )}
      {!expanded && kind !== undefined && !open && (
        <PropRow id="Corners" label={t('shape.corners')} off={cornerRadius === undefined}>
          <NumberOrSlider label={t('shape.cornerRadius')} prefix={<RoundCorner />} value={Math.round(cornerRadius ?? 0)} suffix={t('shape.px')} max={500} sliderMax={100} onCommit={onCornerRadius} className="w-[5.5rem]" />
        </PropRow>
      )}
      <OpacityRow opacity={style.opacity} onChange={(opacity) => onStyle({ opacity })} />
      {!expanded && textSideToggle && <PropRow id="Text side" label={t('shape.textSide')}>{textSideToggle}</PropRow>}
    </PropRows>
  )
  const longTextRow = textFit && (
    <PropRows className="-mt-1.5 pt-0">
      <PropRow id="Long text" label={t('shape.longText')} top>
        <div className="w-full" onMouseDown={(event) => event.preventDefault()}>
          <SegmentedToggle label={t('shape.whenTextGetsLong')} stacked options={TEXT_FITS} value={textFit} onValueChange={onTextFit} className="w-full" />
        </div>
      </PropRow>
    </PropRows>
  )
  const textSideRow = textSideToggle && (
    <PropRows className="-mt-1.5 pt-0">
      <PropRow id="Text side" label={t('shape.textSide')}>{textSideToggle}</PropRow>
    </PropRows>
  )
  if (expanded) {
    return (
      <>
        {shapeRows}
        {!noText && (
          <>
            <PropRows>
              <PropRow id={TYPE_TEXT} label={t('shape.typeText')}>
                <Button variant="secondary" className="h-11 w-full" onClick={onTypeText}>
                  <TextCursorInput className="size-4" aria-hidden="true" />
                  {t('shape.typeText')}
                </Button>
              </PropRow>
            </PropRows>
            {textControls}
            {longTextRow}
            {textSideRow}
          </>
        )}
      </>
    )
  }
  return (
    <Tabs
      label={t('shape.properties')}
      value={noText ? 'shape' : tab}
      onValueChange={(value) => {
        setTab(value)
        if (value === 'text' && shape && !typing) onTextTab?.()
      }}
      tabs={[
        { value: 'shape', label: t('shape.shape') },
        { value: 'text', label: t('shape.text'), disabled: noText },
      ]}
    >
      <TabsPanel value="shape">{shapeRows}</TabsPanel>
      <TabsPanel value="text">
        {textControls}
        {longTextRow}
        {textSideRow}
      </TabsPanel>
    </Tabs>
  )
}
