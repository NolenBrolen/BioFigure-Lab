import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { ContextMenu, type MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import { QuickActions, type QuickActionGroup } from '@biofigure-lab/ui/components/quick-actions/QuickActions'
import { Check, Eye, Maximize, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type DragEvent, type MouseEvent, type ReactNode, type RefObject } from 'react'

import type { SelectionInfo } from '../editor/FigureCanvas'

import type { Tool } from '../editor/shapes'
import { ICON_DRAG_TYPE } from '../editor/icon-library'
import { UPLOAD_DRAG_TYPE } from '../editor/uploads/picture-logic'
import { toolbarSpot } from './toolbar-spot'
import { ZoomControls } from './ZoomControls'

type CanvasAreaProps = {
  canvasHostRef: RefObject<HTMLDivElement | null>
  viewportRef: RefObject<HTMLDivElement | null>
  bottomInset?: number
  pageLabel: ReactNode
  cover?: ReactNode
  tool: Tool
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onZoomFit: () => void
  onPreview: () => void
  onDropIcon: (id: string, clientX: number, clientY: number) => void
  onCropEnd?: (result: 'done' | 'cancel') => void
  onDropUpload?: (id: string, clientX: number, clientY: number) => void
  onDropFiles?: (files: File[], clientX: number, clientY: number) => void
  onDragIconOver?: (point: { clientX: number; clientY: number } | undefined) => void
  selection: SelectionInfo | null
  transforming: boolean
  quickActions: (openMenu: (button: HTMLElement) => void) => QuickActionGroup[]
  menuSections: MenuSection[]
  onRightClick: (x: number, y: number) => void
  onBackdropPress?: () => void
  compact?: boolean
  coveredBottom?: number
  sheetOpen?: boolean
}

export function CanvasArea(props: CanvasAreaProps) {
  const { t } = useTranslation()
  const { canvasHostRef, viewportRef, pageLabel, tool, zoom, onZoomIn, onZoomOut, onZoomFit, onPreview, onDropIcon, onDropUpload, onDropFiles, onCropEnd, onDragIconOver, bottomInset } = props
  const { selection, transforming, quickActions, menuSections, onRightClick, onBackdropPress, compact = false, coveredBottom = 0 } = props
  const areaRef = useRef<HTMLElement>(null)
  const [menuOpen, setMenuOpen] = useState<'more' | 'click' | false>(false)
  const fromMore = useRef(false)
  const onContextMenu = (event: MouseEvent) => {
    const host = canvasHostRef.current?.getBoundingClientRect()
    if (!event.nativeEvent.isTrusted || !host) return
    onRightClick(event.clientX - host.left, event.clientY - host.top)
  }
  const openMenuBelow = (button: Element) => {
    const box = button.getBoundingClientRect()
    fromMore.current = true
    viewportRef.current?.dispatchEvent(new globalThis.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left, clientY: box.bottom + 4 }))
  }
  const acceptIcon = (event: DragEvent) => {
    const types = event.dataTransfer.types
    if (!types.includes(ICON_DRAG_TYPE) && !types.includes(UPLOAD_DRAG_TYPE) && !(onDropFiles && types.includes('Files'))) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    onDragIconOver?.({ clientX: event.clientX, clientY: event.clientY })
  }
  return (
    <main ref={areaRef} aria-label={t('canvas.label')} className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-canvas">
      <ContextMenu
        sections={menuSections}
        finalFocus={() => !viewportRef.current?.querySelector('textarea[data-cell-text]')}
        onOpenChange={(open) => {
          setMenuOpen(open ? (fromMore.current ? 'more' : 'click') : false)
          fromMore.current = false
        }}
      >
        <div
          ref={viewportRef}
          onContextMenu={onContextMenu}
          data-canvas-backdrop=""
          onPointerDown={(event) => {
            if (event.button === 0 && event.target instanceof Element && event.target.hasAttribute('data-canvas-backdrop')) onBackdropPress?.()
          }}
          className={cn('absolute inset-0 flex overflow-auto', compact ? 'touch-pan-x touch-pan-y' : '[scrollbar-gutter:stable_both-edges]')}
          onDragOver={acceptIcon}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onDragIconOver?.(undefined)
          }}
          onDrop={(event) => {
            const id = event.dataTransfer.getData(ICON_DRAG_TYPE)
            const upload = event.dataTransfer.getData(UPLOAD_DRAG_TYPE)
            const files = [...event.dataTransfer.files]
            onDragIconOver?.(undefined)
            if (!id && !upload && files.length === 0) return
            event.preventDefault()
            if (id) onDropIcon(id, event.clientX, event.clientY)
            else if (upload) onDropUpload?.(upload, event.clientX, event.clientY)
            else onDropFiles?.(files, event.clientX, event.clientY)
          }}
        >
          <div data-canvas-backdrop="" className={cn('m-auto flex flex-col gap-2', compact ? 'p-4 pb-18 transition-[padding] duration-(--duration-slow) ease-out motion-reduce:transition-none' : 'p-12 pb-16')} style={bottomInset ? { paddingBottom: bottomInset } : undefined}>
            <div data-canvas-backdrop="" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{pageLabel}</div>
            <div ref={canvasHostRef} className="bg-page shadow-(--elevation-page) dark:brightness-(--page-dim)" />
          </div>
        </div>
      </ContextMenu>
      {props.cover}

      {selection?.cropping && !compact && <CropBar bounds={selection.bounds} zoom={zoom} areaRef={areaRef} canvasHostRef={canvasHostRef} onEnd={(result) => onCropEnd?.(result)} />}
      {selection && !selection.cropping && (tool === 'select' || selection.textRange || (tool === 'arrow' && selection.kind === 'line')) && !transforming && menuOpen !== 'click' && (compact ? (
        <div
          className="absolute left-1/2 z-10 -translate-x-1/2 transition-[bottom] duration-(--duration-slow) ease-out motion-reduce:transition-none"
          style={{ bottom: `min(${coveredBottom + PHONE_TOOLBAR_GAP_PX}px, calc(100% - 7rem))` }}
        >
          <QuickActions label={t('canvas.selectionActions', { name: selection.name })} groups={quickActions(openMenuBelow)} keepFocus={selection.text !== undefined} />
        </div>
      ) : (
        <SelectionToolbar
          selection={selection}
          zoom={zoom}
          groups={quickActions(openMenuBelow)}
          showLabels={!selection.textRange}
          areaRef={areaRef}
          canvasHostRef={canvasHostRef}
          viewportRef={viewportRef}
        />
      ))}

      {compact ? (
        <div className="absolute top-2 right-2 flex items-center gap-1.5">
          {!props.sheetOpen && <span className="text-[11px] text-muted-foreground/80 tabular-nums">{Math.round(zoom * 100)}%</span>}
          <Button className="tap-area h-[30px] bg-panel shadow-md" onClick={onPreview}>
            <Eye strokeWidth={1.75} aria-hidden="true" />
            {t('canvas.preview')}
          </Button>
          <div className="rounded-lg border bg-panel p-0.5 shadow-md">
            <IconButton icon={Maximize} label={t('canvas.fitPage')} size="sm" tooltipSide="bottom" onClick={onZoomFit} />
          </div>
        </div>
      ) : (
      <div className="absolute top-3 right-3 flex items-start gap-2">
        <Button className="h-[30px] bg-panel shadow-md" onClick={onPreview}>
          <Eye strokeWidth={1.75} aria-hidden="true" />
          {t('canvas.preview')}
        </Button>
        <ZoomControls zoom={zoom} onZoomIn={onZoomIn} onZoomOut={onZoomOut} onZoomFit={onZoomFit} />
      </div>
      )}
    </main>
  )
}

const PHONE_TOOLBAR_GAP_PX = 8
const TOOLBAR_GAP_PX = 12
/** Above the selection the toolbar also clears the rotate handle: Fabric puts it 40 px above the edge, and it's 9 px across. */
const ROTATE_HANDLE_PX = 52

type SelectionToolbarProps = {
  selection: SelectionInfo
  zoom: number
  groups: QuickActionGroup[]
  showLabels: boolean
  areaRef: RefObject<HTMLElement | null>
  canvasHostRef: RefObject<HTMLDivElement | null>
  viewportRef: RefObject<HTMLDivElement | null>
}

function SelectionToolbar({ selection, zoom, groups, showLabels, areaRef, canvasHostRef, viewportRef }: SelectionToolbarProps) {
  const { t } = useTranslation()
  const toolbarRef = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean }>()

  useLayoutEffect(() => {
    const area = areaRef.current
    const host = canvasHostRef.current
    const toolbar = toolbarRef.current
    const viewport = viewportRef.current
    if (!area || !host || !toolbar || !viewport) return
    const position = () => {
      const areaBox = area.getBoundingClientRect()
      const hostBox = host.getBoundingClientRect()
      const part = selection.chartPartBounds
      const bounds = part ?? selection.bounds
      const center = hostBox.left - areaBox.left + (bounds.left + bounds.width / 2) * zoom
      const top = hostBox.top - areaBox.top + bounds.top * zoom
      const bottom = top + bounds.height * zoom
      const spot = toolbarSpot({ top, bottom, height: toolbar.offsetHeight, areaHeight: areaBox.height, gap: TOOLBAR_GAP_PX, clearance: part ? 0 : ROTATE_HANDLE_PX })
      const half = toolbar.offsetWidth / 2
      setPlace({
        left: Math.min(Math.max(center, half + TOOLBAR_GAP_PX), areaBox.width - half - TOOLBAR_GAP_PX),
        ...spot,
      })
    }
    position()
    viewport.addEventListener('scroll', position, { passive: true })
    window.addEventListener('resize', position)
    return () => {
      viewport.removeEventListener('scroll', position)
      window.removeEventListener('resize', position)
    }
  }, [selection, zoom, areaRef, canvasHostRef, viewportRef])

  return (
    <div className="absolute z-10 -translate-x-1/2" style={place ? { left: place.left, top: place.top } : { visibility: 'hidden' }}>
      <QuickActions ref={toolbarRef} label={t('canvas.selectionActions', { name: selection.name })} groups={groups} showLabels={showLabels} keepFocus={selection.text !== undefined} tooltipSide={place?.below ? 'bottom' : 'top'} />
    </div>
  )
}

function CropBar({ bounds, zoom, areaRef, canvasHostRef, onEnd }: { bounds: SelectionInfo['bounds']; zoom: number; areaRef: RefObject<HTMLElement | null>; canvasHostRef: RefObject<HTMLDivElement | null>; onEnd: (result: 'done' | 'cancel') => void }) {
  const { t } = useTranslation()
  const barRef = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number }>()
  useLayoutEffect(() => {
    const area = areaRef.current
    const host = canvasHostRef.current
    const bar = barRef.current
    if (!area || !host || !bar) return
    const areaBox = area.getBoundingClientRect()
    const hostBox = host.getBoundingClientRect()
    const half = bar.offsetWidth / 2
    const center = hostBox.left - areaBox.left + (bounds.left + bounds.width / 2) * zoom
    const bottom = hostBox.top - areaBox.top + (bounds.top + bounds.height) * zoom
    setPlace({
      left: Math.min(Math.max(center, half + TOOLBAR_GAP_PX), areaBox.width - half - TOOLBAR_GAP_PX),
      top: Math.min(bottom + TOOLBAR_GAP_PX, areaBox.height - bar.offsetHeight - TOOLBAR_GAP_PX),
    })
  }, [bounds, zoom, areaRef, canvasHostRef])
  return (
    <div ref={barRef} data-crop-bar="" className="absolute z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-lg border bg-panel p-1 text-sm shadow-lg" style={place ? { left: place.left, top: place.top } : { visibility: 'hidden' }}>
      <Button variant="ghost" onClick={() => onEnd('cancel')}>
        <X aria-hidden="true" /> {t('cropBar.cancel')}
      </Button>
      <Button variant="primary" onClick={() => onEnd('done')}>
        <Check aria-hidden="true" /> {t('cropBar.done')}
      </Button>
    </div>
  )
}
