import { parseNumber } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Ellipsis,
  Italic,
  Minus,
  Plus,
  SlidersHorizontal,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
  UnfoldHorizontal,
  UnfoldVertical,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'

import type { UiT } from '../../lib/ui-t'

import { cn } from '../../lib/cn'
import { useExpandedControls } from '../../lib/expanded-controls'
import { ColorInput, ColorMenu } from '../color-input/ColorInput'
import { IconButton } from '../icon-button/IconButton'
import { DropdownMenu } from '../menu/Menu'
import { Popover } from '../popover/Popover'
import { Select } from '../select/Select'
import { Slider } from '../slider/Slider'
import { TextField } from '../text-field/TextField'
import { Tooltip } from '../tooltip/Tooltip'
import { FontPicker, type FontOption } from './FontPicker'

export type TextScript = 'none' | 'sub' | 'super'
export type TextAlignValue = 'left' | 'center' | 'right' | 'justify'

export type TextControlsValue = {
  font: string
  weight: number
  /** Bold, apart from the weight: drawn heavier than the weight picked. */
  bold: boolean
  /** In points. */
  size: number
  italic: boolean
  underline: boolean
  strikethrough: boolean
  script: TextScript
  /** #rrggbb */
  color: string
  /** #rrggbb, or '' for none. */
  highlight: string
  align: TextAlignValue
  /** Times the font size. */
  lineSpacing: number
  /** Thousandths of the font size. */
  letterSpacing: number
}

export type TextControlsProps = {
  value: TextControlsValue
  fonts: readonly FontOption[]
  /** The weights every font has. */
  weights: readonly number[]
  onChange: (change: Partial<TextControlsValue>) => void
  /** A font or weight being hovered in its list, to show on the page without keeping it; `null` puts it back. */
  onPreview?: (change: Partial<TextControlsValue> | null) => void
  onSymbol: (symbol: string) => void
  /** One row per setting with its label on the left (the Shapes panel). */
  rows?: boolean
  /** The colors already in the figure, for the swatch dropdowns (rows only). */
  usedColors?: () => readonly string[]
  className?: string
}

const KEYS = { bold: 'Mod+B', italic: 'Mod+I', underline: 'Mod+U', sub: 'Mod+=', super: 'Mod+Shift+=' }
const UNIT_PT = 'pt'
const ALIGNS = [
  ['left', AlignLeft],
  ['center', AlignCenter],
  ['right', AlignRight],
  ['justify', AlignJustify],
] as const

const FIRST_SYMBOLS = 5

const WEIGHT_KEYS: Partial<Record<number, 'thin' | 'extraLight' | 'light' | 'regular' | 'medium' | 'semibold' | 'bold' | 'extraBold' | 'black'>> = { 100: 'thin', 200: 'extraLight', 300: 'light', 400: 'regular', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'extraBold', 900: 'black' }

const weightName = (t: UiT, weight: number): string => {
  const key = WEIGHT_KEYS[weight]
  return key ? t(`textControls.weight.${key}`) : String(weight)
}

const lineSpacings = (t: UiT) => [
  { value: '1', label: t('textControls.spacing.single') },
  { value: '1.16', label: t('textControls.spacing.normal') },
  { value: '1.5', label: '1.5' },
  { value: '2', label: t('textControls.spacing.double') },
]

const letterSpacings = (t: UiT) => [
  { value: '-50', label: t('textControls.spacing.tight') },
  { value: '0', label: t('textControls.spacing.normal') },
  { value: '50', label: t('textControls.spacing.wide') },
  { value: '100', label: t('textControls.spacing.wider') },
  { value: '200', label: t('textControls.spacing.widest') },
]

/** Symbols scientists type often, with the key of their name (`symbols.<key>`) for screen readers. */
export const SYMBOLS = [
  ['α', 'alpha'], ['β', 'beta'], ['γ', 'gamma'], ['δ', 'delta'], ['Δ', 'capitalDelta'], ['ε', 'epsilon'], ['θ', 'theta'], ['κ', 'kappa'], ['λ', 'lambda'], ['µ', 'micro'],
  ['π', 'pi'], ['ρ', 'rho'], ['σ', 'sigma'], ['Σ', 'capitalSigma'], ['τ', 'tau'], ['φ', 'phi'], ['χ', 'chi'], ['ψ', 'psi'], ['ω', 'omega'], ['Ω', 'capitalOmega'],
  ['±', 'plusOrMinus'], ['°', 'degree'], ['×', 'times'], ['÷', 'dividedBy'], ['≈', 'approximately'], ['≠', 'notEqual'], ['≤', 'lessThanOrEqual'], ['≥', 'greaterThanOrEqual'], ['∞', 'infinity'], ['√', 'squareRoot'],
  ['→', 'arrowRight'], ['←', 'arrowLeft'], ['↔', 'arrowBothWays'], ['⇌', 'equilibrium'], ['↑', 'arrowUp'], ['↓', 'arrowDown'], ['·', 'middleDot'], ['Å', 'angstrom'], ['′', 'prime'], ['″', 'doublePrime'],
] as const satisfies readonly (readonly [string, string])[]

/** The name of a symbol for screen readers and tooltips. */
export const symbolName = (t: UiT, id: (typeof SYMBOLS)[number][1]): string => t(`symbols.${id}`)

const highlightOffset = ({ anchor }: { anchor: { height: number } }) => -(155 - anchor.height) / 2

const keepTextFocus = (event: MouseEvent) => event.preventDefault()

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-b px-3 pt-2 pb-3">
      <h3 className="section-label flex h-7 items-center">{title}</h3>
      {children}
    </section>
  )
}

function Strip({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="group" aria-label={label} onMouseDown={keepTextFocus} className={cn('flex items-center gap-0.5 rounded-md border p-0.5', className)}>
      {children}
    </div>
  )
}

function StripButton({ icon, label, shortcut, pressed, outlined, onClick }: { icon: LucideIcon; label: string; shortcut?: string; pressed: boolean; outlined?: boolean; onClick: () => void }) {
  return (
    <IconButton
      icon={icon}
      label={label}
      shortcut={shortcut}
      pressed={pressed}
      onClick={onClick}
      className={cn('h-7 w-auto flex-1 shadow-none', !pressed && !outlined && 'border-transparent bg-transparent')}
    />
  )
}

function ColorButton({ label, color, onColor, onClear, clearLabel }: { label: string; color: string; onColor: (color: string) => void; onClear?: () => void; clearLabel?: string }) {
  const { t } = useTranslation('ui')
  const picker = useRef<HTMLInputElement>(null)
  return (
    <div className="relative flex min-w-0 flex-1">
      <button
        type="button"
        onMouseDown={keepTextFocus}
        onClick={() => picker.current?.click()}
        aria-label={t('textControls.colorValue', { label, color: color || t('textControls.none') })}
        className="flex h-(--control-height) min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm ring-1 ring-border-strong ring-inset transition-colors duration-(--duration-instant) hover:bg-accent"
      >
        <span
          aria-hidden="true"
          className={cn('size-4 shrink-0 rounded-sm border border-border-strong', !color && 'border-dashed border-muted-foreground')}
          style={color ? { background: color } : undefined}
        />
        <span className="truncate">{label}</span>
      </button>
      {onClear && clearLabel && color && (
        <Tooltip label={clearLabel}>
          <button
            type="button"
            onMouseDown={keepTextFocus}
            onClick={onClear}
            aria-label={clearLabel}
            className="absolute top-1/2 right-1 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
      )}
      <input
        ref={picker}
        type="color"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 size-0 opacity-0"
        value={color || '#ffff00'}
        onChange={(event) => onColor(event.target.value)}
      />
    </div>
  )
}

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === 'Enter') event.currentTarget.blur()
}

function SizeField({ size, onSize }: { size: number; onSize: (size: number) => void }) {
  const { t } = useTranslation('ui')
  const shown = String(Math.round(size * 10) / 10)
  const step = (by: number) => onSize(Math.min(1000, Math.max(1, Math.round(size) + by)))
  return (
    <div className="flex shrink-0 items-end gap-0.5" onMouseDown={(event) => (event.target as Element).closest('button') && keepTextFocus(event)}>
      <IconButton icon={Minus} label={t('textControls.smaller')} size="sm" className="h-(--control-height) w-6 border-transparent bg-transparent shadow-none" disabled={size <= 1} onClick={() => step(-1)} />
      <SizeInput shown={shown} size={size} onSize={onSize} />
      <IconButton icon={Plus} label={t('textControls.bigger')} size="sm" className="h-(--control-height) w-6 border-transparent bg-transparent shadow-none" onClick={() => step(1)} />
    </div>
  )
}

function SizeInput({ shown, size, onSize }: { shown: string; size: number; onSize: (size: number) => void }) {
  const { t } = useTranslation('ui')
  return (
    <TextField
      key={shown}
      label={t('textControls.fontSize')}
      hideLabel
      suffix={UNIT_PT}
      inputMode="decimal"
      defaultValue={shown}
      className="w-16 shrink-0"
      onKeyDown={(event) => {
        blurOnEnter(event)
        const step = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0
        if (!step) return
        event.preventDefault()
        const next = Math.max(1, Math.round((parseNumber(event.currentTarget.value) || size) + step))
        event.currentTarget.value = String(next)
        onSize(next)
      }}
      onBlur={(event) => {
        const typed = parseNumber(event.target.value)
        if (typed !== null && typed > 0 && event.target.value !== shown) onSize(Math.min(typed, 1000))
        else event.target.value = shown
      }}
    />
  )
}

const withCurrent = (options: { value: string; label: string }[], current: number) =>
  options.some((option) => Number(option.value) === current) ? options : [...options, { value: String(current), label: String(current) }]

function Row({ id, label, icon: Icon, children }: { id: string; label: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <>
      <span data-prop-label={id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {Icon && <Icon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
        {label}
      </span>
      <div data-prop-row={id} className="flex min-w-0 items-center gap-1.5">{children}</div>
    </>
  )
}

function SymbolButton({ symbol, name, onSymbol }: { symbol: string; name: string; onSymbol: (symbol: string) => void }) {
  const { t } = useTranslation('ui')
  return (
    <Tooltip label={name}>
      <button
        type="button"
        aria-label={t('textControls.insert', { name })}
        onClick={() => onSymbol(symbol)}
        className="grid h-7 place-items-center rounded-md border border-input-border bg-input text-[0.9375rem] transition-colors duration-(--duration-instant) hover:bg-muted"
      >
        {symbol}
      </button>
    </Tooltip>
  )
}

function inkOn(color: string): string {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16) / 255)
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.55 ? '#18181b' : '#ffffff'
}

function TextControlsRows({ value, fonts, weights, onChange, onPreview, onSymbol, usedColors, className }: TextControlsProps) {
  const { t } = useTranslation('ui')
  const script = (pressed: Exclude<TextScript, 'none'>) => onChange({ script: value.script === pressed ? 'none' : pressed })
  const moreOn = value.strikethrough || value.script !== 'none'
  const expanded = useExpandedControls()
  return (
    <div className={cn('grid grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-x-13 gap-y-1.5 px-3 py-3', className)}>
      <Row id="Font" label={t('textControls.font')}>
        <FontPicker fonts={fonts} value={value.font} onValueChange={(font) => onChange({ font })} onPreview={(font) => onPreview?.(font === null ? null : { font })} className="flex-1" />
      </Row>
      <Row id="Weight" label={t('textControls.weight.label')}>
        {expanded ? (
          <div role="radiogroup" aria-label={t('textControls.weight.label')} className="grid min-w-0 flex-1 basis-full grid-cols-5 gap-1">
            {weights.map((weight) => (
              <button
                key={weight}
                type="button"
                role="radio"
                aria-checked={value.weight === weight}
                onClick={() => onChange({ weight })}
                style={{ fontWeight: weight }}
                className={cn(
                  'h-9 min-w-0 truncate rounded-md px-1 text-xs ring-1 ring-border-strong ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  value.weight === weight && 'bg-primary-subtle text-primary-subtle-foreground ring-2 ring-primary',
                )}
              >
                {weightName(t, weight)}
              </button>
            ))}
          </div>
        ) : (
          <Select
            label={t('textControls.weight.label')}
            hideLabel
            className="min-w-0 flex-1"
            value={String(value.weight)}
            options={weights.map((weight) => ({ value: String(weight), label: weightName(t, weight), style: { fontWeight: weight } }))}
            onValueChange={(weight) => onChange({ weight: Number(weight) })}
            onPreview={(weight) => onPreview?.(weight === null ? null : { weight: Number(weight) })}
          />
        )}
        {!expanded && <SizeInput shown={String(Math.round(value.size * 10) / 10)} size={value.size} onSize={(size) => onChange({ size })} />}
      </Row>
      <Row id="Style" label={t('textControls.style')}>
        <Strip label={t('textControls.textStyle')} className="min-w-0 flex-1 gap-1.5 border-0 p-0">
          <StripButton icon={Bold} label={t('textControls.bold')} outlined shortcut={KEYS.bold} pressed={value.bold} onClick={() => onChange({ bold: !value.bold })} />
          <StripButton icon={Italic} label={t('textControls.italic')} outlined shortcut={KEYS.italic} pressed={value.italic} onClick={() => onChange({ italic: !value.italic })} />
          <StripButton icon={Underline} label={t('textControls.underline')} outlined shortcut={KEYS.underline} pressed={value.underline} onClick={() => onChange({ underline: !value.underline })} />
          {expanded ? (
            <>
              <StripButton icon={Strikethrough} label={t('textControls.strikethrough')} outlined pressed={value.strikethrough} onClick={() => onChange({ strikethrough: !value.strikethrough })} />
              <StripButton icon={Subscript} label={t('textControls.subscript')} outlined pressed={value.script === 'sub'} onClick={() => script('sub')} />
              <StripButton icon={Superscript} label={t('textControls.superscript')} outlined pressed={value.script === 'super'} onClick={() => script('super')} />
            </>
          ) : (
          <DropdownMenu
            side="right"
            align="center"
            sections={[
              {
                label: t('textControls.moreTextStyles'),
                showLabel: true,
                layout: 'tiles',
                actions: [
                  { label: t('textControls.strikethrough'), icon: Strikethrough, checked: value.strikethrough, onClick: () => onChange({ strikethrough: !value.strikethrough }) },
                  { label: t('textControls.subscript'), icon: Subscript, shortcut: KEYS.sub, checked: value.script === 'sub', onClick: () => script('sub') },
                  { label: t('textControls.superscript'), icon: Superscript, shortcut: KEYS.super, checked: value.script === 'super', onClick: () => script('super') },
                ],
              },
            ]}
            trigger={<IconButton icon={Ellipsis} label={t('textControls.moreTextStyles')} pressed={moreOn} className="h-7 w-auto flex-1 shadow-none" />}
          />
          )}
        </Strip>
      </Row>
      {expanded && (
        <Row id="Font size" label={t('textControls.fontSize')}>
          <Slider look="bar" label={t('textControls.fontSize')} hideLabel value={Math.min(Math.max(value.size, 4), 72)} min={4} max={72} step={0.5} unit={UNIT_PT} onValueChange={(size) => onChange({ size })} className="min-w-0 flex-1" />
        </Row>
      )}
      <Row id="Color" label={t('textControls.color')}>
        <ColorInput label={t('textControls.textColor')} value={value.color} onChange={(color) => color && onChange({ color })} used={usedColors} className="min-w-0 flex-1" />
        {!expanded && (
        <ColorMenu
          label={t('textControls.highlight')}
          side="right"
          align="start"
          alignOffset={highlightOffset}
          noneLabel={t('textControls.noHighlight')}
          value={value.highlight || undefined}
          onChange={(highlight) => onChange({ highlight: highlight ?? '' })}
          used={usedColors}
          trigger={
            <button
              type="button"
              aria-label={t('textControls.highlightColors')}
              title={t('textControls.highlightValue', { color: value.highlight || t('textControls.none') })}
              className="flex h-(--control-height) shrink-0 items-center gap-1 rounded-md border border-input-border bg-input pr-1 pl-1.5 transition-colors duration-(--duration-instant) hover:bg-muted data-popup-open:bg-muted"
            >
              <span
                aria-hidden="true"
                className="grid size-4 place-items-center rounded-[3px]"
                style={value.highlight ? { background: value.highlight, color: inkOn(value.highlight) } : undefined}
              >
                <Highlighter className="size-4 shrink-0" strokeWidth={1.75} />
              </span>
              <svg viewBox="0 0 24 24" className="size-3 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          }
        />
        )}
      </Row>
      {expanded && (
        <Row id="Highlight" label={t('textControls.highlight')}>
          <ColorInput label={t('textControls.highlight')} noneLabel={t('textControls.noHighlight')} value={value.highlight || undefined} onChange={(highlight) => onChange({ highlight: highlight ?? '' })} used={usedColors} className="min-w-0 flex-1" />
        </Row>
      )}
      <Row id="Align" label={t('textControls.align')}>
        <Strip label={t('textControls.alignment')} className="flex-1 border-0 bg-muted">
          {ALIGNS.map(([align, icon]) => (
            <StripButton key={align} icon={icon} label={t(`textControls.alignOption.${align}`)} pressed={value.align === align} onClick={() => onChange({ align })} />
          ))}
        </Strip>
        {!expanded && (
        <Popover title={t('textControls.spacingTitle')} side="right" align="center" divider={false} trigger={<IconButton icon={SlidersHorizontal} label={t('textControls.lineAndLetterSpacing')} />} className="w-72">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5">
            <Row id="Line spacing" label={t('textControls.lineSpacing')} icon={UnfoldVertical}>
              <Select label={t('textControls.lineSpacing')} hideLabel className="flex-1" value={String(value.lineSpacing)} options={withCurrent(lineSpacings(t), value.lineSpacing)} onValueChange={(v) => onChange({ lineSpacing: Number(v) })} />
            </Row>
            <Row id="Letter spacing" label={t('textControls.letterSpacing')} icon={UnfoldHorizontal}>
              <Select label={t('textControls.letterSpacing')} hideLabel className="flex-1" value={String(value.letterSpacing)} options={withCurrent(letterSpacings(t), value.letterSpacing)} onValueChange={(v) => onChange({ letterSpacing: Number(v) })} />
            </Row>
          </div>
        </Popover>
        )}
      </Row>
      {expanded && (
        <>
          <Row id="Line spacing" label={t('textControls.lineSpacing')}>
            <Slider look="bar" label={t('textControls.lineSpacing')} hideLabel value={Math.min(Math.max(value.lineSpacing, 0.8), 3)} min={0.8} max={3} step={0.01} onValueChange={(lineSpacing) => onChange({ lineSpacing })} className="min-w-0 flex-1" />
          </Row>
          <Row id="Letter spacing" label={t('textControls.letterSpacing')}>
            <Slider look="bar" label={t('textControls.letterSpacing')} hideLabel value={Math.min(Math.max(value.letterSpacing, -100), 400)} min={-100} max={400} step={10} onValueChange={(letterSpacing) => onChange({ letterSpacing })} className="min-w-0 flex-1" />
          </Row>
        </>
      )}
      <Row id="Symbols" label={t('textControls.symbols')}>
        {expanded ? (
          <div role="group" aria-label={t('textControls.insertASymbol')} onMouseDown={keepTextFocus} className="grid flex-1 grid-cols-8 gap-1">
            {SYMBOLS.map(([symbol, id]) => (
              <SymbolButton key={symbol} symbol={symbol} name={symbolName(t, id)} onSymbol={onSymbol} />
            ))}
          </div>
        ) : (
        <div role="group" aria-label={t('textControls.insertASymbol')} onMouseDown={keepTextFocus} className="grid flex-1 grid-cols-6 gap-1">
          {SYMBOLS.slice(0, FIRST_SYMBOLS).map(([symbol, id]) => (
            <SymbolButton key={symbol} symbol={symbol} name={symbolName(t, id)} onSymbol={onSymbol} />
          ))}
          <Popover
            title={t('textControls.symbols')}
            divider={false}
            side="right"
            align="center"
            className="w-72"
            trigger={
              <button
                type="button"
                aria-label={t('textControls.moreSymbols')}
                title={t('textControls.moreSymbols')}
                className="grid h-7 place-items-center rounded-md border border-input-border bg-input text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-muted hover:text-foreground data-popup-open:bg-muted"
              >
                <Ellipsis className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            }
          >
            <div role="group" aria-label={t('textControls.insertASymbol')} onMouseDown={keepTextFocus} className="grid grid-cols-8 gap-1">
              {SYMBOLS.map(([symbol, id]) => (
                <SymbolButton key={symbol} symbol={symbol} name={symbolName(t, id)} onSymbol={onSymbol} />
              ))}
            </div>
          </Popover>
        </div>
        )}
      </Row>
    </div>
  )
}

export function TextControls(props: TextControlsProps) {
  const { t } = useTranslation('ui')
  if (props.rows) return <TextControlsRows {...props} />
  const { value, fonts, weights, onChange, onPreview, onSymbol, className } = props
  const script = (pressed: Exclude<TextScript, 'none'>) => onChange({ script: value.script === pressed ? 'none' : pressed })
  const lineOptions = withCurrent(lineSpacings(t), value.lineSpacing)
  const letterOptions = withCurrent(letterSpacings(t), value.letterSpacing)
  return (
    <div className={cn('flex flex-col', className)}>
      <Section title={t('textControls.text')}>
        <FontPicker fonts={fonts} value={value.font} onValueChange={(font) => onChange({ font })} onPreview={(font) => onPreview?.(font === null ? null : { font })} />
        <div className="flex gap-2">
          <Select
            label={t('textControls.weight.label')}
            hideLabel
            className="flex-1"
            value={String(value.weight)}
            options={weights.map((weight) => ({ value: String(weight), label: weightName(t, weight), style: { fontWeight: weight } }))}
            onValueChange={(weight) => onChange({ weight: Number(weight) })}
            onPreview={(weight) => onPreview?.(weight === null ? null : { weight: Number(weight) })}
          />
          <SizeField size={value.size} onSize={(size) => onChange({ size })} />
        </div>
        <Strip label={t('textControls.textStyle')}>
          <StripButton icon={Bold} label={t('textControls.bold')} shortcut={KEYS.bold} pressed={value.bold} onClick={() => onChange({ bold: !value.bold })} />
          <StripButton icon={Italic} label={t('textControls.italic')} shortcut={KEYS.italic} pressed={value.italic} onClick={() => onChange({ italic: !value.italic })} />
          <StripButton icon={Underline} label={t('textControls.underline')} shortcut={KEYS.underline} pressed={value.underline} onClick={() => onChange({ underline: !value.underline })} />
          <StripButton icon={Strikethrough} label={t('textControls.strikethrough')} pressed={value.strikethrough} onClick={() => onChange({ strikethrough: !value.strikethrough })} />
          <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />
          <StripButton icon={Subscript} label={t('textControls.subscript')} shortcut={KEYS.sub} pressed={value.script === 'sub'} onClick={() => script('sub')} />
          <StripButton icon={Superscript} label={t('textControls.superscript')} shortcut={KEYS.super} pressed={value.script === 'super'} onClick={() => script('super')} />
        </Strip>
        <div className="flex gap-2">
          <ColorButton label={t('textControls.color')} color={value.color} onColor={(color) => onChange({ color })} />
          <ColorButton label={t('textControls.highlight')} color={value.highlight} onColor={(highlight) => onChange({ highlight })} onClear={() => onChange({ highlight: '' })} clearLabel={t('textControls.noHighlight')} />
        </div>
      </Section>
      <Section title={t('textControls.paragraph')}>
        <Strip label={t('textControls.alignment')} className="border-0 bg-muted">
          {ALIGNS.map(([align, icon]) => (
            <StripButton key={align} icon={icon} label={t(`textControls.alignOption.${align}`)} pressed={value.align === align} onClick={() => onChange({ align })} />
          ))}
        </Strip>
        <div className="flex gap-2">
          <Select label={t('textControls.lineSpacing')} labelPosition="above" className="flex-1" value={String(value.lineSpacing)} options={lineOptions} onValueChange={(v) => onChange({ lineSpacing: Number(v) })} />
          <Select label={t('textControls.letterSpacing')} labelPosition="above" className="flex-1" value={String(value.letterSpacing)} options={letterOptions} onValueChange={(v) => onChange({ letterSpacing: Number(v) })} />
        </div>
      </Section>
      <Section title={t('textControls.symbols')}>
        <div role="group" aria-label={t('textControls.insertASymbol')} onMouseDown={keepTextFocus} className="grid grid-cols-10 gap-0.5">
          {SYMBOLS.map(([symbol, id]) => (
            <Tooltip key={symbol} label={symbolName(t, id)}>
              <button
                type="button"
                aria-label={t('textControls.insert', { name: symbolName(t, id) })}
                onClick={() => onSymbol(symbol)}
                className="grid h-7 place-items-center rounded text-[0.9375rem] transition-colors duration-(--duration-instant) hover:bg-muted"
              >
                {symbol}
              </button>
            </Tooltip>
          ))}
        </div>
      </Section>
    </div>
  )
}
