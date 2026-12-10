import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { MAX_BEND } from '@biofigure-lab/ui/lib/arrow-geometry'
import { FlipVertical2, Sparkles } from 'lucide-react'

import { toHex } from '../editor/color'
import { DEFAULT_STROKE } from '../editor/shapes'
import { MIN_ARROW_WIDTH, type ArrowStyleChange, type FigureCanvas, type SelectionInfo, type StyleChange } from '../editor/FigureCanvas'
import { CustomRow } from './FrameProperties'
import { NumberOrSlider, OpacityRow, PropRow, PropRows } from './properties-pane'
import { presetGroupName, presetName } from '../editor/panel-block'
import { LookSwatch, PRESET_GROUPS, PresetPicker, Thickness, type SwatchLook } from './ShapeProperties'

type Props = {
  arrow: SelectionInfo
  onChange: (patch: StyleChange) => void
  usedColors?: () => readonly string[]
  onBend?: (bend: number | undefined) => void
  onStyle?: (change: ArrowStyleChange) => void
}

export type ArrowPreset = { id: string; name: string; color: string; outline?: string }

const arrowPreset = (id: string, color: string, outline?: string): ArrowPreset => ({ id, get name() { return presetName(this.id) }, color, ...(outline !== undefined && { outline }) })

const shapePresets = (group: string) => PRESET_GROUPS.find((each) => each.id === group)?.presets ?? []

export const ARROW_PRESET_GROUPS: readonly { id: string; name: string; presets: readonly ArrowPreset[] }[] = [
  {
    id: 'Neutral',
    get name() { return presetGroupName(this.id) },
    presets: [
      arrowPreset('Default', DEFAULT_STROKE),
      arrowPreset('Black', '#000000'),
    ],
  },
  { id: 'Plain', get name() { return presetGroupName(this.id) }, presets: shapePresets('Bold').map((preset) => arrowPreset(preset.id.replace(', bold', ''), preset.fill)) },
  { id: 'Bold', get name() { return presetGroupName(this.id) }, presets: shapePresets('Bold').map((preset) => arrowPreset(preset.id, preset.fill, preset.stroke)) },
  { id: 'Light', get name() { return presetGroupName(this.id) }, presets: shapePresets('Light').map((preset) => arrowPreset(`${preset.id}, light`, preset.fill, preset.stroke)) },
]

const ROW_NAMES = ['Default', 'Blue, bold', 'Vermilion, bold', 'Orange, bold', 'Teal, bold']
const ROW_PRESETS = ROW_NAMES.flatMap((name) => ARROW_PRESET_GROUPS.flatMap((group) => group.presets).find((preset) => preset.id === name) ?? [])

const presetLook = (preset: ArrowPreset): SwatchLook => ({ fill: preset.color, stroke: preset.outline ?? preset.color, text: 'transparent' })

function presetOn(arrow: SelectionInfo): (preset: ArrowPreset) => boolean {
  const color = toHex(arrow.stroke)?.toLowerCase()
  const outline = arrow.arrowStyle?.outline ? toHex(arrow.arrowStyle.outline)?.toLowerCase() : undefined
  return (preset) => color === preset.color && outline === preset.outline
}

function CustomColors({ arrow, onChange, onStyle, usedColors }: Pick<Props, 'arrow' | 'onChange' | 'onStyle' | 'usedColors'>) {
  const { t } = useTranslation('properties')
  const style = arrow.arrowStyle ?? { outlineWidth: 0 }
  return (
    <>
      <CustomRow label={t('arrow.color')}>
        <ColorInput label={t('arrow.color')} look="fill" value={toHex(arrow.stroke)} onChange={(stroke) => stroke && onChange({ stroke })} used={usedColors} className="min-w-0 flex-1" />
      </CustomRow>
      <CustomRow label={t('arrow.outline')}>
        <ColorInput
          label={t('arrow.outline')}
          look="outline"
          noneLabel={t('arrow.noOutline')}
          value={style.outline ? toHex(style.outline) : undefined}
          onChange={(picked) => onStyle?.({ outline: picked || undefined })}
          used={usedColors}
          className="min-w-0 flex-1"
          aside={<NumberOrSlider label={t('arrow.outlineWidth')} showLabel value={style.outline ? style.outlineWidth : 0} suffix={t('arrow.px')} max={50} sliderMax={20} onCommit={(outlineWidth) => onStyle?.({ outlineWidth })} className="w-[3.75rem] shrink-0" />}
        />
      </CustomRow>
    </>
  )
}

export function ArrowStyleGrid({ figure, arrow }: { figure: FigureCanvas; arrow: SelectionInfo }) {
  const { t } = useTranslation('properties')
  const isOn = presetOn(arrow)
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t('arrow.custom')} className="flex flex-col gap-2 border-b border-border pb-3">
        <span className="text-xs text-muted-foreground">{t('arrow.custom')}</span>
        <CustomColors arrow={arrow} onChange={(patch) => figure.change(patch)} onStyle={(change) => figure.setArrowStyle(change)} usedColors={() => figure.usedColors()} />
      </div>
      <div className="grid grid-cols-[auto_repeat(16,22px)] items-center gap-1">
        {ARROW_PRESET_GROUPS.map((group) => (
          <div key={group.id} role="group" aria-label={group.name} className="contents">
            <span className="pr-2 text-xs text-muted-foreground">{group.name}</span>
            {group.presets.map((preset) => (
              <LookSwatch key={preset.id} preset={preset} look={presetLook(preset)} on={isOn(preset)} blank={false} onPick={(picked) => figure.setArrowStyle({ color: picked.color, outline: picked.outline })} />
            ))}
            {group.presets.length < 16 && <span style={{ gridColumn: `span ${16 - group.presets.length}` }} />}
          </div>
        ))}
      </div>
    </div>
  )
}

export function ArrowProperties({ arrow, onChange, usedColors, onBend, onStyle }: Props) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const curved = arrow.arrowLook?.route === 'curved'
  const auto = arrow.arrowLook?.bend === undefined
  const bend = arrow.arrowBend ?? 0
  const title = arrow.plainLine?.end === 'none' ? t('arrow.selectedLine') : t('arrow.selectedArrow')
  return (
    <section aria-label={title} className="border-t">
      <h3 className="section-label flex h-7 items-center px-3 pt-2">{title}</h3>
      <PropRows className="pt-1">
        <PropRow id="Preset" label={t('arrow.preset')}>
          <PresetPicker
            groups={ARROW_PRESET_GROUPS}
            row={ROW_PRESETS}
            look={presetLook}
            isOn={presetOn(arrow)}
            onPick={(preset) => onStyle?.({ color: preset.color, outline: preset.outline })}
            custom={<CustomColors arrow={arrow} onChange={onChange} onStyle={onStyle} usedColors={usedColors} />}
          />
        </PropRow>
        <PropRow id="Thickness" label={t('arrow.thickness')}>
          <NumberOrSlider label={t('arrow.thickness')} showLabel={expanded} prefix={<Thickness />} value={arrow.strokeWidth ?? 0} suffix={t('arrow.px')} min={expanded ? 1 : MIN_ARROW_WIDTH} max={200} sliderMax={40} onCommit={(strokeWidth) => onChange({ strokeWidth })} className="w-[5.5rem] shrink-0" />
        </PropRow>
        {curved && (
          <PropRow id="Curve" label={t('arrow.curve')}>
            <Slider
              label={t('arrow.curveStrength')}
              hideLabel
              showField={false}
              value={Math.round((Math.abs(bend) / MAX_BEND) * 100)}
              min={0}
              max={100}
              unit="%"
              onValueChange={(percent) => onBend?.((bend < 0 ? -1 : 1) * (percent / 100) * MAX_BEND)}
              className="min-w-0 flex-1"
            />
            <IconButton icon={FlipVertical2} label={t('arrow.flipCurve')} onClick={() => onBend?.(-bend)} />
            <IconButton icon={Sparkles} label={t('arrow.automaticCurve')} pressed={auto} onClick={() => !auto && onBend?.(undefined)} />
          </PropRow>
        )}
        <OpacityRow opacity={arrow.opacity} onChange={(opacity) => onChange({ opacity })} />
      </PropRows>
    </section>
  )
}
