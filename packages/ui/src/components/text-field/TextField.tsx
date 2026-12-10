import { Field } from '@base-ui/react/field'
import { useRef, type MouseEvent, type ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { numberText } from '../../lib/number-text'
import { useExpandedControls } from '../../lib/expanded-controls'

/** The outlined box around an input. The search field uses it too, so the two always match. */
export const inputBoxClass = cn(
  'flex h-(--control-height) min-w-0 cursor-text items-center gap-1.5 rounded-md border border-input-border bg-input px-2 text-sm',
  'transition-[border-color,box-shadow] duration-(--duration-instant) hover:border-input-border-hover',
  'focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20 focus-within:hover:border-ring',
)

export type TextFieldProps = Omit<Field.Control.Props, 'className' | 'prefix' | 'size' | 'ref'> & {
  label: string
  hideLabel?: boolean
  /** A help line under the field. */
  description?: ReactNode
  /** An error message. Marks the field as invalid. */
  error?: string
  /** Draws the error in the gap under the field, so nothing moves when it appears. Needs 16 px of space below, and no `description`. */
  errorInGap?: boolean
  /** Shown before the value, e.g. "X" or an icon. */
  prefix?: ReactNode
  /** Shown after the value, e.g. "mm". */
  suffix?: ReactNode
  /** Less room inside the box, for several narrow fields in a row (like R, G and B). */
  dense?: boolean
  /** A number field (`inputMode="decimal"`) that also takes powers of ten, like 1e-3. */
  exponent?: boolean
  className?: string
}

function keepNumber(input: HTMLInputElement, exponent: boolean): void {
  const typed = input.value
  const kept = numberText(typed, exponent)
  if (kept === typed) return
  const caret = numberText(typed.slice(0, input.selectionStart ?? typed.length), exponent).length
  input.value = kept
  input.setSelectionRange(caret, caret)
}

export function TextField({ label, hideLabel, description, error, errorInGap, prefix, suffix, dense = false, exponent = false, className, disabled, onChange, ...inputProps }: TextFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const tall = useExpandedControls()

  const focusInput = (event: MouseEvent) => {
    if (event.target instanceof HTMLInputElement || (event.target as Element).closest('button, label')) return
    event.preventDefault()
    input.current?.focus()
  }

  return (
    <Field.Root invalid={Boolean(error)} disabled={disabled} className={cn('group/field relative flex min-w-0 flex-col gap-1', className)}>
      <Field.Label
        className={cn(hideLabel ? 'sr-only' : 'text-xs font-medium text-foreground', 'group-data-disabled/field:opacity-50')}
      >
        {label}
      </Field.Label>
      <div
        onMouseDown={focusInput}
        className={cn(
          inputBoxClass,
          dense && 'gap-1 px-1.5',
          tall && 'h-11 px-3',
          'group-data-invalid/field:border-destructive',
          'group-data-disabled/field:pointer-events-none group-data-disabled/field:opacity-50',
        )}
      >
        {prefix && <span className="flex shrink-0 text-muted-foreground [&_svg]:size-3.5">{prefix}</span>}
        <Field.Control
          ref={input}
          className="h-full w-full min-w-0 bg-transparent text-foreground tabular-nums outline-none placeholder:text-muted-foreground"
          {...inputProps}
          onChange={(event) => {
            if (inputProps.inputMode === 'decimal') keepNumber(event.target, exponent)
            onChange?.(event)
          }}
        />
        {suffix && <span className="shrink-0 text-muted-foreground">{suffix}</span>}
      </div>
      {description && !error && <Field.Description className="text-xs text-muted-foreground">{description}</Field.Description>}
      {error && (
        <Field.Error match className={cn('text-xs text-destructive-text', errorInGap && 'absolute inset-x-0 top-full')}>
          {error}
        </Field.Error>
      )}
    </Field.Root>
  )
}
