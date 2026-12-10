import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Ruler, Unlink } from 'lucide-react'
import { useMemo } from 'react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { SCALE_BAR_LOOKS, SCALE_TEXT, SCALE_THICK, SCALE_UNITS, scaleBarSvg, type ScaleBarLook, type ScaleBarSettings, type ScaleLabel } from '../editor/scale-bar'
import { presetName } from '../editor/panel-block'
import { NumberField } from './fields'
import { Tile } from './FrameProperties'
import { NumberOrSlider, PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { detachScaleBarWithUndo } from './scale-bar-actions'
import { PresetPicker } from './ShapeProperties'

const tp = tFor('properties')

const ID_ABOVE = 'above'
const ID_BELOW = 'below'
const ID_OFF = 'off'
const MERGE_SCALEBAR_THICK = 'scalebar-thick'
const MERGE_SCALEBAR_SIZE = 'scalebar-size'

type ColorPreset = { id: string; name: string; color: string }

const COLORS: readonly ColorPreset[] = [
  { id: 'White', get name() { return presetName(this.id) }, color: '#ffffff' },
  { id: 'Black', get name() { return presetName(this.id) }, color: '#000000' },
  { id: 'Blue', get name() { return presetName(this.id) }, color: '#0072b2' },
  { id: 'Sky blue', get name() { return presetName(this.id) }, color: '#56b4e9' },
  { id: 'Teal', get name() { return presetName(this.id) }, color: '#009e73' },
  { id: 'Yellow', get name() { return presetName(this.id) }, color: '#f0e442' },
  { id: 'Orange', get name() { return presetName(this.id) }, color: '#e69f00' },
  { id: 'Vermilion', get name() { return presetName(this.id) }, color: '#d55e00' },
  { id: 'Purple', get name() { return presetName(this.id) }, color: '#cc79a7' },
  { id: 'Gray', get name() { return presetName(this.id) }, color: '#71717a' },
  { id: 'Light gray', get name() { return presetName(this.id) }, color: '#d4d4d8' },
]
const COLOR_GROUPS = [
  { id: 'whiteAndBlack', get name() { return tp('scaleBar.whiteAndBlack') }, presets: COLORS.slice(0, 2) },
  { id: 'colors', get name() { return tp('scaleBar.colorsGroup') }, presets: COLORS.slice(2, 9) },
  { id: 'grays', get name() { return tp('scaleBar.grays') }, presets: COLORS.slice(9) },
]
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16)
  const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}
const swatchLook = (preset: ColorPreset) => {
  const l = luminance(preset.color)
  return { fill: preset.color, stroke: preset.color === '#ffffff' ? '#d4d4d8' : preset.color, text: 1.05 / (l + 0.05) >= (l + 0.05) / 0.06 ? '#ffffff' : '#18181b' }
}

const UNIT_OPTIONS = SCALE_UNITS.map((unit) => ({ value: unit, label: unit }))
const TICK_OPTIONS = [
  { value: 'ends', get label() { return tp('scaleBar.ends') } },
  { value: 'middle', get label() { return tp('scaleBar.plusMiddle') } },
] as const

function LookPicture({ settings, look }: { settings: ScaleBarSettings; look: ScaleBarLook }) {
  const svg = useMemo(
    () =>
      scaleBarSvg({ ...settings, look, color: '#000000', label: 'off', length: 10, scale: 6, thick: 3 })
        .replaceAll('"#000000"', '"currentColor"')
        .replace(/fill="rgb\(255,255,255\)" fill-opacity="[\d.]+"/, 'fill="currentColor" fill-opacity="0.18"')
        .replace(/stroke="rgb\(0,0,0\)" stroke-opacity="[\d.]+"/, 'stroke="currentColor" stroke-opacity="0.35"')
        // The ruler's halo would be white on the tile; the picture leaves it out.
        .replaceAll('"#ffffff"', '"none"'),
    [settings, look],
  )
  return <span aria-hidden="true" className="block size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
}

function LabelPicture({ at }: { at: ScaleLabel }) {
  return (
    <svg viewBox="0 0 40 24" className="size-full" aria-hidden="true">
      <rect x={8} y={at === 'below' ? 7 : at === 'off' ? 10.5 : 14} width={24} height={3} rx={0.5} fill="currentColor" />
      {at !== 'off' && <rect x={14} y={at === 'below' ? 14 : 7} width={12} height={2} rx={1} fill="currentColor" opacity={0.55} />}
    </svg>
  )
}

const LABEL_NAMES: Record<ScaleLabel, { name: string; short: string }> = {
  above: { get name() { return tp('scaleBar.labelAbove') }, get short() { return tp('scaleBar.above') } },
  below: { get name() { return tp('scaleBar.labelBelow') }, get short() { return tp('scaleBar.below') } },
  off: { get name() { return tp('scaleBar.labelOff') }, get short() { return tp('scaleBar.off') } },
}

const threeFigures = (value: number) => String(Number(value.toPrecision(3)))

type Props = { figure: FigureCanvas | null; bar: SelectionInfo; onBack: () => void }

export function ScaleBarProperties({ figure, bar, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const settings = bar.scaleBar
  if (!settings) return null
  const set = (change: Partial<ScaleBarSettings>, mergeKey?: string) => figure?.setScaleBar(change, mergeKey)
  return (
    <>
      <PropertiesHeader backLabel={t('scaleBar.backToBlocks')} picture={<Ruler />} name={t('scaleBar.scaleBar')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <PropRows className="rounded-lg border border-border bg-muted/40 px-2 py-2">
          <PropRow id="Length" label={t('scaleBar.length')}>
            <NumberField label={t('scaleBar.length')} suffix={settings.unit} value={settings.length} format={threeFigures} min={0.001} max={100000} onCommit={(length) => length > 0 && set({ length })} className="min-w-0 flex-1" />
          </PropRow>
          <PropRow id="Unit" label={t('scaleBar.unit')}>
            <SegmentedToggle label={t('scaleBar.unit')} options={UNIT_OPTIONS} value={settings.unit} onValueChange={(unit) => set({ unit })} showLabels className="h-8 min-w-0 flex-1" />
          </PropRow>
          <PropRow id="Scale" label={t('scaleBar.scale')}>
            <NumberField label={t('scaleBar.pagePixelsPer', { unit: settings.unit })} prefix={`1 ${settings.unit} =`} suffix={t('scaleBar.px')} value={settings.scale} format={threeFigures} min={0.01} max={10000} onCommit={(scale) => scale > 0 && set({ scale })} className="min-w-0 flex-1" />
          </PropRow>
        </PropRows>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Label" label={t('scaleBar.label')} wide>
          <div role="group" aria-label={t('scaleBar.scaleBarLabel')} className="grid w-full grid-cols-3 gap-1.5">
            {([ID_ABOVE, ID_BELOW, ID_OFF] as const).map((at) => (
              <Tile key={at} name={LABEL_NAMES[at].name} short={LABEL_NAMES[at].short} on={settings.label === at} onClick={() => set({ label: at })}>
                <LabelPicture at={at} />
              </Tile>
            ))}
          </div>
        </PropRow>
        <PropRow id="Style" label={t('scaleBar.style')} wide>
          <div role="group" aria-label={t('scaleBar.scaleBarStyle')} className="grid w-full grid-cols-3 gap-1.5">
            {SCALE_BAR_LOOKS.map((look) => (
              <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => set({ look: look.id })}>
                <LookPicture settings={settings} look={look.id} />
              </Tile>
            ))}
          </div>
        </PropRow>
        {settings.look === 'ruler' && (
          <PropRow id="Ticks" label={t('scaleBar.ticks')}>
            <SegmentedToggle label={t('scaleBar.ticks')} options={TICK_OPTIONS} value={settings.midTick ? 'middle' : 'ends'} onValueChange={(value) => set({ midTick: value === 'middle' })} showLabels className="h-8 flex-1" />
          </PropRow>
        )}
        <PropRow id="Color" label={t('scaleBar.color')} wide>
          <PresetPicker
            groups={COLOR_GROUPS}
            row={COLORS.slice(0, 5)}
            look={swatchLook}
            isOn={(preset) => preset.color === settings.color.toLowerCase()}
            onPick={(preset) => set({ color: preset.color })}
            columns={6}
            customLabel={t('scaleBar.customColor')}
            custom={<ColorInput label={t('scaleBar.scaleBarColor')} value={settings.color} onChange={(next) => next && set({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
          />
        </PropRow>
        <PropRow id="Thickness" label={t('scaleBar.thickness')}>
          <NumberOrSlider label={t('scaleBar.thickness')} value={settings.thick} suffix={t('scaleBar.px')} min={SCALE_THICK.min} max={SCALE_THICK.max} sliderMax={12} onCommit={(thick) => set({ thick }, MERGE_SCALEBAR_THICK)} className="w-24" />
        </PropRow>
        {settings.label !== 'off' && (
          <PropRow id="Text size" label={t('scaleBar.textSize')}>
            <NumberOrSlider label={t('scaleBar.textSize')} value={settings.size} suffix={t('scaleBar.px')} min={SCALE_TEXT.min} max={SCALE_TEXT.max} sliderMax={32} onCommit={(size) => set({ size }, MERGE_SCALEBAR_SIZE)} className="w-24" />
          </PropRow>
        )}
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => detachScaleBarWithUndo(toasts, figure)}>
          <Unlink aria-hidden="true" />
          {t('scaleBar.detachScaleBar')}
        </Button>
      </div>
    </>
  )
}
