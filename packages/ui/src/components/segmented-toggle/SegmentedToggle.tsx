import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import type { ComponentType, ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { Tooltip } from '../tooltip/Tooltip'

/** A Lucide icon, or any small picture component that takes the same few props. */
export type SegmentedToggleIcon = ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: 'true' }>

export type SegmentedToggleOption<T extends string> = {
  value: T
  /** Give each option an icon or a picture. */
  icon?: SegmentedToggleIcon
  /** A small picture in place of the icon (an <img>), shown 20 px square. */
  picture?: ReactNode
  /** What picking this option does, e.g. "Show as list". Read by screen readers and shown as the tooltip. */
  label: string
  /** Why this option can't be picked right now. It is faded, a click does nothing, and the tooltip shows this instead of the label. */
  unavailable?: string
}

export type SegmentedToggleProps<T extends string> = {
  options: readonly SegmentedToggleOption<T>[]
  value: T
  onValueChange: (value: T) => void
  /** The group's name for screen readers, e.g. "View". */
  label: string
  /** Show each option's label next to its icon, e.g. Grow / Wrap / Shrink. Without it the label is only the tooltip. */
  showLabels?: boolean
  /** Taller, with each label under its icon (implies showLabels). */
  stacked?: boolean
  className?: string
}

export function SegmentedToggle<T extends string>({ options, value, onValueChange, label, showLabels: labelsOn, stacked, className }: SegmentedToggleProps<T>) {
  const showLabels = labelsOn || stacked
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0] as T | undefined
        if (picked !== undefined && !options.find((option) => option.value === picked)?.unavailable) onValueChange(picked)
      }}
      className={cn('relative inline-grid', stacked ? 'h-11' : 'h-(--control-height)', 'auto-cols-fr grid-flow-col rounded-md bg-muted p-0.5', className)}
    >
      <span
        aria-hidden="true"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
        className={cn(
          'absolute inset-y-0.5 left-0.5 rounded-[5px]',
          'bg-panel shadow-[0_1px_3px_var(--shadow-color),0_0_0_1px_var(--border)] dark:bg-border-strong',
          'transition-transform duration-150 ease-out motion-reduce:transition-none',
        )}
      />
      {options.map(({ value: optionValue, icon: Icon, picture, label: optionLabel, unavailable }) => (
        <Tooltip key={optionValue} label={unavailable ?? optionLabel} disabled={showLabels && !unavailable} multiline={!!unavailable}>
          <Toggle
            value={optionValue}
            aria-label={showLabels ? undefined : optionLabel}
            aria-disabled={unavailable ? true : undefined}
            aria-description={unavailable}
            className={cn(
              'relative z-1 cursor-pointer rounded-[5px] text-muted-foreground select-none data-pressed:cursor-default',
              unavailable && 'cursor-not-allowed opacity-45 hover:text-muted-foreground',
              stacked
                ? 'flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-none'
                : showLabels
                  ? 'flex min-w-0 items-center justify-center gap-1 px-1 text-xs'
                  : 'grid min-w-7 place-items-center',
              'transition-colors duration-(--duration-instant) hover:text-foreground data-pressed:text-foreground',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
            )}
          >
            {picture !== undefined ? (
              <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center [&>*]:size-full [&>*]:object-contain">
                {picture}
              </span>
            ) : (
              Icon && <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            {showLabels && <span className="truncate">{optionLabel}</span>}
          </Toggle>
        </Tooltip>
      ))}
    </ToggleGroup>
  )
}
