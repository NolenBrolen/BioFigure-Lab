import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { ArrowLeftRight, Columns2, SeparatorVertical, Unlink } from 'lucide-react'

import { COMPARISON_KINDS, COMPARISON_LOOKS, type ComparisonBetween, type ComparisonKind, type ComparisonLook } from '../editor/comparison-block'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { LIGHT_PRESETS, NEUTRAL_PRESETS, presetLook, shade, wash, type PanelPreset } from '../editor/panel-block'
import { LiveScriptField } from './fields'
import { Tile } from './FrameProperties'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { detachSequenceWithUndo } from './sequence-actions'
import { PresetPicker } from './ShapeProperties'

const tp = tFor('properties')

const MERGE_COMPARISON_ARROW_LABEL = 'comparison-arrow-label'

const NEUTRAL = NEUTRAL_PRESETS.filter((preset) => !preset.strong)
const presetGroups = (): readonly { id: string; name: string; presets: readonly PanelPreset[] }[] => [
  { id: 'Colors', name: tp('comparison.colorsGroup'), presets: LIGHT_PRESETS },
  { id: 'Neutral', name: tp('comparison.neutralGroup'), presets: NEUTRAL },
]
const ROW = [...LIGHT_PRESETS, ...NEUTRAL.filter((preset) => preset.id !== 'Stone')]
const swatchLook = (preset: PanelPreset) => {
  const look = presetLook(preset)
  return { fill: look.fill, stroke: look.outline, text: look.text }
}

function VsIcon({ className }: { className?: string }) {
  const { t } = useTranslation('properties')
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <text x="12" y="16" textAnchor="middle" fontSize="12" fontWeight="700" fontStyle="italic" fill="currentColor">
        {t('comparison.vs')}
      </text>
    </svg>
  )
}

const between = () => [
  { value: 'none', label: tp('comparison.none'), icon: Columns2 },
  { value: 'line', label: tp('comparison.line'), icon: SeparatorVertical },
  { value: 'vs', label: tp('comparison.vs'), icon: VsIcon },
] as const

function ComparisonLookPicture({ look, kind, color }: { look: ComparisonLook; kind: ComparisonKind; color: string }) {
  const cell = (x: number, y = 19) => <rect x={x} y={y} width="7" height="7" rx="1.5" fill="currentColor" opacity="0.3" />
  const arrow = kind === 'change'
  return (
    <svg viewBox="0 0 48 36" className="size-full" aria-hidden="true">
      {look === 'twin' && (
        <>
          {[3, 28].map((x) => (
            <g key={x}>
              <rect x={x} y="8" width="17" height="21" rx="2.5" fill={wash(color, 0.08)} stroke={color} strokeWidth="1" />
              <path d={`M${x} 13V10.5A2.5 2.5 0 0 1 ${x + 2.5} 8H${x + 14.5}A2.5 2.5 0 0 1 ${x + 17} 10.5V13Z`} fill={color} />
              {cell(x + 5)}
            </g>
          ))}
          {arrow && <path d="M21.5 20.5h2.5v-2l3 3-3 3v-2h-2.5Z" fill={color} />}
        </>
      )}
      {look === 'paired' && (
        <>
          {[2, 29].map((x, i) => (
            <g key={x}>
              <rect x={x} y="8" width="17" height="21" rx={arrow ? 4 : 2.5} fill={arrow ? wash(i === 0 ? '#71717a' : color, 0.16) : '#ffffff'} stroke={arrow ? 'none' : i === 0 ? '#71717a' : color} strokeWidth="1" />
              {!arrow && <rect x={x + 2.5} y="6" width="8" height="4" rx="2" fill={i === 0 ? '#71717a' : color} />}
              {cell(x + 5)}
            </g>
          ))}
          {arrow ? <path d="M20.5 22.5h5m-1.6-1.8 1.8 1.8-1.8 1.8" stroke="#27272a" strokeWidth="1" fill="none" strokeLinecap="round" /> : <path d="M24 9v19" stroke="#a1a1aa" strokeWidth="0.8" strokeDasharray="1.5 1.5" />}
        </>
      )}
      {look === 'split' && (
        <>
          <rect x="3" y="8" width="42" height="21" rx="3" fill="#ffffff" stroke={color} strokeWidth="1" />
          {arrow ? (
            <>
              <path d="M22 8h20.5a2.5 2.5 0 0 1 2.5 2.5v16a2.5 2.5 0 0 1-2.5 2.5H22l4-10.5Z" fill={wash(color, 0.14)} />
              <path d="M22 8l4 10.5-4 10.5" stroke={color} strokeWidth="1" fill="none" />
            </>
          ) : (
            <path d="M24 8v21" stroke={color} strokeWidth="1" />
          )}
          {[6, 32].map((x) => (
            <rect key={x} x={x + 3} y="10.5" width="6" height="1.6" rx="0.8" fill={shade(color, 0.85)} />
          ))}
          {cell(9.5)}
          {cell(31.5)}
        </>
      )}
    </svg>
  )
}

type Props = {
  figure: FigureCanvas | null
  selection: SelectionInfo
  onBack: () => void
}

export function ComparisonProperties({ figure, selection, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const settings = selection.comparison
  if (!settings) return null
  const kind = COMPARISON_KINDS.find((each) => each.id === settings.kind) ?? COMPARISON_KINDS[0]
  const versus = settings.kind === 'versus'
  return (
    <>
      <PropertiesHeader backLabel={t('comparison.backToBlocks')} picture={<Columns2 />} name={kind?.name ?? t('comparison.comparison')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <PropRows className="rounded-lg border border-border bg-muted/40">
          {settings.titles.map((title, i) => (
            <PropRow key={i} id={i === 0 ? 'Left' : i === 1 ? 'Right' : `Side ${i + 1}`} label={i === 0 ? t('comparison.left') : i === 1 ? t('comparison.right') : t('comparison.sideN', { n: i + 1 })}>
              <LiveScriptField label={i === 0 ? t('comparison.leftTitle') : t('comparison.rightTitle')} value={{ text: title, runs: settings.titleStyles.at(i) }} placeholder={t('comparison.noTitle')} onType={(next) => figure?.setComparisonTitle(i, next.text, next.runs)} className="w-full" />
            </PropRow>
          ))}
          <PropRow id="Sides" label={t('comparison.sides')}>
            <Button variant="secondary" size="sm" className="w-full gap-1.5" disabled={settings.titles.length < 2} onClick={() => figure?.swapSides()}>
              <ArrowLeftRight aria-hidden="true" />
              {t('comparison.swapSides')}
            </Button>
          </PropRow>
        </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Style" label={t('comparison.style')} wide>
          <div role="group" aria-label={t('comparison.comparisonStyle')} className="grid w-full grid-cols-3 gap-1.5">
            {COMPARISON_LOOKS.map((look) => (
              <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setComparison({ look: look.id })}>
                <ComparisonLookPicture look={look.id} kind={settings.kind} color={settings.color} />
              </Tile>
            ))}
          </div>
        </PropRow>
        {versus && (
          <PropRow id="Between" label={t('comparison.between')}>
            <SegmentedToggle label={t('comparison.between')} options={between()} value={settings.between} onValueChange={(between: ComparisonBetween) => figure?.setComparison({ between })} showLabels className="h-8 flex-1" />
          </PropRow>
        )}
        {!versus && settings.look !== 'split' && (
          <PropRow id="Arrow label" label={t('comparison.arrowLabel')}>
            <LiveScriptField label={t('comparison.arrowLabel')} value={{ text: settings.arrowLabel, runs: settings.arrowLabelStyles }} placeholder={t('comparison.eGLPS24')} onType={(next) => figure?.setComparison({ arrowLabel: next.text, arrowLabelStyles: next.runs }, MERGE_COMPARISON_ARROW_LABEL)} className="w-full" />
          </PropRow>
        )}
        <PropRow id="Preset" label={t('comparison.preset')} wide>
          <PresetPicker
            groups={presetGroups()}
            row={ROW}
            look={swatchLook}
            isOn={(preset) => preset.color === settings.color.toLowerCase()}
            onPick={(preset) => figure?.setComparison({ color: preset.color })}
            columns={6}
            customLabel={t('comparison.customColor')}
            custom={<ColorInput label={t('comparison.comparisonColor')} value={settings.color} onChange={(next) => next && figure?.setComparison({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
          />
        </PropRow>
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachSequenceWithUndo(toasts, figure, t('comparison.comparison'))}>
          <Unlink aria-hidden="true" />
          {t('comparison.detachComparison')}
        </Button>
      </div>
    </>
  )
}
