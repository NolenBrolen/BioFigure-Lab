import { useTranslation } from '@biofigure-lab/i18n/react'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { Popover } from '@biofigure-lab/ui/components/popover/Popover'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { ChevronLeft, Ellipsis, Link2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { MmField, NumberField } from './fields'

export function PropertiesHeader({ backLabel, picture, name, onBack }: { backLabel: string; picture?: ReactNode; name: string; onBack: () => void }) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 px-2">
      <IconButton icon={ChevronLeft} label={backLabel} onClick={onBack} />
      {picture && <span className="grid size-6 shrink-0 place-items-center text-muted-foreground [&>svg]:max-h-full [&>svg]:max-w-full">{picture}</span>}
      <span className="min-w-0 truncate text-sm font-semibold">{name}</span>
    </div>
  )
}

export function PropRows({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-x-13 gap-y-1.5 px-3 py-3', className)}>{children}</div>
}

export function PropRow({ label, id, rowId = id ?? label, off = false, top = false, hideLabel = false, wide = false, children }: { label: string; id?: string; rowId?: string; off?: boolean; top?: boolean; hideLabel?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <>
      <span data-prop-label={rowId} data-wide-label={wide || undefined} className={cn('text-xs text-muted-foreground', off && 'opacity-50', top && 'self-start pt-1', wide && 'col-span-2', hideLabel && 'sr-only')}>{label}</span>
      <div data-prop-row={rowId} inert={off} aria-disabled={off || undefined} className={cn('flex min-w-0 items-center gap-1.5', wide && 'col-span-2', off && 'opacity-50')}>
        {children}
      </div>
    </>
  )
}

export function PropNote({ children }: { children: ReactNode }) {
  return <p className="col-span-2 pt-1 text-xs text-muted-foreground">{children}</p>
}

export type PickerOption<T extends string> = { id: T; name: string; picture: ReactNode }

function PickerButton<T extends string>({ option, on, onPick, named = false, wide = false }: { option: PickerOption<T>; on: boolean; onPick: (id: T) => void; named?: boolean; wide?: boolean }) {
  return (
    <button
      type="button"
      title={named ? undefined : option.name}
      aria-label={named ? undefined : option.name}
      aria-pressed={on}
      onClick={() => onPick(option.id)}
      className={cn(
        'rounded-md border transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-ring',
        named ? cn('flex min-w-0 flex-col items-center justify-center px-1 py-2', wide ? 'h-20 gap-1.5' : 'aspect-square gap-3') : 'grid aspect-square place-items-center',
        on ? 'border-primary/25 bg-primary-subtle text-primary-subtle-foreground hover:bg-primary-subtle-hover' : 'border-border-strong bg-panel text-foreground hover:bg-muted',
      )}
    >
      <span className={cn('grid place-items-center [&>svg]:size-full', named ? (wide ? 'size-7 shrink-0' : 'size-8 shrink-0') : 'size-[60%]')}>{option.picture}</span>
      {named && <span className={cn('w-full text-center text-[11px] leading-tight', wide ? 'line-clamp-2' : 'truncate', !on && 'text-muted-foreground')}>{option.name}</span>}
    </button>
  )
}

export const popupAlignOffset = ({ anchor }: { anchor: { height: number } }) => -(155 - anchor.height) / 2

export function OptionPicker<T extends string>({ title, options, rowIds, value, onPick, more = true, columns = 6 }: { title: string; options: readonly PickerOption<T>[]; rowIds: readonly T[]; value?: T; onPick: (id: T) => void; more?: boolean; columns?: number }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  if (expanded) {
    const oneRow = !more && options.length <= 4
    return (
      <div role="group" aria-label={title} className="grid flex-1 grid-cols-4 gap-2" style={oneRow ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}>
        {options.map((option) => (
          <PickerButton key={option.id} option={option} on={option.id === value} onPick={onPick} named wide={oneRow} />
        ))}
      </div>
    )
  }
  const ids = !more || value === undefined || rowIds.includes(value) ? rowIds : [...rowIds.slice(0, -1), value]
  const row = ids.flatMap((id) => options.find((option) => option.id === id) ?? [])
  return (
    <div className="grid flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {row.map((option) => (
        <PickerButton key={option.id} option={option} on={option.id === value} onPick={onPick} />
      ))}
      {more && <Popover
        title={title}
        side="right"
        align="start"
        alignOffset={popupAlignOffset}
        divider={false}
        className="w-auto"
        trigger={
          <button
            type="button"
            aria-label={t('pane.moreTitle', { title: title.toLowerCase() })}
            title={t('pane.moreTitle', { title: title.toLowerCase() })}
            className="grid aspect-square place-items-center rounded-md border border-input-border text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Ellipsis className="size-4" aria-hidden="true" />
          </button>
        }
      >
        <div className="grid grid-cols-[repeat(3,92px)] gap-2.5">
          {options.map((option) => (
            <PickerButton key={option.id} option={option} on={option.id === value} onPick={onPick} named />
          ))}
        </div>
      </Popover>}
    </div>
  )
}

export type SizeChange = { width?: number; height?: number }

export function SizeRow({ width, height, onResize }: { width: number; height: number; onResize: (change: SizeChange, keepProportions: boolean) => void }) {
  const { t } = useTranslation('properties')
  const [keep, setKeep] = useState(true)
  return (
    <PropRow id="Size (mm)" label={t('pane.sizeMm')}>
      <MmField label={t('pane.width')} prefix={t('pane.widthShort')} hideUnit px={width} onCommit={(next) => onResize({ width: next }, keep)} className="min-w-0 flex-1" />
      <IconButton icon={Link2} label={keep ? t('pane.keepProportionsOn') : t('pane.keepProportionsOff')} pressed={keep} onClick={() => setKeep(!keep)} />
      <MmField label={t('pane.height')} prefix={t('pane.heightShort')} hideUnit px={height} onCommit={(next) => onResize({ height: next }, keep)} className="min-w-0 flex-1" />
    </PropRow>
  )
}

export function NumberOrSlider({ label, showLabel = false, value, suffix, min = 0, max, sliderMax = max, prefix, onCommit, className }: { label: string; showLabel?: boolean; value: number; suffix?: string; min?: number; max: number; sliderMax?: number; prefix?: ReactNode; onCommit: (value: number) => void; className?: string }) {
  const expanded = useExpandedControls()
  if (expanded) return <Slider look="bar" label={label} hideLabel={!showLabel} value={Math.min(Math.round(value), sliderMax)} min={min} max={sliderMax} unit={suffix} onValueChange={onCommit} className="min-w-0 flex-1" />
  return <NumberField label={label} prefix={prefix} value={value} suffix={suffix} min={min} max={max} onCommit={onCommit} className={className} />
}

export function OpacityRow({ opacity, onChange, off }: { opacity: number | undefined; onChange: (opacity: number) => void; off?: boolean }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  return (
    <PropRow id="Opacity" label={t('pane.opacity')} off={off}>
      {expanded ? (
        <Slider look="bar" label={t('pane.opacity')} hideLabel value={Math.round((opacity ?? 1) * 100)} min={0} max={100} unit="%" onValueChange={(value) => onChange(value / 100)} className="min-w-0 flex-1" />
      ) : (
      <NumberField label={t('pane.opacity')} value={opacity === undefined ? undefined : Math.round(opacity * 100)} suffix="%" min={0} max={100} onCommit={(value) => onChange(value / 100)} className="w-[4.5rem]" />
      )}
    </PropRow>
  )
}
