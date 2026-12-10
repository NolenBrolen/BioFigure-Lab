import { t } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'

import type { FigureCanvas } from '../editor/FigureCanvas'
import { LETTER_SIZE_RANGE, LETTER_STYLES, letterName, type LettersInfo } from '../editor/panel-letters'
import { PropRow } from './properties-pane'

const ROW = { style: 'Letter style', weight: 'Letter weight', size: 'Letter size' }
const POINTS = 'pt'
const LETTER_SIZE_STEP = 'letter-size'

const weights = () =>
  [
    { value: 'bold', label: t('slideLetters.bold'), picture: <span className="text-sm font-bold">A</span> },
    { value: 'plain', label: t('slideLetters.plain'), picture: <span className="text-sm font-normal">A</span> },
  ] as const

export function SlideLettersRows({ figure, letters }: { figure: FigureCanvas | null; letters: LettersInfo }) {
  const { t } = useTranslation()
  const expanded = useExpandedControls()
  return (
    <>
      <p className="col-span-2 text-xs text-muted-foreground">{letters.slide === 1 ? t('slideLetters.letters') : t('slideLetters.slide', { number: letters.slide })}</p>
        <PropRow label={t('slideLetters.style')} rowId={ROW.style} top>
          <div role="group" aria-label={t('slideLetters.letterStyle')} className="grid w-full grid-cols-4 gap-1.5">
            {LETTER_STYLES.map((style) => (
              <button
                key={style.id}
                type="button"
                title={style.name}
                aria-label={style.name}
                aria-pressed={letters.style === style.id}
                onClick={() => figure?.setSlideLetters({ style: style.id })}
                className={cn(
                  'flex h-9 min-w-0 items-center justify-center rounded-md border text-base leading-none transition-colors duration-(--duration-instant) before:content-[attr(data-letter)] focus-visible:outline-2 focus-visible:outline-ring',
                  letters.style === style.id ? 'border-primary/25 bg-primary-subtle text-primary-subtle-foreground hover:bg-primary-subtle-hover' : 'border-border-strong bg-panel text-foreground hover:bg-muted',
                  letters.bold && 'font-bold',
                )}
                data-letter={letterName(0, style.id)}
              />
            ))}
          </div>
        </PropRow>
        <PropRow label={t('slideLetters.weight')} rowId={ROW.weight}>
          <SegmentedToggle label={t('slideLetters.letterWeight')} options={weights()} value={letters.bold ? 'bold' : 'plain'} onValueChange={(value) => figure?.setSlideLetters({ bold: value === 'bold' })} showLabels className="h-8 flex-1" />
        </PropRow>
        <PropRow label={t('slideLetters.size')} rowId={ROW.size}>
          <Slider
            look={expanded ? 'bar' : undefined}
            label={t('slideLetters.letterSize')}
            hideLabel
            min={LETTER_SIZE_RANGE.min}
            max={LETTER_SIZE_RANGE.max}
            step={0.5}
            value={letters.size}
            unit={POINTS}
            onValueChange={(size) => figure?.setSlideLetters({ size }, LETTER_SIZE_STEP)}
            className="min-w-0 flex-1"
          />
        </PropRow>
        {!letters.first && (
          <PropRow id="Numbering" label={t('slideLetters.numbering')}>
            <SegmentedToggle
              label={t('slideLetters.letterNumbering')}
              options={[
                { value: 'continue', label: t('slideLetters.from', { letter: letters.goOnAt }) },
                { value: 'start', label: t('slideLetters.from', { letter: letters.startAt }) },
              ]}
              value={letters.numbering}
              onValueChange={(numbering) => figure?.setSlideLetters({ numbering })}
              showLabels
              className="h-8 flex-1"
            />
          </PropRow>
        )}
    </>
  )
}
