import { useTranslation } from '@biofigure-lab/i18n/react'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { Crop, RefreshCw, RotateCcw, type LucideIcon } from 'lucide-react'

import type { SelectionInfo } from '../editor/FigureCanvas'
import { PropertiesHeader, PropNote, PropRow, PropRows, SizeRow, type SizeChange } from './properties-pane'

function ActionTile({ icon: Icon, label, disabled, onClick }: { icon: LucideIcon; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md border border-border-strong bg-panel text-xs text-foreground transition-colors duration-(--duration-instant) hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-panel"
    >
      <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
      {label}
    </button>
  )
}

export type PicturePropertiesProps = {
  selection: SelectionInfo
  src?: string
  onBack: () => void
  onCrop: () => void
  onReplace: () => void
  onResetCrop: () => void
  onCorners: (radius: number) => void
  onOpacity: (opacity: number) => void
  onResize: (change: SizeChange, keepProportions: boolean) => void
}

export function PictureProperties({ selection, src, onBack, onCrop, onReplace, onResetCrop, onCorners, onOpacity, onResize }: PicturePropertiesProps) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  const info = selection.picture
  if (!info) return null
  const look = expanded ? 'bar' : 'line'
  const locked = selection.locked
  return (
    <>
      <PropertiesHeader
        backLabel={t('picture.backToUploads')}
        picture={src ? <img src={src} alt="" className="size-full rounded-sm object-cover ring-1 ring-border" /> : undefined}
        name={selection.name}
        onBack={onBack}
      />
      <div className="flex gap-2 px-3 pt-1 pb-4">
        <ActionTile icon={Crop} label={t('picture.crop')} disabled={locked || info.missing} onClick={onCrop} />
        <ActionTile icon={RefreshCw} label={t('picture.replace')} disabled={locked} onClick={onReplace} />
        {info.cropped && <ActionTile icon={RotateCcw} label={t('picture.resetCrop')} disabled={locked} onClick={onResetCrop} />}
      </div>
      <div className="mx-3 border-t" />
      <PropRows className="pt-4">
        <PropRow id="Corners" label={t('picture.corners')}>
          <Slider label={t('picture.corners')} hideLabel look={look} value={Math.round(selection.cornerRadius ?? 0)} min={0} max={Math.max(1, Math.floor(info.maxCorner))} unit={t('picture.px')} onValueChange={onCorners} disabled={locked} className="w-full min-w-0 flex-1" />
        </PropRow>
        <PropRow id="Opacity" label={t('picture.opacity')}>
          <Slider label={t('picture.opacity')} hideLabel look={look} value={Math.round(selection.opacity * 100)} min={0} max={100} unit="%" onValueChange={(value) => onOpacity(value / 100)} disabled={locked} className="w-full min-w-0 flex-1" />
        </PropRow>
        <SizeRow width={selection.width} height={selection.height} onResize={onResize} />
        {info.missing && <PropNote>{t('picture.notHere')}</PropNote>}
      </PropRows>
    </>
  )
}
