import { useTranslation } from '@biofigure-lab/i18n/react'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react'

import { MAX_ZOOM, MIN_ZOOM } from '../editor/units'

const ZOOM_KEYS = { out: 'Mod+-', in: 'Mod+=', fit: 'Shift+1' }

type ZoomControlsProps = {
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onZoomFit: () => void
}

export function ZoomControls({ zoom, onZoomIn, onZoomOut, onZoomFit }: ZoomControlsProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-0.5 rounded-lg border bg-panel p-0.5 shadow-md">
        <IconButton icon={ZoomOut} label={t('canvas.zoomOut')} shortcut={ZOOM_KEYS.out} size="sm" tooltipSide="bottom" disabled={zoom <= MIN_ZOOM} onClick={onZoomOut} />
        <IconButton icon={ZoomIn} label={t('canvas.zoomIn')} shortcut={ZOOM_KEYS.in} size="sm" tooltipSide="bottom" disabled={zoom >= MAX_ZOOM} onClick={onZoomIn} />
        <IconButton icon={Maximize} label={t('canvas.fitPage')} shortcut={ZOOM_KEYS.fit} size="sm" tooltipSide="bottom" onClick={onZoomFit} />
      </div>
      <span className="text-[11px] text-muted-foreground/80 tabular-nums">{Math.round(zoom * 100)}%</span>
    </div>
  )
}
