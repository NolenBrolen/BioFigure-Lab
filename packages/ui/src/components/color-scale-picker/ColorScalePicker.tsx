import { useTranslation } from '@biofigure-lab/i18n/react'
import { useRef, type KeyboardEvent } from 'react'

import { cn } from '../../lib/cn'
import { COLOR_SCALES, scaleGradient, type ColorScaleId } from '../../lib/color-scales'

const GROUPS = [
  { kind: 'sequential', name: 'sequential' },
  { kind: 'two-sided', name: 'twoSided' },
] as const

export type ColorScalePickerProps = {
  value: ColorScaleId
  onChange: (scale: ColorScaleId) => void
  /** The group's name for screen readers. */
  label?: string
  className?: string
}

export function ColorScalePicker({ value, onChange, label, className }: ColorScalePickerProps) {
  const { t } = useTranslation('ui')
  const list = useRef<HTMLDivElement>(null)
  const order = GROUPS.flatMap((group) => COLOR_SCALES.filter((s) => s.kind === group.kind))
  const keys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = (index + step + order.length) % order.length
    const scale = order[next]
    if (!scale) return
    onChange(scale.id)
    list.current?.querySelectorAll<HTMLElement>('[role=radio]')[next]?.focus()
  }
  return (
    <div ref={list} role="radiogroup" aria-label={label ?? t('colorScalePicker.label')} className={cn('flex w-full min-w-0 flex-col gap-3', className)}>
      {GROUPS.map((group) => (
        <div key={group.kind} role="group" aria-label={t(`colorScalePicker.${group.name}`)} className="flex flex-col gap-1 not-first:border-t not-first:pt-3">
          <span aria-hidden="true" className="section-label flex h-6 items-center">
            {t(`colorScalePicker.${group.name}`)}
          </span>
          {COLOR_SCALES.filter((s) => s.kind === group.kind).map((scale) => {
            const index = order.indexOf(scale)
            const picked = scale.id === value
            return (
              <button
                key={scale.id}
                type="button"
                role="radio"
                aria-checked={picked}
                aria-description={t(`colorScalePicker.hint.${scale.id}`)}
                title={t(`colorScalePicker.hint.${scale.id}`)}
                tabIndex={picked ? 0 : -1}
                onClick={() => onChange(scale.id)}
                onKeyDown={(event) => keys(event, index)}
                className={cn(
                  'flex h-11 items-center justify-between gap-3 rounded-md px-3 text-left text-sm ring-1 ring-border ring-inset outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
                  picked && 'bg-primary-subtle text-primary-subtle-foreground ring-2 ring-primary hover:bg-primary-subtle',
                )}
              >
                <span className="truncate">{t(`colorScalePicker.name.${scale.id}`)}</span>
                <span aria-hidden="true" className="h-5 w-32 shrink-0 rounded-sm ring-1 ring-border-strong ring-inset" style={{ background: scaleGradient(scale.id) }} />
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
