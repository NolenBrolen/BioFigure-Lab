import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { Eye, EyeOff, Image, Minus, Plus, Tags, Unlink, ZoomIn } from 'lucide-react'

import { INSET_LOOKS, INSET_SIZE_RANGE, LABEL_LOOKS, MARKER_SIZE_RANGE, type InsetLook, type LabelLook } from '../editor/callout-block'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { LIGHT_PRESETS, NEUTRAL_PRESETS, presetLook, wash, type PanelPreset } from '../editor/panel-block'
import { detachCalloutWithUndo, removeLabelWithUndo } from './callout-actions'
import { LiveScriptField, NumberField } from './fields'
import { Tile } from './FrameProperties'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { PresetPicker } from './ShapeProperties'

const tp = tFor('properties')

const MERGE_INSET_SIZE = 'inset-size'
const MERGE_MARKER_SIZE = 'marker-size'
const MERGE_INSET_CAPTION = 'inset-caption'

const NEUTRAL = NEUTRAL_PRESETS.filter((preset) => !preset.strong)
const presetGroups = (): readonly { id: string; name: string; presets: readonly PanelPreset[] }[] => [
  { id: 'Colors', name: tp('callout.colorsGroup'), presets: LIGHT_PRESETS },
  { id: 'Neutral', name: tp('callout.neutralGroup'), presets: NEUTRAL },
]
const ROW = [...LIGHT_PRESETS, ...NEUTRAL.filter((preset) => preset.id !== 'Stone')]
const swatchLook = (preset: PanelPreset) => {
  const look = presetLook(preset)
  return { fill: look.fill, stroke: look.outline, text: look.text }
}

const shown = () => [
  { value: 'shown', label: tp('callout.shown'), icon: Eye },
  { value: 'hidden', label: tp('callout.hidden'), icon: EyeOff },
] as const

const shows = () => [
  { value: 'icon', label: tp('callout.icon'), icon: Image },
  { value: 'copy', label: tp('callout.magnified'), icon: ZoomIn },
] as const

function InsetLookPicture({ look, color }: { look: InsetLook; color: string }) {
  return (
    <svg viewBox="0 0 48 36" className="size-full" aria-hidden="true">
      {look === 'lens' && (
        <>
          <path d="M9.6 25.5 L27.3 6.6 M12.7 29.1 L33 29.4" stroke={color} strokeWidth="0.9" />
          <circle cx="11" cy="28" r="3" fill={wash(color, 0.1)} stroke={color} strokeWidth="1" />
          <circle cx="33" cy="16" r="13" fill="#ffffff" stroke={color} strokeWidth="1.4" />
        </>
      )}
      {look === 'frame' && (
        <>
          <path d="M14 23 L22 4 M14 31 L22 30" stroke={color} strokeWidth="0.9" strokeDasharray="2 1.5" />
          <rect x="8" y="23" width="6" height="8" fill="none" stroke={color} strokeWidth="1" strokeDasharray="2 1.5" />
          <rect x="22" y="4" width="22" height="26" rx="2" fill="#ffffff" stroke={color} strokeWidth="1.4" />
          <rect x="34" y="24" width="8" height="4" rx="1" fill={color} />
        </>
      )}
      {look === 'pin' && (
        <>
          <path d="M10 28 L24 19" stroke={color} strokeWidth="1" />
          <circle cx="10" cy="28" r="2.4" fill={color} />
          <circle cx="33" cy="15" r="12" fill={wash(color, 0.15)} stroke={color} strokeWidth="1.8" />
          <path d="M27 32.5h12" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

function LabelLookPicture({ look, color }: { look: LabelLook; color: string }) {
  const subject = <circle cx="20" cy="18" r="8" fill="currentColor" opacity="0.3" />
  return (
    <svg viewBox="0 0 48 36" className="size-full" aria-hidden="true">
      {subject}
      {look === 'plain' && (
        <>
          <path d="M23 13 L32 9 H34 M17 20 L10 25 H8" fill="none" stroke="currentColor" strokeWidth="0.9" />
          <path d="M36 9h9M1 25h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        </>
      )}
      {look === 'chips' && (
        <>
          <path d="M23 13 L27 9 H31 M17 21 L14 26 H12" fill="none" stroke={color} strokeWidth="0.9" />
          <rect x="31" y="6" width="15" height="6" rx="3" fill={wash(color, 0.15)} stroke={color} strokeWidth="0.8" />
          <rect x="1" y="23" width="11" height="6" rx="3" fill={wash(color, 0.15)} stroke={color} strokeWidth="0.8" />
        </>
      )}
      {look === 'numbers' && (
        <>
          <path d="M23 13 L28 8 M15 22 L11 27" stroke={color} strokeWidth="0.9" />
          <circle cx="29" cy="7" r="2.6" fill={color} />
          <circle cx="10" cy="28" r="2.6" fill={color} />
          <circle cx="35" cy="20" r="1.8" fill={color} />
          <circle cx="35" cy="26" r="1.8" fill={color} />
          <path d="M39 20h7M39 26h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        </>
      )}
    </svg>
  )
}

function ColorRow({ color, onPick, label, figure }: { color: string; onPick: (color: string) => void; label: string; figure: FigureCanvas | null }) {
  const { t } = useTranslation('properties')
  return (
    <PropRow id="Preset" label={t('callout.preset')} wide>
      <PresetPicker
        groups={presetGroups()}
        row={ROW}
        look={swatchLook}
        isOn={(preset) => preset.color === color.toLowerCase()}
        onPick={(preset) => onPick(preset.color)}
        columns={6}
        customLabel={t('callout.customColor')}
        custom={<ColorInput label={label} value={color} onChange={(next) => next && onPick(next)} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
      />
    </PropRow>
  )
}

type Props = {
  figure: FigureCanvas | null
  callout: SelectionInfo
  onBack: () => void
}

export function CalloutProperties({ figure, callout, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const expanded = useExpandedControls()
  const info = callout.callout
  if (!info) return null
  const detach = (
    <div className="border-t border-border p-3">
      <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => void detachCalloutWithUndo(toasts, figure)}>
        <Unlink aria-hidden="true" />
        {info.kind === 'inset' ? t('callout.detachZoomInset') : t('callout.detachLabeledIcon')}
      </Button>
    </div>
  )

  if (info.kind === 'labels') {
    const { settings, labels } = info
    return (
      <>
        <PropertiesHeader backLabel={t('callout.backToBlocks')} picture={<Tags />} name={t('callout.labeledIcon')} onBack={onBack} />
        <div className="px-3 pt-1 pb-3">
          <PropRows className="rounded-lg border border-border bg-muted/40">
            {labels.map((label, i) => (
              <PropRow key={i} id={`Label ${i + 1}`} label={settings.look === 'numbers' ? `${i + 1}` : t('callout.labelN', { n: i + 1 })}>
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  <LiveScriptField label={t('callout.labelN', { n: i + 1 })} value={label} placeholder={t('callout.label')} onType={(next) => figure?.setCalloutLabel(i, next.text, next.runs)} className="min-w-0 flex-1" />
                  <IconButton icon={Minus} label={labels.length < 2 ? t('callout.aLabeledIconKeeps') : t('callout.removeLabelN', { n: i + 1 })} disabled={labels.length < 2} onClick={() => removeLabelWithUndo(toasts, figure, i)} />
                </div>
              </PropRow>
            ))}
            <PropRow id="Labels" label={t('callout.labels')}>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">{t('callout.labelCount', { count: labels.length })}</span>
                <Button variant="secondary" size="sm" className="gap-1.5" onClick={() => figure?.addCalloutLabel()}>
                  <Plus aria-hidden="true" />
                  {t('callout.addLabel')}
                </Button>
              </div>
            </PropRow>
          </PropRows>
        </div>
        <PropRows className="border-t border-border pt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
          <PropRow id="Style" label={t('callout.style')} wide>
            <div role="group" aria-label={t('callout.labeledIconStyle')} className="grid w-full grid-cols-3 gap-1.5">
              {LABEL_LOOKS.map((look) => (
                <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setLabels({ look: look.id })}>
                  <LabelLookPicture look={look.id} color={settings.color} />
                </Tile>
              ))}
            </div>
          </PropRow>
          <ColorRow color={settings.color} label={t('callout.labeledIconColor')} figure={figure} onPick={(color) => figure?.setLabels({ color })} />
        </PropRows>
        {detach}
      </>
    )
  }

  const { settings, insetSize, markerSize } = info
  return (
    <>
      <PropertiesHeader backLabel={t('callout.backToBlocks')} picture={<ZoomIn />} name={t('callout.zoomInset')} onBack={onBack} />
      <PropRows className="pt-1 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Style" label={t('callout.style')} wide>
          <div className="flex w-full flex-col gap-1.5">
            <div role="group" aria-label={t('callout.zoomInsetStyle')} className="grid w-full grid-cols-3 gap-1.5">
              {INSET_LOOKS.map((look) => (
                <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setInset({ look: look.id })}>
                  <InsetLookPicture look={look.id} color={settings.color} />
                </Tile>
              ))}
            </div>
          </div>
        </PropRow>
        <PropRow id="Shows" label={t('callout.shows')}>
          <SegmentedToggle label={t('callout.whatTheInsetShows')} options={shows()} value={settings.shows} onValueChange={(shows) => figure?.setInset({ shows })} showLabels className="h-8 flex-1" />
        </PropRow>
        <ColorRow color={settings.color} label={t('callout.zoomInsetColor')} figure={figure} onPick={(color) => figure?.setInset({ color })} />
        <PropRow id="Inset" label={t('callout.inset')}>
          <Slider look={expanded ? 'bar' : undefined} label={t('callout.insetSize')} hideLabel min={INSET_SIZE_RANGE.min} max={INSET_SIZE_RANGE.max} value={Math.round(insetSize)} unit={t('callout.px')} onValueChange={(size) => figure?.setInsetSizes({ inset: size }, MERGE_INSET_SIZE)} className="min-w-0 flex-1" />
        </PropRow>
        <PropRow id="Marker" label={t('callout.marker')}>
          <Slider look={expanded ? 'bar' : undefined} label={t('callout.markerSize')} hideLabel min={MARKER_SIZE_RANGE.min} max={MARKER_SIZE_RANGE.max} value={Math.round(markerSize)} unit={t('callout.px')} onValueChange={(size) => figure?.setInsetSizes({ marker: size }, MERGE_MARKER_SIZE)} className="min-w-0 flex-1" />
        </PropRow>
        <PropRow id="Zoom" label={t('callout.zoom')}>
          <NumberField label={t('callout.zoom')} value={insetSize / markerSize} suffix="×" min={insetSize / MARKER_SIZE_RANGE.max} max={insetSize / MARKER_SIZE_RANGE.min} onCommit={(zoom) => figure?.setInsetSizes({ marker: insetSize / zoom })} className="min-w-0 flex-1" />
        </PropRow>
        {settings.look === 'frame' && (
          <PropRow id="Tag" label={t('callout.tag')}>
            <SegmentedToggle label={t('callout.zoomTag')} options={shown()} value={settings.tag ? 'shown' : 'hidden'} onValueChange={(value) => figure?.setInset({ tag: value === 'shown' })} showLabels className="h-8 flex-1" />
          </PropRow>
        )}
        <PropRow id="Caption" label={t('callout.caption')}>
          <SegmentedToggle label={t('callout.caption')} options={shown()} value={settings.captionShown ? 'shown' : 'hidden'} onValueChange={(value) => figure?.setInset({ captionShown: value === 'shown' })} showLabels className="h-8 flex-1" />
        </PropRow>
        {settings.captionShown && (
          <PropRow id="Text" label={t('callout.text')}>
            <LiveScriptField label={t('callout.captionText')} value={{ text: settings.caption, runs: settings.captionStyles }} placeholder={t('callout.caption')} onType={(next) => figure?.setInset({ caption: next.text, captionStyles: next.runs }, MERGE_INSET_CAPTION)} className="min-w-0 flex-1" />
          </PropRow>
        )}
      </PropRows>
      {detach}
    </>
  )
}
