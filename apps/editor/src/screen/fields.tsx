import { parseNumber } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ChartTextField, type ScriptText } from '@biofigure-lab/ui/components/chart-text-field/ChartTextField'
import { TextField } from '@biofigure-lab/ui/components/text-field/TextField'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react'

import { limitLines, lineCount } from '../editor/label-lines'
import { formatMm, mmToPx } from '../editor/units'

export const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === 'Enter') event.currentTarget.blur()
}

export function MmField({ label, showLabel, prefix, px, onCommit, className, hideUnit = false }: { label: string; showLabel?: boolean; prefix?: string; px: number; onCommit: (px: number) => void; className?: string; hideUnit?: boolean }) {
  const { t } = useTranslation('properties')
  const shown = formatMm(px)
  return (
    <TextField
      key={shown}
      label={label}
      hideLabel={!showLabel}
      prefix={prefix}
      suffix={hideUnit ? undefined : t('fields.mm')}
      inputMode="decimal"
      defaultValue={shown}
      className={className}
      onKeyDown={blurOnEnter}
      onBlur={(event) => {
        const mm = parseNumber(event.target.value)
        const typed = event.target.value
        event.target.value = shown
        if (mm !== null && typed !== shown) onCommit(mmToPx(mm))
      }}
    />
  )
}

type NumberFieldProps = {
  label: string
  showLabel?: boolean
  value: number | undefined
  prefix?: ReactNode
  suffix?: string
  min: number
  max: number
  onCommit: (value: number) => void
  dense?: boolean
  className?: string
  format?: (value: number) => string
}

const oneDecimal = (value: number) => String(Math.round(value * 10) / 10)

export function NumberField({ label, showLabel, value, prefix, suffix, min, max, onCommit, dense, className, format = oneDecimal }: NumberFieldProps) {
  const { t } = useTranslation('properties')
  const shown = value === undefined ? '' : format(value)
  return (
    <TextField
      key={shown}
      label={label}
      hideLabel={!showLabel}
      placeholder={value === undefined ? t('fields.mixed') : undefined}
      prefix={prefix}
      suffix={value === undefined ? undefined : suffix}
      dense={dense}
      inputMode="decimal"
      defaultValue={shown}
      className={className}
      onKeyDown={blurOnEnter}
      onBlur={(event) => {
        const next = parseNumber(event.target.value)
        const changed = next !== null && event.target.value !== shown
        event.target.value = shown
        if (changed) onCommit(Math.min(max, Math.max(min, next)))
      }}
    />
  )
}

export type LiveFieldProps = {
  label: string
  value: string
  placeholder?: string
  onType: (text: string) => void
  onDone: () => void
}

export function useTyped(value: string) {
  const [text, setText] = useState(value)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(value)
  }, [value, focused])
  return { text, setText, focused, setFocused }
}

export function LiveTextArea({ label, value, placeholder, onType, onDone, rows = 2, maxLines, enterIsNewLine = false, className }: LiveFieldProps & { rows?: number; maxLines?: number; enterIsNewLine?: boolean; className?: string }) {
  const { text, setText, setFocused } = useTyped(value)
  const expanded = useExpandedControls()
  return (
    <textarea
      aria-label={label}
      value={text}
      placeholder={placeholder}
      rows={rows}
      onFocus={() => setFocused(true)}
      onChange={(event) => {
        const next = maxLines ? limitLines(event.target.value, maxLines) : event.target.value
        setText(next)
        onType(next)
      }}
      onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key !== 'Enter') return
        if (enterIsNewLine ? event.ctrlKey || event.metaKey : !event.shiftKey) {
          event.preventDefault()
          event.currentTarget.blur()
          return
        }
        const { value: typed, selectionStart, selectionEnd } = event.currentTarget
        if (maxLines && lineCount(typed.slice(0, selectionStart) + typed.slice(selectionEnd)) >= maxLines) event.preventDefault()
      }}
      onBlur={() => {
        setFocused(false)
        onDone()
      }}
      className={cn('rounded-md border border-input-border bg-input text-sm outline-none hover:border-input-border-hover focus-visible:ring-2 focus-visible:ring-ring', enterIsNewLine ? 'resize-none overflow-y-auto' : 'resize-y', expanded ? 'w-full px-3 py-2' : 'px-2 py-1', className)}
    />
  )
}

export function LiveTextField({ label, value, placeholder, onType, onDone, className }: LiveFieldProps & { className?: string }) {
  const { text, setText, setFocused } = useTyped(value)
  return (
    <TextField
      label={label}
      hideLabel
      value={text}
      placeholder={placeholder}
      className={className}
      onFocus={() => setFocused(true)}
      onChange={(event) => {
        setText(event.target.value)
        onType(event.target.value)
      }}
      onKeyDown={blurOnEnter}
      onBlur={() => {
        setFocused(false)
        onDone()
      }}
    />
  )
}

export function LiveScriptField({ label, value, placeholder, onType, onDone, className, multiline, rows }: { label: string; value: ScriptText; placeholder?: string; onType: (value: ScriptText) => void; onDone?: () => void; className?: string; multiline?: boolean; rows?: number }) {
  return <ChartTextField label={label} value={value} placeholder={placeholder} onChange={onType} onDone={onDone} className={className} multiline={multiline} rows={rows} />
}
