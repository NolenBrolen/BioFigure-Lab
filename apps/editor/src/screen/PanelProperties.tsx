import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { layerKindIcon } from '@biofigure-lab/ui/components/layers-panel/LayersPanel'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { Eye, EyeOff, LayoutPanelTop, Ungroup } from 'lucide-react'

import type { FigureCanvas, PanelContent, SelectionInfo } from '../editor/FigureCanvas'
import { PADDING_RANGE, PANEL_STYLES, PRESET_GROUPS, ROW_PRESETS, presetLook, type PanelPreset } from '../editor/panel-block'
import { LiveScriptField } from './fields'
import { Tile } from './FrameProperties'
import { detachPanelWithUndo } from './detach-panel'
import { PanelLookPicture } from './panel-pictures'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { PresetPicker } from './ShapeProperties'
import { SlideLettersRows } from './SlideLetters'

const tp = tFor('properties')

const MERGE_PANEL_TITLE = 'panel-title'
const MERGE_PANEL_PADDING = 'panel-padding'

const titleShown = () => [
  { value: 'shown', label: tp('panel.shown'), icon: Eye },
  { value: 'hidden', label: tp('panel.hidden'), icon: EyeOff },
] as const

const swatchLook = (preset: PanelPreset) => {
  const look = presetLook(preset)
  return { fill: look.fill, stroke: look.outline, text: look.text }
}

function ContentsList({ contents, onSelect }: { contents: readonly PanelContent[]; onSelect: (id: string) => void }) {
  const { t } = useTranslation('properties')
  const count = contents.length === 0 ? t('panel.empty') : t('panel.objectCount', { count: contents.length })
  return (
    <section aria-label={t('panel.contents')} className="border-t border-border px-3 pt-2.5 pb-3">
      <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
        <span>{t('panel.contents')}</span>
        <span>{count}</span>
      </div>
      {contents.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('panel.dragThingsOntoThe')}</p>
      ) : (
        <ul className="flex flex-col">
          {contents.map((item) => {
            const Icon = layerKindIcon[item.kind]
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-1.5 text-left text-sm transition-colors duration-(--duration-instant) hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 truncate">{item.name}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

type Props = {
  figure: FigureCanvas | null
  panel: SelectionInfo
  onBack: () => void
}

export function PanelProperties({ figure, panel, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const expanded = useExpandedControls()
  const settings = panel.panel
  if (!settings) return null
  const color = settings.color.toLowerCase()
  return (
    <>
      <PropertiesHeader backLabel={t('panel.backToBlocks')} picture={<LayoutPanelTop />} name={t('panel.panel')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <PropRows className="rounded-lg border border-border bg-muted/40">
          <PropRow id="Title" label={t('panel.title')}>
            <SegmentedToggle
              label={t('panel.title')}
              options={titleShown()}
              value={settings.titleShown ? 'shown' : 'hidden'}
              onValueChange={(value) => figure?.setPanel({ titleShown: value === 'shown' })}
              showLabels
              className="h-8 flex-1"
            />
          </PropRow>
          {settings.titleShown && (
            <PropRow id="Text" label={t('panel.text')}>
              <LiveScriptField label={t('panel.titleText')} value={{ text: settings.title, runs: settings.titleStyles }} placeholder={t('panel.panel')} onType={(next) => figure?.setPanel({ title: next.text, titleStyles: next.runs }, MERGE_PANEL_TITLE)} className="min-w-0 flex-1" />
            </PropRow>
          )}
          <PropRow id="Letter" label={t('panel.letter')}>
            <SegmentedToggle label={t('panel.panelLetter')} options={titleShown()} value={settings.letter ? 'shown' : 'hidden'} onValueChange={(value) => figure?.setPanel({ letter: value === 'shown' })} showLabels className="h-8 flex-1" />
          </PropRow>
          {settings.letter && panel.letters && <SlideLettersRows figure={figure} letters={panel.letters} />}
        </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Style" label={t('panel.style')} wide>
          <div role="group" aria-label={t('panel.panelStyle')} className="grid w-full grid-cols-3 gap-1.5">
            {PANEL_STYLES.map((style) => (
              <Tile key={style.id} name={style.name} short={style.name} on={settings.style === style.id} onClick={() => figure?.setPanel({ style: style.id })}>
                <PanelLookPicture style={style.id} color={settings.color} strong={settings.strong} />
              </Tile>
            ))}
          </div>
        </PropRow>
        <PropRow id="Preset" label={t('panel.preset')} wide>
          <PresetPicker
            groups={PRESET_GROUPS}
            row={ROW_PRESETS}
            look={swatchLook}
            isOn={(preset) => preset.color === color && preset.strong === settings.strong}
            onPick={(preset) => figure?.setPanel({ color: preset.color, strong: preset.strong })}
            columns={8}
            customLabel={t('panel.customColor')}
            custom={<ColorInput label={t('panel.panelColor')} value={settings.color} onChange={(next) => next && figure?.setPanel({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
          />
        </PropRow>
        <PropRow id="Padding" label={t('panel.padding')}>
          <Slider
            look={expanded ? 'bar' : undefined}
            label={t('panel.padding')}
            hideLabel
            min={PADDING_RANGE.min}
            max={PADDING_RANGE.max}
            value={Math.round(settings.padding)}
            unit={t('panel.px')}
            onValueChange={(padding) => figure?.setPanel({ padding }, MERGE_PANEL_PADDING)}
            className="min-w-0 flex-1"
          />
        </PropRow>
      </PropRows>
      <ContentsList contents={settings.contents} onSelect={(id) => figure?.selectLayer(id)} />
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachPanelWithUndo(toasts, figure)}>
          <Ungroup aria-hidden="true" />
          {t('panel.detachPanel')}
        </Button>
      </div>
    </>
  )
}
