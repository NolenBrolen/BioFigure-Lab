import { Field } from '@base-ui/react/field'
import type { ReactNode, Ref } from 'react'

import { cn } from '../../lib/cn'
import { inputBoxClass } from '../text-field/TextField'

export type TextAreaProps = {
  label: string
  /** A help line under the box. */
  description?: ReactNode
  /** An error message. Marks the box as invalid. */
  error?: string
  /** Draws the error in the gap under the field, so nothing moves when it appears. Needs 16 px of space below, and no `description`. */
  errorInGap?: boolean
  placeholder?: string
  /** How many lines tall it starts. Default 3. */
  rows?: number
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  name?: string
  disabled?: boolean
  /** The box itself, for putting the cursor in it from outside. */
  inputRef?: Ref<HTMLTextAreaElement>
  className?: string
}

export function TextArea({ label, description, error, errorInGap, placeholder, rows = 3, value, defaultValue, onValueChange, name, disabled, inputRef, className }: TextAreaProps) {
  return (
    <Field.Root invalid={Boolean(error)} disabled={disabled} name={name} className={cn('group/field relative flex min-w-0 flex-col gap-1', className)}>
      <Field.Label className="text-xs font-medium text-foreground group-data-disabled/field:opacity-50">{label}</Field.Label>
      <Field.Control
        ref={inputRef}
        render={<textarea rows={rows} />}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        onValueChange={(next) => onValueChange?.(next)}
        className={cn(
          inputBoxClass,
          'block h-auto resize-none cursor-text py-1.5 leading-5 text-foreground outline-none placeholder:text-muted-foreground',
          'group-data-invalid/field:border-destructive',
          'group-data-disabled/field:pointer-events-none group-data-disabled/field:opacity-50',
        )}
      />
      {description && !error && <Field.Description className="text-xs text-muted-foreground">{description}</Field.Description>}
      {error && (
        <Field.Error match className={cn('text-xs text-destructive-text', errorInGap && 'absolute inset-x-0 top-full')}>
          {error}
        </Field.Error>
      )}
    </Field.Root>
  )
}
