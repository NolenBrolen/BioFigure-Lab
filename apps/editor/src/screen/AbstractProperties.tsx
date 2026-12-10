import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Eye, EyeOff, PanelsTopLeft, Unlink } from 'lucide-react'

import { ABSTRACT_LOOKS, PARTS, type AbstractLook } from '../editor/abstract-block'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { LIGHT_PRESETS, NEUTRAL_PRESETS, presetLook, shade, wash, type PanelPreset } from '../editor/panel-block'
import { runsIn } from '../editor/script-text'
import { LiveScriptField } from './fields'
import { Tile } from './FrameProperties'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { detachSequenceWithUndo } from './sequence-actions'
import { PresetPicker } from './ShapeProperties'

const tp = tFor('properties')

const MERGE_ABSTRACT_TITLE = 'abstract-title'

const NEUTRAL = NEUTRAL_PRESETS.filter((preset) => !preset.strong)
const presetGroups = (): readonly { id: string; name: string; presets: readonly PanelPreset[] }[] => [
  { id: 'Colors', name: tp('abstract.colorsGroup'), presets: LIGHT_PRESETS },
  { id: 'Neutral', name: tp('abstract.neutralGroup'), presets: NEUTRAL },
]
const ROW = [...LIGHT_PRESETS, ...NEUTRAL.filter((preset) => preset.id !== 'Stone')]
const swatchLook = (preset: PanelPreset) => {
  const look = presetLook(preset)
  return { fill: look.fill, stroke: look.outline, text: look.text }
}

const captionsShown = () => [
  { value: 'shown', label: tp('abstract.shown'), icon: Eye },
  { value: 'hidden', label: tp('abstract.hidden'), icon: EyeOff },
] as const

function AbstractLookPicture({ look, color }: { look: AbstractLook; color: string }) {
  const cell = (x: number, y: number) => <rect key={`${x},${y}`} x={x} y={y} width="6" height="6" rx="1.5" fill="currentColor" opacity="0.3" />
  return (
    <svg viewBox="0 0 48 36" className="size-full" aria-hidden="true">
      {look === 'cards' && (
        <>
          <rect x="3" y="5" width="42" height="6" rx="1.5" fill={color} />
          {[3, 18, 33].map((x) => (
            <g key={x}>
              <rect x={x} y="14" width="12" height="17" rx="2" fill="#ffffff" stroke={color} strokeWidth="0.9" />
              {cell(x + 3, 20)}
            </g>
          ))}
        </>
      )}
      {look === 'chevrons' && (
        <>
          <rect x="3" y="5" width="26" height="2.6" rx="1" fill="currentColor" opacity="0.7" />
          <rect x="3" y="10" width="42" height="1" fill={color} />
          {[0, 1, 2].map((i) => {
            const x = 3 + i * 14.3
            const tip = i === 2 ? 0 : 3
            const notch = i === 0 ? 0 : 3
            return <path key={i} d={`M${x} 14h${13.5 - tip}l${tip} 3.5-${tip} 3.5h-${13.5 - tip}l${notch}-3.5Z`} fill={wash(color, [0.45, 0.72, 1][i] ?? 1)} />
          })}
          {[6.5, 20.8, 35.1].map((x) => cell(x, 25))}
        </>
      )}
      {look === 'spotlight' && (
        <>
          <rect x="3" y="5" width="42" height="6" rx="1.5" fill={wash(color, 0.14)} />
          <rect x="3" y="5" width="1.5" height="6" fill={color} />
          <rect x="27" y="14" width="18" height="18" rx="2.5" fill={wash(color, 0.12)} stroke={color} strokeWidth="1" />
          {[6, 16].map((x) => (
            <circle key={x} cx={x} cy="17.5" r="2" fill="#ffffff" stroke={color} strokeWidth="0.8" />
          ))}
          <circle cx="30.5" cy="17.5" r="2" fill={color} />
          <path d="M9 17.5h4M19 17.5h7" stroke={shade(color, 1)} strokeOpacity="0.5" strokeWidth="0.7" />
          {cell(5, 23)}
          {cell(15, 23)}
          <rect x="32" y="21.5" width="8" height="8" rx="1.5" fill="currentColor" opacity="0.3" />
        </>
      )}
    </svg>
  )
}

type Props = {
  figure: FigureCanvas | null
  abstract: SelectionInfo
  onBack: () => void
}

export function AbstractProperties({ figure, abstract, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const settings = abstract.abstract
  if (!settings) return null
  const fade = settings.captionsShown ? 'min-w-0 flex-1' : 'min-w-0 flex-1 opacity-40'
  return (
    <>
      <PropertiesHeader backLabel={t('abstract.backToBlocks')} picture={<PanelsTopLeft />} name={t('abstract.graphicalAbstract')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <PropRows className="rounded-lg border border-border bg-muted/40">
          <PropRow id="Title" label={t('abstract.title')}>
            <LiveScriptField label={t('abstract.title')} value={{ text: settings.title, runs: settings.titleStyles }} placeholder={t('abstract.noTitle')} onType={(next) => figure?.setAbstract({ title: next.text, titleStyles: next.runs }, MERGE_ABSTRACT_TITLE)} className="w-full" />
          </PropRow>
          {Array.from({ length: PARTS }, (_, i) => (
            <PropRow key={i} id={`Part ${i + 1}`} label={t('abstract.partN', { n: i + 1 })}>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <LiveScriptField label={t('abstract.partNHeading', { n: i + 1 })} value={{ text: settings.headings[i] ?? '', runs: runsIn(settings.headingStyles, i) }} placeholder={t('abstract.noHeading')} onType={(next) => figure?.setAbstractText('headings', i, next.text, next.runs)} className="w-full" />
                <div className={fade}>
                  <LiveScriptField label={t('abstract.partNCaption', { n: i + 1 })} value={{ text: settings.captions[i] ?? '', runs: runsIn(settings.captionStyles, i) }} placeholder={t('abstract.noCaption')} onType={(next) => figure?.setAbstractText('captions', i, next.text, next.runs)} className="w-full" />
                </div>
              </div>
            </PropRow>
          ))}
          <PropRow id="Captions" label={t('abstract.captions')}>
            <SegmentedToggle
              label={t('abstract.captions')}
              options={captionsShown()}
              value={settings.captionsShown ? 'shown' : 'hidden'}
              onValueChange={(value) => figure?.setAbstract({ captionsShown: value === 'shown' })}
              showLabels
              className="h-8 flex-1"
            />
          </PropRow>
        </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Style" label={t('abstract.style')} wide>
          <div role="group" aria-label={t('abstract.graphicalAbstractStyle')} className="grid w-full grid-cols-3 gap-1.5">
            {ABSTRACT_LOOKS.map((look) => (
              <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setAbstract({ look: look.id })}>
                <AbstractLookPicture look={look.id} color={settings.color} />
              </Tile>
            ))}
          </div>
        </PropRow>
        <PropRow id="Preset" label={t('abstract.preset')} wide>
          <PresetPicker
            groups={presetGroups()}
            row={ROW}
            look={swatchLook}
            isOn={(preset) => preset.color === settings.color.toLowerCase()}
            onPick={(preset) => figure?.setAbstract({ color: preset.color })}
            columns={6}
            customLabel={t('abstract.customColor')}
            custom={<ColorInput label={t('abstract.graphicalAbstractColor')} value={settings.color} onChange={(next) => next && figure?.setAbstract({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
          />
        </PropRow>
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachSequenceWithUndo(toasts, figure, t('abstract.graphicalAbstract'))}>
          <Unlink aria-hidden="true" />
          {t('abstract.detachGraphicalAbstract')}
        </Button>
      </div>
    </>
  )
}
