import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { Eye, EyeOff, Minus, Plus, Unlink, Workflow } from 'lucide-react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { wash } from '../editor/panel-block'
import { PATHWAY_LOOKS, PATHWAY_WIDTH, stepPlaces, type PathwayLook, type StepPlace } from '../editor/pathway-block'
import { runsIn } from '../editor/script-text'
import { LiveScriptField } from './fields'
import { Tile } from './FrameProperties'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { detachSequenceWithUndo, removeStepWithUndo, setLigandWithUndo } from './sequence-actions'
import { PRESET_GROUPS, ROW, swatchLook } from './SequenceProperties'
import { PresetPicker } from './ShapeProperties'

const tp = tFor('properties')

const MERGE_PATHWAY_WIDTH = 'pathway-width'

const ligand = () => [
  { value: 'on', label: tp('pathway.shown'), icon: Eye },
  { value: 'off', label: tp('pathway.none'), icon: EyeOff },
] as const

function PathwayLookPicture({ look, color }: { look: PathwayLook; color: string }) {
  const step = (y: number, x = 14) => <rect key={y} x={x} y={y} width="7" height="7" rx="1.5" fill="currentColor" opacity="0.35" />
  return (
    <svg viewBox="0 0 48 36" className="size-full" aria-hidden="true">
      {look === 'cutout' && (
        <>
          <rect x="2" y="7" width="44" height="4" rx="2" fill="#e3cfa1" />
          <rect x="8" y="24" width="32" height="11" rx="5" fill="#f4f1fa" stroke="#7c6bb0" strokeWidth="0.9" strokeDasharray="5 1.2" />
          {[5.5, 15.5, 26].map((y) => step(y, 20.5))}
          <path d="M24 13.5v1.5M24 23.5v2" stroke={color} strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}
      {look === 'cards' && (
        <>
          <path d="M2 10.5h44M2 12.5h44" stroke="#a1a1aa" strokeWidth="0.7" />
          {[4, 15].map((y) => (
            <rect key={y} x="12" y={y} width="24" height="8" rx="2" fill={y === 4 ? wash(color, 0.12) : '#ffffff'} stroke={color} strokeWidth="0.8" />
          ))}
          <rect x="6" y="25.5" width="36" height="10" rx="2.5" fill="#f4f1fa" stroke="#7c6bb0" strokeWidth="0.7" strokeDasharray="1.6 1.2" />
          <rect x="12" y="27" width="24" height="7" rx="2" fill="#ffffff" stroke={color} strokeWidth="0.8" />
          {[6, 17, 28.5].map((y) => step(y, 13.5))}
        </>
      )}
      {look === 'bands' && (
        <>
          <rect x="0" y="0" width="48" height="6" fill="#f4f4f5" />
          <rect x="0" y="6" width="48" height="7" fill="#f6efdc" />
          <rect x="0" y="13" width="48" height="13" fill={wash(color, 0.1)} />
          <rect x="0" y="26" width="48" height="10" fill="#f4f1fa" />
          <path d="M7 0v36" stroke="#d4d4d8" strokeWidth="0.6" />
          {[6.5, 16, 27.5].map((y) => step(y, 21))}
        </>
      )}
    </svg>
  )
}

function placeNames(places: readonly StepPlace[]): string[] {
  let chain = 0
  let nucleus = 0
  return places.map((place) => (place === 'ligand' ? tp('pathway.ligand') : place === 'receptor' ? tp('pathway.receptor') : place === 'chain' ? tp('pathway.stepN', { n: ++chain }) : tp('pathway.nucleusN', { n: ++nucleus })))
}

type Props = {
  figure: FigureCanvas | null
  selection: SelectionInfo
  onBack: () => void
}

export function PathwayProperties({ figure, selection, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const expanded = useExpandedControls()
  const sequence = selection.sequence
  const settings = selection.pathway
  if (!sequence || !settings) return null
  const steps = sequence.steps
  const places = stepPlaces(settings, steps)
  const names = placeNames(places)
  const inNucleus = places.filter((place) => place === 'nucleus').length
  const canNucleus = places.filter((place) => place === 'chain' || place === 'nucleus').length
  return (
    <>
      <PropertiesHeader backLabel={t('pathway.backToBlocks')} picture={<Workflow />} name={t('pathway.pathway')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <PropRows className="rounded-lg border border-border bg-muted/40">
          <PropRow id="Ligand" label={t('pathway.ligand')}>
            <SegmentedToggle label={t('pathway.ligand')} options={ligand()} value={settings.ligand ? 'on' : 'off'} onValueChange={(value) => setLigandWithUndo(toasts, figure, value === 'on')} showLabels className="h-8 flex-1" />
          </PropRow>
          {names.map((name, i) => {
            const arrow = i < steps - 1 || inNucleus === 0
            return (
              <PropRow key={i} label={name} top>
                <div className="flex min-w-0 flex-1 items-start gap-1.5">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <LiveScriptField label={t('pathway.nameName', { name })} value={{ text: sequence.labels[i] ?? '', runs: runsIn(sequence.labelStyles, i) }} placeholder={t('pathway.noName')} onType={(next) => figure?.setPathwayStep(i, { name: next.text, nameRuns: next.runs })} className="w-full" />
                    <LiveScriptField label={t('pathway.nameRole', { name })} value={{ text: settings.roles[i] ?? '', runs: runsIn(settings.roleStyles, i) }} placeholder={t('pathway.role')} onType={(next) => figure?.setPathwayStep(i, { role: next.text, roleRuns: next.runs })} className="w-full" />
                    {arrow && <LiveScriptField label={t('pathway.wordOnTheArrowAfter', { name: name.toLowerCase() })} value={{ text: settings.verbs[i] ?? '', runs: runsIn(settings.verbStyles, i) }} placeholder={t('pathway.arrowWord')} onType={(next) => figure?.setPathwayStep(i, { verb: next.text, verbRuns: next.runs })} className="w-full" />}
                  </div>
                  <IconButton icon={Minus} label={steps <= 2 ? t('pathway.aPathwayKeepsAt') : t('pathway.removeName', { name: name.toLowerCase() })} disabled={steps <= 2} onClick={() => removeStepWithUndo(toasts, figure, i, sequence.labels[i]?.trim() || name)} />
                </div>
              </PropRow>
            )
          })}
          <PropRow id="Steps" label={t('pathway.steps')}>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">{t('pathway.stepCount', { count: steps })}</span>
              <Button variant="secondary" size="sm" className="gap-1.5" onClick={() => figure?.addStep()}>
                <Plus aria-hidden="true" />
                {t('pathway.addStep')}
              </Button>
            </div>
          </PropRow>
          <PropRow id="Nucleus" label={t('pathway.nucleus')}>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">{t('pathway.stepsInside', { count: inNucleus })}</span>
              <div className="flex items-center gap-1">
                <IconButton icon={Minus} label={t('pathway.oneStepFewerIn')} disabled={inNucleus === 0} onClick={() => figure?.setPathway({ nuclear: inNucleus - 1 })} />
                <IconButton icon={Plus} label={t('pathway.oneMoreStepIn')} disabled={inNucleus >= canNucleus} onClick={() => figure?.setPathway({ nuclear: inNucleus + 1 })} />
              </div>
            </div>
          </PropRow>
        </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-prop-label=Width]]:mt-3 [&>[data-prop-row=Width]]:mt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Style" label={t('pathway.style')} wide>
          <div role="group" aria-label={t('pathway.pathwayStyle')} className="grid w-full grid-cols-3 gap-1.5">
            {PATHWAY_LOOKS.map((look) => (
              <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setPathway({ look: look.id })}>
                <PathwayLookPicture look={look.id} color={settings.color} />
              </Tile>
            ))}
          </div>
        </PropRow>
        <PropRow id="Preset" label={t('pathway.preset')} wide>
          <PresetPicker
            groups={PRESET_GROUPS}
            row={ROW}
            look={swatchLook}
            isOn={(preset) => preset.color === settings.color.toLowerCase()}
            onPick={(preset) => figure?.setPathway({ color: preset.color })}
            columns={6}
            customLabel={t('pathway.customColor')}
            custom={<ColorInput label={t('pathway.pathwayColor')} value={settings.color} onChange={(next) => next && figure?.setPathway({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
          />
        </PropRow>
        <PropRow id="Width" label={t('pathway.width')}>
          <Slider
            look={expanded ? 'bar' : undefined}
            label={t('pathway.width')}
            hideLabel
            min={PATHWAY_WIDTH.min}
            max={800}
            value={Math.round(selection.width)}
            unit={t('pathway.px')}
            onValueChange={(width) => figure?.setPathway({ width }, MERGE_PATHWAY_WIDTH)}
            className="min-w-0 flex-1"
          />
        </PropRow>
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachSequenceWithUndo(toasts, figure, t('pathway.pathway'))}>
          <Unlink aria-hidden="true" />
          {t('pathway.detachPathway')}
        </Button>
      </div>
    </>
  )
}
