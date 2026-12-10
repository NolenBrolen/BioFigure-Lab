import { parseNumber } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '../../lib/cn'
import { Button } from '../button/Button'
import { IconButton } from '../icon-button/IconButton'
import { SegmentedToggle } from '../segmented-toggle/SegmentedToggle'
import { TextField } from '../text-field/TextField'

export type ReferenceLineStyle = 'solid' | 'dashed'
export type ReferenceLine = { value: number; style: ReferenceLineStyle; label: string }

export type ReferenceLinesProps = {
  lines: readonly ReferenceLine[]
  /** The new list. `typing` is set while a label is being typed; `onTypingDone` follows when the field is left. */
  onChange: (lines: ReferenceLine[], typing?: boolean) => void
  /** Typing in a label ended, e.g. to save it as one undo step. */
  onTypingDone?: () => void
  /** Line `index` was removed by its × button (already left out of `onChange`'s list): offer Undo here. */
  onRemove?: (index: number, line: ReferenceLine) => void
  /** Where a new line starts. */
  newValue?: number
  /** Reads a typed value; null when it can't be read. Defaults to plain numbers, with a comma or a point as the decimal mark. */
  parseValue?: (text: string) => number | null
  className?: string
}

const plainNumber = parseNumber
const shown = (value: number) => String(Number(value.toPrecision(6)))

function lineIcon(dash?: string) {
  return function LineIcon({ className, strokeWidth = 2 }: { className?: string; strokeWidth?: number }) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap={dash ? 'butt' : 'round'} aria-hidden="true">
        <path d="M2 12h20" strokeDasharray={dash} />
      </svg>
    )
  }
}
const SolidLineIcon = lineIcon()
const DashedLineIcon = lineIcon('5 3')

const COLUMNS = 'grid grid-cols-[4rem_auto_minmax(0,1fr)_auto] items-center gap-1'

function ValueField({ index, value, onCommit, parse }: { index: number; value: number; onCommit: (value: number) => void; parse: (text: string) => number | null }) {
  const { t } = useTranslation('ui')
  const [text, setText] = useState(shown(value))
  useEffect(() => setText(shown(value)), [value])
  const commit = () => {
    const next = parse(text)
    if (next === null) setText(shown(value))
    else if (next !== value) onCommit(next)
  }
  return (
    <TextField
      label={t('referenceLines.valueOf', { number: index + 1 })}
      hideLabel
      dense
      inputMode="decimal"
      exponent
      value={text}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
        if (event.key === 'Escape') setText(shown(value))
      }}
      onBlur={commit}
    />
  )
}

export function ReferenceLines({ lines, onChange, onTypingDone, onRemove, newValue = 0, parseValue = plainNumber, className }: ReferenceLinesProps) {
  const { t } = useTranslation('ui')
  const list = useRef<HTMLUListElement>(null)
  const addButton = useRef<HTMLDivElement>(null)
  const [focusNext, setFocusNext] = useState<{ kind: 'value' | 'remove'; index: number } | null>(null)
  useEffect(() => {
    if (!focusNext) return
    const row = list.current?.children[focusNext.index]
    const target = (focusNext.kind === 'value' ? row?.querySelector('input') : row?.querySelector('[data-remove]')) ?? addButton.current?.querySelector('button')
    if (target instanceof HTMLElement) target.focus()
    if (target instanceof HTMLInputElement) target.select()
    setFocusNext(null)
  }, [focusNext, lines.length])

  const change = (index: number, patch: Partial<ReferenceLine>, typing?: boolean) => onChange(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)), typing)
  const remove = (index: number) => {
    const line = lines[index]
    if (!line) return
    onChange(lines.filter((_, i) => i !== index))
    onRemove?.(index, line)
    setFocusNext({ kind: 'remove', index: Math.min(index, lines.length - 2) })
  }
  const add = () => {
    onChange([...lines, { value: newValue, style: 'dashed', label: '' }])
    setFocusNext({ kind: 'value', index: lines.length })
  }

  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-1', className)}>
      {lines.length > 0 && (
        <>
          <div aria-hidden="true" className={cn(COLUMNS, 'px-0.5 text-[11px] text-muted-foreground')}>
            <span>{t('referenceLines.at')}</span>
            <span className="w-[3.75rem]">{t('referenceLines.line')}</span>
            <span>{t('referenceLines.label')}</span>
            <span className="w-6" />
          </div>
          <ul ref={list} aria-label={t('referenceLines.list')} className="flex flex-col gap-1">
            {lines.map((line, i) => (
              <li key={i} className={COLUMNS}>
                <ValueField index={i} value={line.value} parse={parseValue} onCommit={(value) => change(i, { value })} />
                <SegmentedToggle
                  label={t('referenceLines.styleOf', { number: i + 1 })}
                  value={line.style}
                  options={[
                    { value: 'solid', label: t('referenceLines.solid'), icon: SolidLineIcon },
                    { value: 'dashed', label: t('referenceLines.dashed'), icon: DashedLineIcon },
                  ]}
                  onValueChange={(style) => change(i, { style })}
                />
                <TextField
                  label={t('referenceLines.labelOf', { number: i + 1 })}
                  hideLabel
                  dense
                  placeholder={t('referenceLines.none')}
                  value={line.label}
                  onChange={(event) => change(i, { label: event.target.value }, true)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                  }}
                  onBlur={() => onTypingDone?.()}
                />
                <IconButton data-remove icon={X} size="sm" label={t('referenceLines.remove', { number: i + 1, value: shown(line.value) })} onClick={() => remove(i)} />
              </li>
            ))}
          </ul>
        </>
      )}
      <div ref={addButton} className="self-start">
        <Button variant="secondary" size="sm" onClick={add}>
          <Plus aria-hidden="true" /> {t('referenceLines.add')}
        </Button>
      </div>
    </div>
  )
}
