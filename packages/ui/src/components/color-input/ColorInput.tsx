import { useTranslation } from '@biofigure-lab/i18n/react'
import { Ban, ChevronLeft, Pipette, Plus } from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import { useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '../../lib/cn'
import { useExpandedControls } from '../../lib/expanded-controls'
import { useSheetTitleEnd } from '../../lib/sheet-title'
import { Popover, type PopoverProps } from '../popover/Popover'
import { inputBoxClass } from '../text-field/TextField'
import { Tooltip } from '../tooltip/Tooltip'

export const PALETTE: readonly string[] = [
  ...['#f4f4f5', '#d1e6f1', '#e1f2fb', '#d1eee6', '#fcfadd', '#fbeed1', '#f7e2d1', '#f6e7ef', '#dad7ea'],
  ...['#d4d4d8', '#80b8d8', '#abdaf4', '#80ceb9', '#f8f2a0', '#f2cf80', '#eaae80', '#e6bcd3', '#9990c3'],
  ...['#71717a', '#0072b2', '#56b4e9', '#009e73', '#f0e442', '#e69f00', '#d55e00', '#cc79a7', '#332288'],
  ...['#18181b', '#003959', '#2b5a74', '#004f3a', '#787221', '#735000', '#6a2f00', '#663c54', '#1a1144'],
]

const MIXED_SWATCH = 'bg-[conic-gradient(#0072b2_25%,#f0e442_0_50%,#d55e00_0_75%,#009e73_0)]'

export function readHex(text: string): string | undefined {
  const value = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(value)) return `#${value}`
  if (/^[0-9a-f]{3}$/.test(value)) return `#${[...value].map((digit) => digit + digit).join('')}`
  return undefined
}

type EyeDropperWindow = Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }

export function undimColor(hex: string, dim: number): string {
  if (!(dim > 0 && dim < 1)) return hex
  const channels = [1, 3, 5].map((at) => Math.min(255, Math.round(Number.parseInt(hex.slice(at, at + 2), 16) / dim)))
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

function currentPageDim(): number {
  const root = document.documentElement
  const theme = root.dataset.theme
  const dark = theme === 'dark' || (theme !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true)
  if (!dark) return 1
  const dim = Number.parseFloat(getComputedStyle(root).getPropertyValue('--page-dim'))
  return Number.isFinite(dim) ? dim : 1
}

async function pickFromScreen(EyeDropper: NonNullable<EyeDropperWindow['EyeDropper']>): Promise<string> {
  const picked = (await new EyeDropper().open()).sRGBHex
  return undimColor(picked, currentPageDim())
}

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === 'Enter') event.currentTarget.blur()
}

type HexInputProps = {
  label: string
  value?: string
  mixed?: boolean
  onChange: (color: string | null) => void
  allowNone: boolean
  className?: string
  disabled?: boolean
}

function HexInput({ label, value, mixed, onChange, allowNone, className, disabled }: HexInputProps) {
  const { t } = useTranslation('ui')
  const shown = mixed ? '' : (value?.slice(1).toUpperCase() ?? '')
  return (
    <input
      key={mixed ? 'mixed' : shown}
      aria-label={label}
      defaultValue={shown}
      placeholder={mixed ? t('colorInput.mixed') : t('colorInput.none')}
      disabled={disabled}
      spellCheck={false}
      onKeyDown={blurOnEnter}
      onBlur={(event) => {
        const typed = event.target.value.trim().toLowerCase()
        if (typed === shown.toLowerCase()) return
        const next = readHex(typed)
        if (next && next !== value) onChange(next)
        else if (allowNone && (typed === '' || typed === 'none') && (mixed || value)) onChange(null)
        else event.target.value = shown
      }}
      className={cn('h-full w-full min-w-0 bg-transparent text-sm text-foreground tabular-nums uppercase outline-none placeholder:text-muted-foreground placeholder:normal-case', className)}
    />
  )
}

function Swatch({ color, picked, onPick }: { color: string; picked: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-label={color.toUpperCase()}
      aria-pressed={picked}
      onClick={onPick}
      style={{ background: color }}
      className={cn(
        'aspect-square w-full rounded-[4px] border border-border-strong',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
        picked && 'ring-2 ring-primary ring-offset-2 ring-offset-popover',
      )}
    />
  )
}

type SwatchPanelProps = {
  label: string
  value?: string
  mixed?: boolean
  onChange: (color: string | null) => void
  noneLabel?: string
  used?: () => readonly string[]
}

function SwatchPanel({ label, value, mixed, onChange, noneLabel, used, aside, end, inline = false }: SwatchPanelProps & { aside?: ReactNode; end?: ReactNode; inline?: boolean }) {
  const { t } = useTranslation('ui')
  const [inFigure] = useState(() => used?.().slice(0, 8) ?? [])
  const picker = useRef<HTMLInputElement>(null)
  const [custom, setCustom] = useState(false)
  const eyeDropper = (window as EyeDropperWindow).EyeDropper
  const panel = useRef<HTMLDivElement>(null)
  const titleEnd = useSheetTitleEnd(panel)
  const none = noneLabel && (
    <PanelButton label={noneLabel} pressed={!value && !mixed} onClick={() => onChange(null)}>
      <Ban className="size-4" strokeWidth={1.75} aria-hidden="true" />
    </PanelButton>
  )
  const hexRow = (
    <div className="flex items-center gap-1">
        <div className={cn(inputBoxClass, 'flex-1')}>
          <span aria-hidden="true" className={cn('size-4 shrink-0 rounded-sm border border-border-strong', mixed && MIXED_SWATCH)} style={value ? { background: value } : undefined} />
          <HexInput label={t('colorInput.hexCode', { label })} value={value} mixed={mixed} allowNone={noneLabel !== undefined} onChange={onChange} />
        </div>
        {eyeDropper && (
          <PanelButton
            label={t('colorInput.pickFromScreen')}
            onClick={() => {
              pickFromScreen(eyeDropper)
                .then((picked) => onChange(readHex(picked) ?? picked))
                .catch(() => undefined)
            }}
          >
            <Pipette className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </PanelButton>
        )}
        {!inline && none}
        {!inline && aside}
      </div>
  )
  const swatches = (name: string, colors: readonly string[], titled = true, extra?: ReactNode) => (
    <div role="group" aria-label={name} className="flex flex-col gap-1">
      {titled && <span className="text-xs text-muted-foreground">{name}</span>}
      <div className="grid grid-cols-9 gap-1">
        {colors.map((color) => (
          <Swatch key={color} color={color} picked={color === value} onPick={() => onChange(color)} />
        ))}
        {extra}
      </div>
    </div>
  )
  const anyColor = (
    <span className="relative grid">
      <Tooltip label={t('colorInput.anyColor')}>
        <button
          type="button"
          aria-label={t('colorInput.anyColor')}
          onClick={() => (inline ? setCustom(true) : picker.current?.click())}
          className="grid aspect-square w-full place-items-center rounded-[4px] border border-dashed text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
        >
          <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </Tooltip>
      <input
        ref={picker}
        type="color"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 size-0 opacity-0"
        value={value ?? '#000000'}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  )
  if (inline && custom) {
    return (
      <div role="group" aria-label={t('colorInput.anyColor')} className="flex flex-col gap-3">
        <button type="button" onClick={() => setCustom(false)} className="-ml-1 flex h-8 items-center gap-1 self-start rounded-md pr-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
          <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          {t('colorInput.swatches')}
        </button>
        <HexColorPicker
          color={value ?? '#000000'}
          onChange={onChange}
          aria-label={t('colorInput.anyColorOf', { label })}
          className="any-color"
        />
        {hexRow}
      </div>
    )
  }
  return (
    <div ref={panel} className="flex flex-col gap-2">
      {inline && titleEnd && none && createPortal(none, titleEnd)}
      {inline ? ((titleEnd ? undefined : none) || aside || end) && <div className="flex items-end justify-end gap-1">{aside}{!titleEnd && none}{end}</div> : hexRow}
      {inline && swatches(t('colorInput.palette'), PALETTE, false, used ? undefined : anyColor)}
      {(used || !inline) && swatches(t('colorInput.inFigure'), inFigure, true, anyColor)}
      {!inline && swatches(t('colorInput.palette'), PALETTE)}
    </div>
  )
}

function PanelButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
        className={cn(
          'grid size-(--control-height) shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-muted hover:text-foreground',
          pressed && 'bg-primary-subtle text-primary-subtle-foreground',
        )}
      >
        {children}
      </button>
    </Tooltip>
  )
}

export function ColorSwatches(props: SwatchPanelProps) {
  return <SwatchPanel {...props} />
}

export type ColorMenuProps = SwatchPanelProps & { trigger: ReactElement; side?: 'bottom' | 'right'; align?: 'start' | 'center'; alignOffset?: PopoverProps['alignOffset'] }

export function ColorMenu({ trigger, side, align, alignOffset, ...panel }: ColorMenuProps) {
  return (
    <Popover title={panel.label} trigger={trigger} side={side} align={align} alignOffset={alignOffset} className="w-64">
      <SwatchPanel {...panel} />
    </Popover>
  )
}

export type ColorLook = 'fill' | 'outline' | 'swatch'

function Preview({ look, color, mixed }: { look: ColorLook; color?: string; mixed?: boolean }) {
  if (mixed) return <span aria-hidden="true" data-mixed="" className={cn('size-4 rounded-sm border border-border-strong', MIXED_SWATCH)} />
  const none = !color
  if (look === 'swatch') {
    return (
      <span
        className={cn('size-4 rounded-sm border border-border-strong', none && 'bg-[linear-gradient(135deg,transparent_44%,var(--destructive)_44%,var(--destructive)_56%,transparent_56%)]')}
        style={color ? { background: color } : undefined}
      />
    )
  }
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      {look === 'fill' ? (
        <rect x="2" y="4" width="20" height="16" rx="4" fill={color ?? 'none'} className="stroke-input-border" strokeWidth="1" strokeDasharray={none ? '2 2' : undefined} />
      ) : (
        <rect x="3.5" y="5.5" width="17" height="13" rx="3" fill="none" stroke={color ?? 'currentColor'} strokeWidth="3" strokeDasharray={none ? '2 2' : undefined} />
      )}
    </svg>
  )
}

export type ColorInputProps = SwatchPanelProps & {
  /** A control that belongs with the color, e.g. the outline's width: after the field, or in the swatches' top row when they show inline. */
  aside?: ReactNode
  /** A control after the field, e.g. "Original colors"; beside the hex code when the swatches show inline. */
  end?: ReactNode
  look?: ColorLook
  disabled?: boolean
  className?: string
}

export function ColorInput({ look = 'swatch', disabled, className, aside, end, ...panel }: ColorInputProps) {
  const { t } = useTranslation('ui')
  const inline = useExpandedControls()
  if (inline) {
    return (
      <div className={cn('w-full min-w-0 shrink-0 basis-full', disabled && 'pointer-events-none opacity-50')}>
        <SwatchPanel {...panel} aside={aside} end={end} inline />
      </div>
    )
  }
  return (
    <>
      <div className={cn(inputBoxClass, 'gap-0 pl-0', disabled && 'pointer-events-none opacity-50', className)}>
        <ColorMenu
          {...panel}
          trigger={
            <button
              type="button"
              disabled={disabled}
              aria-label={t('colorInput.colorsOf', { label: panel.label })}
              aria-description={panel.mixed ? t('colorInput.mixedColors') : undefined}
              className="flex h-full shrink-0 items-center gap-0.5 rounded-l-[5px] border-r pr-1 pl-1.5 text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-muted data-popup-open:bg-muted"
            >
              <Preview look={look} color={panel.value} mixed={panel.mixed} />
              <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          }
        />
        <HexInput label={panel.label} value={panel.value} mixed={panel.mixed} allowNone={panel.noneLabel !== undefined} onChange={panel.onChange} disabled={disabled} className="pl-2" />
      </div>
      {aside}
      {end}
    </>
  )
}
