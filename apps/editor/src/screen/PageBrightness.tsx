import { useTranslation } from '@biofigure-lab/i18n/react'
import { Popover } from '@biofigure-lab/ui/components/popover/Popover'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { RotateCcw, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

const KEY = 'biofigure-lab:page-brightness'
export const DEFAULT_PAGE_BRIGHTNESS = 85
export const MIN_PAGE_BRIGHTNESS = 50

function savedBrightness(): number {
  try {
    const value = Number(localStorage.getItem(KEY))
    return value >= MIN_PAGE_BRIGHTNESS && value <= 100 ? value : DEFAULT_PAGE_BRIGHTNESS
  } catch {
    return DEFAULT_PAGE_BRIGHTNESS
  }
}

export function usePageBrightness(): [number, (value: number) => void] {
  const [brightness, setBrightness] = useState(savedBrightness)

  useEffect(() => {
    document.documentElement.style.setProperty('--page-dim', `${brightness / 100}`)
  }, [brightness])

  const change = (value: number) => {
    setBrightness(value)
    try {
      localStorage.setItem(KEY, `${value}`)
    } catch {
    }
  }
  return [brightness, change]
}

export function PageBrightness({ value, onValueChange }: { value: number; onValueChange: (value: number) => void }) {
  const { t } = useTranslation()
  return (
    <Popover
      title={t('brightness.title')}
      align="end"
      className="w-72"
      trigger={
        <button
          type="button"
          aria-label={t('brightness.label', { value })}
          className={cn(
            'flex h-6 shrink-0 items-center gap-1.5 rounded-full border bg-panel pr-2.5 pl-2 text-xs text-foreground shadow-xs',
            'transition-colors duration-(--duration-instant) hover:bg-accent data-popup-open:bg-accent',
            'outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          <Sun className="size-3.5 text-warning" aria-hidden="true" />
          <span className="tabular-nums">{value}%</span>
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <Slider label={t('brightness.slider')} hideLabel min={MIN_PAGE_BRIGHTNESS} max={100} step={5} unit="%" value={value} onValueChange={onValueChange} />
        <p className="text-xs text-muted-foreground">
          {t('brightness.text')}
        </p>
        <button
          type="button"
          disabled={value === DEFAULT_PAGE_BRIGHTNESS}
          onClick={() => onValueChange(DEFAULT_PAGE_BRIGHTNESS)}
          className="flex items-center gap-1.5 self-start rounded-sm text-xs text-primary-subtle-foreground outline-none not-disabled:hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground disabled:opacity-60"
        >
          <RotateCcw className="size-3" aria-hidden="true" /> {t('brightness.reset', { value: DEFAULT_PAGE_BRIGHTNESS })}
        </button>
      </div>
    </Popover>
  )
}
