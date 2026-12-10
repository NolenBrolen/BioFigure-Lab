import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { FontPicker, type FontOption } from '@biofigure-lab/ui/components/text-controls/FontPicker'
import { Tooltip } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { ArrowDown, ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'

import type { FigureCanvas, FramesInfo, SelectionInfo } from '../editor/FigureCanvas'
import { toHex } from '../editor/color'
import { FONTS, fontCategoryName, fontStack } from '../editor/fonts'
import { FRAME_STYLES, directionOf, gapOf, type CaptionPlace, type FrameStyle } from '../editor/icon-card'
import { TextStyleControls } from './TextView'
import { LiveTextArea, NumberField } from './fields'
import { CaptionPicture, StylePicture } from './frame-pictures'
import { PropRow, PropRows } from './properties-pane'
import { Presets, RoundCorner } from './ShapeProperties'

const tp = tFor('properties')

const MERGE_FRAME_GAP = 'frame-gap'

type StyleId = FrameStyle | 'none'

const styles = (): readonly { id: StyleId; name: string }[] => [{ id: 'none', name: tp('frame.noFrame') }, ...FRAME_STYLES]

const captions = (): readonly { id: CaptionPlace; name: string; short: string }[] => [
  { id: 'none', name: tp('frame.noCaption'), short: tp('frame.none') },
  { id: 'below', name: tp('frame.underTheFrame'), short: tp('frame.under') },
  { id: 'inside', name: tp('frame.insideUnderTheIcon'), short: tp('frame.inside') },
  { id: 'beside', name: tp('frame.besideTheIcon'), short: tp('frame.beside') },
]

const CAPTION_FITS: Record<FrameStyle, readonly CaptionPlace[]> = {
  tile: ['none', 'below', 'inside', 'beside'],
  outlined: ['none', 'below', 'inside', 'beside'],
  circle: ['none', 'below'],
  chip: ['none', 'below', 'beside'],
  header: ['none', 'inside'],
}

const captionWhy = (): Partial<Record<FrameStyle, string>> => ({
  circle: tp('frame.whyCircle'),
  chip: tp('frame.whyChip'),
  header: tp('frame.whyHeader'),
})

const ROW_PRESETS = [
  'Blue',
  'Sky',
  'Teal',
  'Olive',
  'Yellow',
  'Orange',
  'Vermilion',
  'Purple',
  'Blue, outline',
  'Teal, outline',
  'Orange, outline',
  'Purple, outline',
  'Gray',
  'White',
  'Outline only',
]

const PX_PER_PT = 96 / 72
const FONT_OPTIONS: FontOption[] = FONTS.map((font) => ({ name: font.name, get category() { return fontCategoryName(font.category) }, family: fontStack(font) }))

function PaddingIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" strokeDasharray="2.5 3" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
    </svg>
  )
}

const FRAME_TIP = 'add-frame'
const HIGH = 'high'

export function Tile({ name, short, on, off = false, why, tip, onClick, children }: { name: string; short: string; on: boolean; off?: boolean; why?: string; tip?: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip label={(off && why) || name} side="top">
      <button
        type="button"
        aria-label={name}
        aria-pressed={on}
        data-feature-tip-show={tip}
        data-feature-tip-dot={tip && HIGH}
        aria-disabled={off || undefined}
        aria-description={off ? why : undefined}
        onClick={off ? undefined : onClick}
        className={cn(
          'flex min-w-0 flex-col items-center gap-0.5 rounded-md border px-1 pt-1.5 pb-1 transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-ring',
          on ? 'border-primary/25 bg-primary-subtle text-primary-subtle-foreground' : 'border-border-strong bg-panel text-muted-foreground',
          off ? 'cursor-default opacity-40' : on ? 'hover:bg-primary-subtle-hover' : 'hover:bg-muted hover:text-foreground',
        )}
      >
        <span className="block h-9 w-full">{children}</span>
        <span className="truncate text-[11px] leading-tight">{short}</span>
      </button>
    </Tooltip>
  )
}

function SmallField({ label, off = false, children }: { label: string; off?: boolean; children: ReactNode }) {
  return (
    <div inert={off} aria-disabled={off || undefined} className={cn('flex min-w-0 flex-col gap-1', off && 'opacity-50')}>
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

export function CustomRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex min-w-0 items-center">{children}</div>
    </div>
  )
}

type Props = {
  figure: FigureCanvas | null
  icon: SelectionInfo
}

export function FrameStyleTiles({ figure, icon, className, onPicked }: Props & { className?: string; onPicked?: () => void }) {
  const { t } = useTranslation('properties')
  const style = icon.frame?.style ?? 'none'
  const pick = (id: StyleId) => {
    if (id === 'none') figure?.removeFrame()
    else figure?.addFrame(id)
    onPicked?.()
  }
  return (
    <div role="group" aria-label={t('frame.frameStyle')} className={cn('grid w-full grid-cols-3 gap-1.5', className)}>
      {styles().map((each) => (
        <Tile key={each.id} name={each.name} short={each.name} on={style === each.id} tip={each.id === 'tile' ? FRAME_TIP : undefined} onClick={() => pick(each.id)}>
          <StylePicture style={each.id} />
        </Tile>
      ))}
    </div>
  )
}

function TogetherRows({ figure, frame }: { figure: FigureCanvas | null; frame: NonNullable<SelectionInfo['frame']> }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  return (
    <>
      <PropRow id="Gap" label={t('frame.gap')}>
        <Slider look={expanded ? 'bar' : undefined} label={t('frame.gapBetweenIcons')} hideLabel min={0} max={48} value={Math.round(gapOf(frame))} unit={t('frame.px')} onValueChange={(gap) => figure?.setFrame({ gap }, MERGE_FRAME_GAP)} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Direction" label={t('frame.direction')}>
        <SegmentedToggle
          label={t('frame.direction')}
          showLabels
          options={[
            { value: 'across', label: t('frame.across'), icon: ArrowRight },
            { value: 'down', label: t('frame.down'), icon: ArrowDown },
          ]}
          value={directionOf(frame)}
          onValueChange={(direction) => figure?.setFrame({ direction })}
          className="h-9 min-w-0 flex-1"
        />
      </PropRow>
    </>
  )
}

export function FrameRows({ figure, icon }: Props) {
  const { t } = useTranslation('properties')
  const frame = icon.frame ?? undefined

  return (
    <>
      <PropRow id="Style" label={t('frame.style')} wide>
        <FrameStyleTiles figure={figure} icon={icon} />
      </PropRow>
      <PropRow id="Preset" label={t('frame.preset')} wide off={!frame}>
        <Presets
          fill={frame?.fill ?? ''}
          stroke={frame?.outline ?? undefined}
          open={false}
          rowNames={ROW_PRESETS}
          columns={8}
          onPick={(preset) => figure?.setFrame({ fill: preset.fill || null, outline: preset.stroke, text: preset.text })}
          custom={
            <>
              <CustomRow label={t('frame.fill')}>
                <ColorInput label={t('frame.frameFill')} look="fill" value={toHex(frame?.fill ?? undefined)} noneLabel={t('frame.noFill')} onChange={(fill) => figure?.setFrame({ fill })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />
              </CustomRow>
              <CustomRow label={t('frame.outline')}>
                <ColorInput label={t('frame.frameOutline')} look="outline" value={toHex(frame?.outline ?? undefined)} noneLabel={t('frame.noOutline')} onChange={(outline) => figure?.setFrame({ outline })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />
              </CustomRow>
            </>
          }
        />
      </PropRow>
      <PropRow id="Caption" label={t('frame.caption')} wide off={!frame}>
        <div role="group" aria-label={t('frame.caption')} className="grid w-full grid-cols-4 gap-1.5">
          {captions().map((place) => (
            <Tile
              key={place.id}
              name={place.name}
              short={place.short}
              on={frame?.caption === place.id}
              off={frame !== undefined && !CAPTION_FITS[frame.style].includes(place.id)}
              why={frame && captionWhy()[frame.style]}
              onClick={() => figure?.setFrame({ caption: place.id })}
            >
              <CaptionPicture place={place.id} />
            </Tile>
          ))}
        </div>
      </PropRow>
      <PropRow id="Corners and padding" label={t('frame.cornersAndPadding')} wide hideLabel off={!frame}>
        <div className="grid w-full grid-cols-2 gap-3">
          <SmallField label={t('frame.corners')} off={frame !== undefined && frame.shape !== 'rounded' && frame.shape !== 'square'}>
            <NumberField label={t('frame.cornerRadius')} prefix={<RoundCorner />} value={frame?.shape === 'square' ? 0 : (frame?.corners ?? 0)} suffix={t('frame.px')} min={0} max={200} onCommit={(corners) => figure?.setFrame({ corners, shape: corners === 0 ? 'square' : 'rounded' })} className="w-full" />
          </SmallField>
          <SmallField label={t('frame.padding')}>
            <NumberField label={t('frame.padding')} prefix={<PaddingIcon />} value={frame?.padding ?? 0} suffix={t('frame.px')} min={0} max={200} onCommit={(padding) => figure?.setFrame({ padding })} className="w-full" />
          </SmallField>
        </div>
      </PropRow>
      {frame && (icon.framedIcons ?? 0) > 1 && <TogetherRows figure={figure} frame={frame} />}
    </>
  )
}

export function CaptionTextRows({ figure, icon }: Props) {
  const { t } = useTranslation('properties')
  const frame = icon.frame
  if (!frame) return null
  return (
    <>
      <PropRows className="pb-0">
        <PropRow id="Text" label={t('frame.text')} wide>
          <LiveTextArea label={t('frame.captionText')} value={frame.captionText} placeholder={icon.name} rows={3} enterIsNewLine onType={(text) => figure?.setCaption(text)} onDone={() => undefined} className="w-full" />
        </PropRow>
      </PropRows>
      <TextStyleControls figure={figure} style={frame.captionStyle} forCaption className="pb-3" />
    </>
  )
}

export function MultiFrameRows({ figure, frames, used }: { figure: FigureCanvas | null; frames: FramesInfo; used?: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  return (
    <>
      <PropRow id="Frame style" label={t('frame.frameStyle')} wide>
        <div role="group" aria-label={t('frame.frameStyle')} className="grid w-full grid-cols-3 gap-1.5">
          {FRAME_STYLES.map((each) => (
            <Tile key={each.id} name={each.name} short={each.name} on={frames.style === each.id} tip={each.id === 'tile' ? FRAME_TIP : undefined} onClick={() => figure?.addFrame(each.id)}>
              <StylePicture style={each.id} />
            </Tile>
          ))}
        </div>
      </PropRow>
      <PropRow id="Frame fill" label={t('frame.frameFill')}>
        <ColorInput label={t('frame.frameFill')} look="fill" value={toHex(frames.fill ?? undefined)} mixed={frames.fill === undefined} noneLabel={t('frame.noFill')} onChange={(fill) => figure?.setFrame({ fill })} used={used} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Frame outline" label={t('frame.frameOutline')}>
        <ColorInput label={t('frame.frameOutline')} look="outline" value={toHex(frames.outline ?? undefined)} mixed={frames.outline === undefined} noneLabel={t('frame.noOutline')} onChange={(outline) => figure?.setFrame({ outline })} used={used} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Corners" label={t('frame.corners')}>
        <NumberField className="w-[5.5rem]" label={t('frame.cornerRadius')} value={frames.corners} suffix={t('frame.px')} min={0} max={200} onCommit={(corners) => figure?.setFrame({ corners, shape: corners === 0 ? 'square' : 'rounded' })} />
      </PropRow>
      <PropRow id="Padding" label={t('frame.padding')}>
        <NumberField className="w-[5.5rem]" label={t('frame.padding')} value={frames.padding} suffix={t('frame.px')} min={0} max={200} onCommit={(padding) => figure?.setFrame({ padding })} />
      </PropRow>
      <PropRow id="Caption font" label={t('frame.captionFont')} wide>
        <FontPicker fonts={FONT_OPTIONS} value={frames.font ?? ''} label={t('frame.captionFont')} onValueChange={(font) => void figure?.setCaptionStyle({ font })} className="w-full" />
      </PropRow>
      <PropRow id="Caption size" label={t('frame.captionSize')}>
        <NumberField className="w-[5.5rem]" label={t('frame.captionSize')} value={frames.size === undefined ? undefined : Math.round((frames.size / PX_PER_PT) * 10) / 10} suffix={t('frame.pt')} min={4} max={200} onCommit={(size) => void figure?.setCaptionStyle({ size: size * PX_PER_PT })} />
      </PropRow>
    </>
  )
}
