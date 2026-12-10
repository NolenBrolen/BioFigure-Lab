import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { ArrowDown, ArrowRight, Eye, EyeOff, GitFork, Minus, Plus, RefreshCw, Unlink, Workflow } from 'lucide-react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { LIGHT_PRESETS, NEUTRAL_PRESETS, presetGroupName, presetLook, shade, wash, type PanelPreset } from '../editor/panel-block'
import { BRANCH_LOOKS, CYCLE_LOOKS, canAddStep, familyOf, minSteps, type LookFamily } from '../editor/process-looks'
import { runsIn } from '../editor/script-text'
import { GAP_RANGE, SEQUENCE_LOOKS, type SequenceLook } from '../editor/sequence-block'
import { LiveScriptField } from './fields'
import { Tile } from './FrameProperties'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { detachSequenceWithUndo, removeStepWithUndo } from './sequence-actions'
import { PresetPicker } from './ShapeProperties'

const tp = tFor('properties')

const MERGE_SEQUENCE_TITLE = 'sequence-title'
const MERGE_SEQUENCE_GAP = 'sequence-gap'

const NEUTRAL = NEUTRAL_PRESETS.filter((preset) => !preset.strong)
export const PRESET_GROUPS: readonly { id: string; name: string; presets: readonly PanelPreset[] }[] = [
  { id: 'Colors', get name() { return presetGroupName(this.id) }, presets: LIGHT_PRESETS },
  { id: 'Neutral', get name() { return presetGroupName(this.id) }, presets: NEUTRAL },
]
export const ROW = [...LIGHT_PRESETS, ...NEUTRAL.filter((preset) => preset.id !== 'Stone')]
export const swatchLook = (preset: PanelPreset) => {
  const look = presetLook(preset)
  return { fill: look.fill, stroke: look.outline, text: look.text }
}

const directions = () => [
  { value: 'across', label: tp('sequence.across'), icon: ArrowRight },
  { value: 'down', label: tp('sequence.down'), icon: ArrowDown },
] as const

const labelsShown = () => [
  { value: 'shown', label: tp('sequence.shown'), icon: Eye },
  { value: 'hidden', label: tp('sequence.hidden'), icon: EyeOff },
] as const

function SequenceLookPicture({ look, color }: { look: SequenceLook; color: string }) {
  const step = (x: number, y = 12) => <rect key={`${x}-${y}`} x={x} y={y} width="9" height="9" rx="2" fill="currentColor" opacity="0.3" />
  return (
    <svg viewBox="0 0 48 36" className="size-full" aria-hidden="true">
      {look === 'arrows' && (
        <>
          {[3, 19.5, 36].map((x) => step(x))}
          <path d="M13.5 16.5h3.5m-1.6-1.8 1.8 1.8-1.8 1.8M30 16.5h3.5m-1.6-1.8 1.8 1.8-1.8 1.8" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {look === 'timeline' && (
        <>
          {[4, 19.5, 35].map((x) => step(x, 8))}
          <path d="M2 24h40" stroke={color} strokeWidth="1.6" />
          <path d="M41 21.5 45 24l-4 2.5Z" fill={color} />
          {[8.5, 24, 39.5].map((x) => (
            <circle key={x} cx={x} cy="24" r="1.9" fill="#ffffff" stroke={color} strokeWidth="1.2" />
          ))}
        </>
      )}
      {look === 'cards' && (
        <>
          {[2.5, 18.5, 34.5].map((x) => (
            <rect key={x} x={x} y="8" width="11" height="20" rx="2" fill={wash(color, 0.1)} stroke={wash(color, 0.5)} strokeWidth="0.8" />
          ))}
          {[4.5, 20.5, 36.5].map((x) => step(x, 12.5))}
          {[3.5, 19.5, 35.5].map((x) => (
            <circle key={x} cx={x} cy="9" r="2.2" fill={color} />
          ))}
        </>
      )}
      {look === 'ring' && (
        <>
          <circle cx="24" cy="18" r="12" fill="none" stroke={color} strokeWidth="1.3" />
          {[
            [24, 6],
            [36, 18],
            [24, 30],
            [12, 18],
          ].map(([x = 0, y = 0]) => (
            <rect key={`${x}-${y}`} x={x - 4.5} y={y - 4.5} width="9" height="9" rx="2" fill="currentColor" opacity="0.3" />
          ))}
        </>
      )}
      {look === 'segments' && (
        <>
          <circle cx="24" cy="18" r="9" fill="none" stroke={color} strokeWidth="5" strokeDasharray="12 2.2" transform="rotate(-80 24 18)" />
          {[
            [24, 2],
            [40, 18],
            [24, 34],
            [8, 18],
          ].map(([x = 0, y = 0]) => (
            <rect key={`${x}-${y}`} x={x - 2.5} y={y - 2.5} width="5" height="5" rx="1" fill="currentColor" opacity="0.35" />
          ))}
        </>
      )}
      {look === 'loop' && (
        <>
          <path d="M29 5.5c4 0 7 3 7.5 6.5M36.5 24c0 4-3 6.5-6.5 7M18 31c-4 0-6.5-3-7-6.5M11.5 12c0-4 3-6.5 6.5-7" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
          {[
            [24, 6],
            [37, 18],
            [24, 30],
            [11, 18],
          ].map(([x = 0, y = 0]) => (
            <rect key={`${x}-${y}`} x={x - 5} y={y - 5} width="10" height="10" rx="2" fill={wash(color, 0.12)} stroke={wash(color, 0.5)} strokeWidth="0.8" />
          ))}
        </>
      )}
      {look === 'tree' && (
        <>
          {step(3, 13.5)}
          <path d="M13 18h6M19 18V7.5h9M19 18h9M19 18v10.5h9" fill="none" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
          {[3, 13.5, 24].map((y) => step(31, y))}
        </>
      )}
      {look === 'fan' && (
        <>
          {step(19.5, 2)}
          <path d="M24 12c0 6-17 4-17 12M24 12v12M24 12c0 6 17 4 17 12" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
          {[2.5, 19.5, 36.5].map((x) => step(x, 25))}
        </>
      )}
      {look === 'rows' && (
        <>
          {step(1, 13.5)}
          <path d="M15 4.5q-1.5 0-1.5 1.5v10.5l-1.5 1.5 1.5 1.5v10.5q0 1.5 1.5 1.5" fill="none" stroke={color} strokeWidth="1.2" />
          {[3, 13.5, 24].map((y, i) => (
            <g key={y}>
              <rect x="17" y={y} width="30" height="9" rx="2" fill={wash(color, 0.12)} />
              <rect x="18.5" y={y + 2.5} width="11" height="4" rx="2" fill={wash(color, 0.35 + 0.3 * i)} />
              <rect x="36" y={y + 1.5} width="6" height="6" rx="1.5" fill="currentColor" opacity="0.3" />
            </g>
          ))}
        </>
      )}
      {look === 'ribbon' && (
        <>
          <path d="M2 9h12l4 9-4 9H2Z" fill={wash(color, 0.16)} />
          <path d="M16 9h12l4 9-4 9H16l4-9Z" fill={wash(color, 0.3)} />
          <path d="M30 9h12l4 9-4 9H30l4-9Z" fill={wash(color, 0.44)} />
          {[5, 20, 34].map((x) => (
            <rect key={x} x={x} y="13.5" width="8" height="8" rx="2" fill={shade(color, 0.5)} opacity="0.35" />
          ))}
        </>
      )}
    </svg>
  )
}

const FAMILY: Record<LookFamily, { name: string; icon: typeof Workflow; looks: readonly { id: SequenceLook; name: string }[]; step: (i: number) => string; add: string }> = {
  sequence: { get name() { return tp('sequence.sequence') }, icon: Workflow, looks: SEQUENCE_LOOKS, step: (i) => tp('sequence.stepN', { n: i + 1 }), get add() { return tp('sequence.addStep') } },
  cycle: { get name() { return tp('sequence.cycle') }, icon: RefreshCw, looks: CYCLE_LOOKS, step: (i) => tp('sequence.stepN', { n: i + 1 }), get add() { return tp('sequence.addStep') } },
  branch: { get name() { return tp('sequence.branching') }, icon: GitFork, looks: BRANCH_LOOKS, step: (i) => (i === 0 ? tp('sequence.start') : tp('sequence.armN', { n: i })), get add() { return tp('sequence.addArm') } },
}

const KEEPS: Record<LookFamily, string> = {
  get sequence() { return tp('sequence.keepsSequence') },
  get cycle() { return tp('sequence.keepsCycle') },
  get branch() { return tp('sequence.keepsBranch') },
}

function countText(family: LookFamily, steps: number): string {
  if (family === 'branch') return tp('sequence.armCount', { count: steps - 1 })
  return tp('sequence.stepCount', { count: steps })
}

type Props = {
  figure: FigureCanvas | null
  sequence: SelectionInfo
  onBack: () => void
}

export function SequenceProperties({ figure, sequence, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const expanded = useExpandedControls()
  const settings = sequence.sequence
  if (!settings) return null
  const steps = settings.steps
  const family = familyOf(settings.look)
  const own = FAMILY[family]
  const Picture = own.icon
  const fewest = minSteps(family)
  return (
    <>
      <PropertiesHeader backLabel={t('sequence.backToBlocks')} picture={<Picture />} name={own.name} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
      <PropRows className="rounded-lg border border-border bg-muted/40">
        <PropRow id="Labels" label={t('sequence.labels')}>
          <SegmentedToggle
            label={t('sequence.labels')}
            options={labelsShown()}
            value={settings.labelsShown ? 'shown' : 'hidden'}
            onValueChange={(value) => figure?.setSequence({ labelsShown: value === 'shown' })}
            showLabels
            className="h-8 flex-1"
          />
        </PropRow>
        {family === 'cycle' && (
          <PropRow id="Middle" label={t('sequence.middle')}>
            <div className={settings.labelsShown ? 'min-w-0 flex-1' : 'min-w-0 flex-1 opacity-40'}>
              <LiveScriptField label={t('sequence.middleText')} value={{ text: settings.title ?? '', runs: settings.titleStyles }} placeholder={t('sequence.noText')} onType={(next) => figure?.setSequence({ title: next.text, titleStyles: next.runs }, MERGE_SEQUENCE_TITLE)} className="w-full" />
            </div>
          </PropRow>
        )}
        {Array.from({ length: steps }, (_, i) => (
          <PropRow key={i} label={own.step(i)}>
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <div className={settings.labelsShown ? 'min-w-0 flex-1' : 'min-w-0 flex-1 opacity-40'}>
                <LiveScriptField label={t('sequence.stepLabel', { name: own.step(i) })} value={{ text: settings.labels[i] ?? '', runs: runsIn(settings.labelStyles, i) }} placeholder={t('sequence.noLabel')} onType={(next) => figure?.setStepLabel(i, next.text, next.runs)} className="w-full" />
              </div>
              <IconButton
                icon={Minus}
                label={steps <= fewest ? KEEPS[family] : t('sequence.removeName', { name: own.step(i).toLowerCase() })}
                disabled={steps <= fewest}
                onClick={() => removeStepWithUndo(toasts, figure, i, (settings.labelsShown && settings.labels[i]?.trim()) || own.step(i))}
              />
            </div>
          </PropRow>
        ))}
        <PropRow id={family === 'branch' ? 'Arms' : 'Steps'} label={family === 'branch' ? t('sequence.arms') : t('sequence.steps')}>
          <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">{countText(family, steps)}</span>
            <Button variant="secondary" size="sm" className="gap-1.5" disabled={!canAddStep(family, steps)} disabledReason={t('sequence.branchingHasAtMost')} onClick={() => figure?.addStep()}>
              <Plus aria-hidden="true" />
              {own.add}
            </Button>
          </div>
        </PropRow>
      </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-prop-label=Gap]]:mt-3 [&>[data-prop-row=Gap]]:mt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Style" label={t('sequence.style')} wide>
          <div className="flex w-full flex-col gap-1.5">
            <div role="group" aria-label={t('sequence.nameStyle', { name: own.name })} className={own.looks.length > 3 ? 'grid w-full grid-cols-4 gap-1.5' : 'grid w-full grid-cols-3 gap-1.5'}>
              {own.looks.map((look) => (
                <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setSequence({ look: look.id })}>
                  <SequenceLookPicture look={look.id} color={settings.color} />
                </Tile>
              ))}
            </div>
            {family === 'sequence' && <SegmentedToggle label={t('sequence.direction')} options={directions()} value={settings.direction} onValueChange={(direction) => figure?.setSequence({ direction })} showLabels className="h-8 w-full" />}
          </div>
        </PropRow>
        <PropRow id="Preset" label={t('sequence.preset')} wide>
          <PresetPicker
            groups={PRESET_GROUPS}
            row={ROW}
            look={swatchLook}
            isOn={(preset) => preset.color === settings.color.toLowerCase()}
            onPick={(preset) => figure?.setSequence({ color: preset.color })}
            columns={6}
            customLabel={t('sequence.customColor')}
            custom={<ColorInput label={t('sequence.sequenceColor')} value={settings.color} onChange={(next) => next && figure?.setSequence({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
          />
        </PropRow>
        <PropRow id="Gap" label={t('sequence.gap')}>
          <Slider
            look={expanded ? 'bar' : undefined}
            label={t('sequence.gap')}
            hideLabel
            min={GAP_RANGE.min}
            max={GAP_RANGE.max}
            value={Math.round(settings.gap)}
            unit={t('sequence.px')}
            onValueChange={(gap) => figure?.setSequence({ gap }, MERGE_SEQUENCE_GAP)}
            className="min-w-0 flex-1"
          />
        </PropRow>
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachSequenceWithUndo(toasts, figure, own.name)}>
          <Unlink aria-hidden="true" />
          {t('sequence.detachWhat', { name: own.name.toLowerCase() })}
        </Button>
      </div>
    </>
  )
}
