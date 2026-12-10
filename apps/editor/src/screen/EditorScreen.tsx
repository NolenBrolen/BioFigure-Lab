import { usableDpi } from '@biofigure-lab/export/sizing'
import { currentLocale, t } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { PageSizeMenu } from '@biofigure-lab/ui/components/page-size-menu/PageSizeMenu'
import { PaperPreviewWindow } from '@biofigure-lab/ui/components/paper-preview/PaperPreviewWindow'
import { SlideStrip } from '@biofigure-lab/ui/components/slide-strip/SlideStrip'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { ToolRail } from '@biofigure-lab/ui/components/tool-rail/ToolRail'
import { BottomSheet } from '@biofigure-lab/ui/components/mobile-editor/BottomSheet'
import { MobileTabBar } from '@biofigure-lab/ui/components/mobile-editor/MobileTabBar'
import { PropertyBar } from '@biofigure-lab/ui/components/mobile-editor/PropertyBar'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { ExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useRowFocus } from '@biofigure-lab/ui/lib/row-focus'
import { useEditorPhoneLayout } from '@biofigure-lab/ui/lib/use-media-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { site } from '../site/site'
import { menuSections, quickActionGroups } from '../editor/canvas-actions'
import { emitAppEvent } from '../app-events'
import { FigureCanvas, samePage, type CanvasState } from '../editor/FigureCanvas'
import { letterContexts } from '../editor/panel-letters'
import { actionForKey, finishesTyping, textActionForKey } from '../editor/shortcuts'
import { DEFAULT_TEXT_STYLE } from '../editor/text-style'
import { DEFAULT_CHOICE, type Tool } from '../editor/shapes'
import type { FigureStore, Figure } from '../editor/storage'
import { PAGE_PRESETS, type PageMm } from '../editor/page-size'
import { fitZoom, mmToPx, nextZoom, pxToMm } from '../editor/units'
import { CanvasArea } from './CanvasArea'
import { LayersArea } from './LayersArea'
import { sameSnapshot, snapshotOf, type FigureSnapshot } from './figure-snapshot'
import { mergeOpenFigure, type OpenMerge } from './merge-open-figure'
import { BlocksView } from './BlocksView'
import { ArrowsView, ShapesView } from './DrawPanels'
import { ExportDialog } from './ExportDialog'
import { EditorTips, type TipId } from './EditorTips'
import { NewFigureDialog } from './NewFigureDialog'
import { withPanelMenu } from './detach-panel'
import { sayNoRoomForStep, sequenceActions, withSequenceMenu } from './sequence-actions'
import { withCalloutMenu } from './callout-actions'
import { withLegendMenu } from './legend-actions'
import { withScaleBarMenu } from './scale-bar-actions'
import { TableView } from './TableView'
import { ChartDataDrawer, dataPanelRoom, GraphView } from './GraphView'
import { announceDeletes } from './undo-toast'
import { IconsView } from './IconsView'
import { editorTools, panelForSelection, panelForTool, panelName, toolForPanel } from './tools'
import { iconById, iconFileName, loadIconSvg, placementSize } from '../editor/icon-library'
import { PropertiesPanel } from './PropertiesPanel'
import { TextStyleControls, TextView } from './TextView'
import { TopBar } from './TopBar'
import { usePreviewLock } from './usePreviewLock'
import { VersionPreview } from './VersionPreview'
import { ArrangeBar } from './ArrangeBar'
import { debugTargets } from '../debug/debug-targets'
import { useExport } from './useExport'
import { toPictureUpload, useUploads } from './use-uploads'
import { UploadsView } from './UploadsView'
import { isPictureFile, pasteRoute } from '../editor/uploads/picture-logic'
import { useExportSettings } from './export-settings'
import { useLeaveWarning } from './use-leave-warning'
import { useSlides } from './useSlides'
import { PageBrightness, usePageBrightness } from './PageBrightness'
import { useTheme } from './useTheme'
import { BAR_SET_ITEMS, EDIT_TEXT, settingGroups, shapeBarSets, TYPE_TEXT, type BarSet } from './mobile-props'
import { useLockedToast } from './locked-toast'
import { useKeyboardRoom } from './use-keyboard-room'
import { useCanvasNavigation, zoomKeeping } from './useCanvasNavigation'
import { usePinchZoom } from './usePinchZoom'
import { QuickWidget } from './quick-widgets'
import { openPanelTab } from './panel-tab'

const pageOptions = () => PAGE_PRESETS.map((preset) => ({ value: preset.id, label: t(`pageSize.presets.${preset.id}`), ...preset.page }))

const pagePx = (page: PageMm) => ({ width: mmToPx(page.width), height: mmToPx(page.height) })
const pageInMm = (page: { width: number; height: number }): PageMm => ({ width: Math.round(pxToMm(page.width) * 10) / 10, height: Math.round(pxToMm(page.height) * 10) / 10 })

const PHONE_PLACE_SCALE = 1.5
const EMPTY_SLIDE = JSON.stringify({ objects: [] })

const arrowOwners = '[role="toolbar"], [role="menu"], [role="menubar"], [role="listbox"], [role="slider"], [role="tablist"], [role="radiogroup"], [role="tree"], [role="grid"], select'

const placeLabel = (panel: string): string | undefined => {
  if (panel === 'arrows') return t('editor.place.arrows')
  if (panel === 'shapes') return t('editor.place.shapes')
  if (panel === 'text') return t('editor.place.text')
  if (panel === 'graph') return t('editor.place.graph')
  if (panel === 'table') return t('editor.place.table')
  return undefined
}
const PLACE_DEFAULTS: Record<string, Tool> = { arrows: 'arrow', shapes: 'rectangle', text: 'text', graph: 'chart', table: 'table' }

const GRID_MM = 5

const initialState: CanvasState = { selection: null, layers: [], selectedLayerIds: [], canUndo: false, canRedo: false, undoAt: 0, redoAt: 0, zoom: 1, tool: 'select', transforming: false, newText: DEFAULT_TEXT_STYLE, nextShapeText: DEFAULT_TEXT_STYLE, drawChoice: DEFAULT_CHOICE }

type EditorScreenProps = {
  figure: Figure
  store: FigureStore
  onBack: () => void
  onReload?: () => void
}

export function EditorScreen({ figure: saved, store, onBack, onReload }: EditorScreenProps) {
  const { t } = useTranslation()
  const [pageMm, setPageMm] = useState(saved.page)
  const page = useMemo(() => pagePx(pageMm), [pageMm])
  const [firstPage] = useState(page)
  const [customSizeOpen, setCustomSizeOpen] = useState(false)
  const toasts = useToast()
  const latestToasts = useRef(toasts)
  useEffect(() => {
    latestToasts.current = toasts
  })
  const feedback = site.useFeedback()
  const [name, setName] = useState(saved.name)
  const [saveFailed, setSaveFailed] = useState(false)
  const [state, setState] = useState(initialState)
  useFigureEvents(state)
  const [dataCard, setDataCard] = useState<{ chart: string; full: boolean } | null>(null)
  const selectedChart = state.selection?.chart ? state.selectedLayerIds.join(',') : ''
  const dataShown = dataCard !== null && dataCard.chart === selectedChart && selectedChart !== ''
  const dataFull = dataShown && dataCard.full
  const openData = (full: boolean) => setDataCard({ chart: selectedChart, full })
  const closeData = () => setDataCard(null)
  const [figure, setFigure] = useState<FigureCanvas | null>(null)
  const [theme, toggleTheme] = useTheme()
  const [pageBrightness, setPageBrightness] = usePageBrightness()
  const [snapToGrid, setSnapToGrid] = useState(false)
  const [railTool, setRailTool] = useState('icons')
  const selectedShape = state.selection?.kind === 'shape' ? state.selection : undefined
  const home = state.selection ? panelForSelection[state.selection.kind] : undefined
  const selectionKey = state.selectedLayerIds.join(',')
  const [openedFor, setOpenedFor] = useState('')
  const [propsOpen, setPropsOpen] = useState(false)
  const [replacing, setReplacing] = useState(false)
  if (home && selectionKey !== openedFor) {
    setOpenedFor(selectionKey)
    setReplacing(false)
    setPropsOpen(true)
    setRailTool(home)
  } else if (!home && openedFor) {
    setOpenedFor('')
    setPropsOpen(false)
  }
  const openIn = (panel: string) => propsOpen && home === panel
  const panelOpen = { icons: openIn('icons'), shapes: openIn('shapes'), blocks: openIn('blocks'), graph: openIn('graph'), table: openIn('table'), uploads: openIn('uploads') }
  const backToTiles = () => {
    setPropsOpen(false)
    figure?.clearSelection()
  }
  const [freshBlock, setFreshBlock] = useState<string>()
  const takeFreshBlock = useCallback(() => setFreshBlock(undefined), [])
  const saveBlock = () => {
    const selection = state.selection
    if (!figure || !selection) return
    void (async () => {
      const content = await figure.savedBlockOfSelection()
      if (!content) return
      const name = selection.count === 1 ? selection.name : t('defaults.blockNumber', { number: (await store.blocks.list()).length + 1 })
      const block = await store.blocks.add(name, content)
      setRailTool('blocks')
      setPropsOpen(false)
      setFreshBlock(block.id)
    })()
  }
  const phone = useEditorPhoneLayout()
  useLockedToast(figure, toasts, phone)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetHeight, setSheetHeight] = useState(0)
  const [focus, setFocus] = useState<string>()
  const [sheetFor, setSheetFor] = useState('')
  const [barSet, setBarSet] = useState<BarSet>()
  const [sliding, setSliding] = useState(false)
  if (selectionKey !== sheetFor) {
    setSheetFor(selectionKey)
    setSheetOpen(false)
    setFocus(undefined)
    setBarSet(undefined)
  }
  const typingInShape = state.selection?.typingInShape === true
  const [wasTypingInShape, setWasTypingInShape] = useState(typingInShape)
  if (typingInShape !== wasTypingInShape) {
    setWasTypingInShape(typingInShape)
    if (typingInShape) {
      setSheetOpen(false)
      setBarSet('text')
    }
  }
  const addIcon = (iconId: string, add: () => Promise<unknown> | undefined) => {
    void Promise.resolve(add()).then((added) => {
      if (added) emitAppEvent({ name: 'icon_used', value: iconFileName(iconId) })
    })
  }
  const [exportOpen, setExportOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewSvg, setPreviewSvg] = useState('')
  const uploads = useUploads(store, figure)
  const uploadsRef = useRef(uploads)
  useEffect(() => {
    uploadsRef.current = uploads
  })
  const [exportSettings, setExportSettings] = useExportSettings()
  const [exportAll, setExportAll] = useState(false)
  const startExport = useExport()
  const canvasHost = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const sheetBody = useRef<HTMLDivElement>(null)
  const stored = useRef<{ fingerprint?: FigureSnapshot; hasThumbnail: boolean }>({ hasThumbnail: Boolean(saved.thumbnail) })
  const [firstCanvas] = useState(saved.slides[0]?.canvas)
  const slides = useSlides(saved.slides, figure)
  const { withCurrent, withPicture, refresh } = slides
  const fingerprint = useCallback((list: Figure['slides']) => snapshotOf(name, pageMm, list), [name, pageMm])

  // Make the Fabric canvas in its own fresh <canvas> element, so React's
  // second run of this effect in development never reuses a disposed one.
  useEffect(() => {
    const host = canvasHost.current
    if (!host) return
    const element = document.createElement('canvas')
    host.append(element)
    const created = new FigureCanvas(element, firstPage, firstCanvas)
    setFigure(created)
    if (import.meta.env.DEV) debugTargets.figure = created
    const unsubscribe = created.subscribe(setState)
    return () => {
      unsubscribe()
      setFigure(null)
      if (import.meta.env.DEV && debugTargets.figure === created) debugTargets.figure = null
      void created.dispose().then(() => element.remove())
    }
  }, [firstPage, firstCanvas])

  useEffect(() => {
    if (!figure) return
    figure.onNoRoomForStep = () => sayNoRoomForStep(toasts)
    return () => {
      figure.onNoRoomForStep = undefined
    }
  }, [figure, toasts])

  const fitValue = useCallback(() => {
    const space = viewport.current
    const host = canvasHost.current
    const frame = host?.parentElement
    if (!space || !host || !frame) return undefined
    const around = { width: frame.offsetWidth - host.offsetWidth, height: frame.offsetHeight - host.offsetHeight }
    return fitZoom(page, { width: space.clientWidth - around.width, height: space.clientHeight - around.height }, 0)
  }, [page])
  const zoomToFit = useCallback(() => {
    const zoom = fitValue()
    if (figure && zoom !== undefined) figure.setZoom(zoom)
  }, [figure, fitValue])

  useEffect(zoomToFit, [zoomToFit])
  useEffect(() => {
    const timer = setTimeout(zoomToFit, 0)
    return () => clearTimeout(timer)
  }, [phone, zoomToFit])
  usePinchZoom(viewport, canvasHost, figure, phone, fitValue)
  useCanvasNavigation(viewport, canvasHost, figure)
  const keyboardRoom = useKeyboardRoom(viewport, phone)
  useEffect(() => {
    if (figure) figure.placeScale = phone ? PHONE_PLACE_SCALE : 1
  }, [figure, phone])

  const coveredBottom = !phone ? 0 : keyboardRoom > 0 ? keyboardRoom : sheetOpen ? sheetHeight : 0

  const dataInset = dataShown && !dataFull ? dataPanelRoom() : undefined

  const writing = useRef(0)
  const lostLast = useRef(false)
  const applyingSync = useRef(false)
  const seenSync = useRef<number | undefined>(undefined)
  seenSync.current ??= store.syncWritesOf(saved.id)
  const takeSync = useRef<(() => void) | undefined>(undefined)
  const saveNow = useCallback(async () => {
    if (!figure || figure.loading || stored.current.fingerprint === undefined || applyingSync.current) return
    const list = withCurrent()
    const now = fingerprint(list)
    if (sameSnapshot(now, stored.current.fingerprint) && stored.current.hasThumbnail) return
    const before = stored.current
    stored.current = { fingerprint: now, hasThumbnail: true }
    const withThumbnail = withPicture(list)
    refresh(withThumbnail)
    writing.current += 1
    try {
      const written = await store.save(saved.id, { name, page: pageMm, slides: withThumbnail, thumbnail: withThumbnail[0]?.thumbnail }, seenSync.current)
      if (!written) {
        if (stored.current.fingerprint === now) stored.current = before
        takeSync.current?.()
      }
      lostLast.current = false
      setSaveFailed(false)
    } catch {
      lostLast.current = true
      setSaveFailed(true)
    } finally {
      writing.current -= 1
    }
  }, [figure, name, pageMm, saved.id, store, withCurrent, refresh, fingerprint, withPicture])

  useLeaveWarning(() => {
    const before = stored.current.fingerprint
    const changed = before !== undefined && figure !== null && !figure.loading && !sameSnapshot(fingerprint(withCurrent()), before)
    if (changed) void saveNow()
    return changed || writing.current > 0 || lostLast.current
  })

  const { applyFromSync } = slides
  const taking = useRef(Promise.resolve())
  useEffect(() => {
    if (!figure) return
    const takeIn = () => {
      taking.current = taking.current.then(async () => {
        const writes = store.syncWritesOf(saved.id)
        const fresh = await store.get(saved.id)
        if (!fresh) return onBack()
        if (fresh.page.width !== pageMm.width || fresh.page.height !== pageMm.height) return onReload?.()
        applyingSync.current = true
        try {
          await figure.whenPointerFree()
          while (writing.current > 0) await new Promise((resolve) => setTimeout(resolve, 10))
          const before = stored.current.fingerprint
          const took: { merged?: OpenMerge } = {}
          const list = await applyFromSync((mine) => {
            if (before === undefined || sameSnapshot(fingerprint(mine), before)) return fresh.slides
            took.merged = mergeOpenFigure(before, { name, slides: mine }, fresh)
            return took.merged.slides
          })
          setName(took.merged?.name ?? fresh.name)
          stored.current = {
            fingerprint: snapshotOf(fresh.name, pageMm, took.merged ? fresh.slides : list),
            hasThumbnail: true,
          }
          seenSync.current = writes
        } finally {
          applyingSync.current = false
        }
      })
    }
    takeSync.current = takeIn
    const stop = store.subscribe((change) => {
      if (change.source !== 'local' && change.id === saved.id) takeIn()
    })
    return () => {
      stop()
      if (takeSync.current === takeIn) takeSync.current = undefined
    }
  }, [store, saved.id, figure, name, pageMm, fingerprint, applyFromSync, onBack, onReload])

  useEffect(() => {
    if (figure && !figure.loading && stored.current.fingerprint === undefined) stored.current.fingerprint = fingerprint(withCurrent(slides.slides))
  }, [figure, state, fingerprint, withCurrent, slides.slides])

  useEffect(() => {
    const space = viewport.current
    if (!figure || !space) return
    const onDown = (event: PointerEvent) => {
      const onScrollbar = event.target === space && (event.offsetX >= space.clientWidth || event.offsetY >= space.clientHeight)
      if (onScrollbar || canvasHost.current?.contains(event.target as Node)) return
      figure.pressOutsidePage()
      if (phone && event.isPrimary) figure.clearSelection()
    }
    space.addEventListener('pointerdown', onDown)
    return () => space.removeEventListener('pointerdown', onDown)
  }, [figure, phone])

  useEffect(() => figure?.setGrid(snapToGrid ? mmToPx(GRID_MM) : undefined), [figure, snapToGrid])

  useEffect(() => {
    if (figure && toolForPanel(state.tool, railTool) !== state.tool) figure.setTool('select')
  }, [figure, railTool, state.tool])

  useEffect(() => {
    const timer = setTimeout(() => void saveNow(), 300)
    return () => clearTimeout(timer)
  }, [saveNow, state, slides.slides])

  useEffect(() => {
    const leave = () => void saveNow()
    window.addEventListener('blur', leave)
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('blur', leave)
      window.removeEventListener('pagehide', leave)
    }
  }, [saveNow])

  const goBack = () => void saveNow().then(onBack)

  const layerActions = useMemo(
    () => ({
      onSelect: (id: string, add: boolean) => figure?.selectLayer(id, add),
      onRename: (id: string, name: string) => figure?.renameLayer(id, name),
      onMove: (id: string, index: number) => figure?.moveLayer(id, index),
      onToggleHidden: (id: string) => figure?.toggleLayerHidden(id),
      onToggleLocked: (id: string) => figure?.toggleLayerLocked(id),
    }),
    [figure],
  )

  const { select: selectSlide } = slides
  const sync = site.useFigureSync(saved.id, store, selectSlide)
  const sharing = site.useFigureSharing({ id: saved.id, name, access: saved.access }, store, onBack)
  const slideHistory = site.useSlideHistory(
    { id: saved.id, access: saved.access },
    { id: slides.currentId, number: slides.slides.findIndex((slide) => slide.id === slides.currentId) + 1 },
    {
      putBack: async (canvas) => {
        if (figure) await figure.replaceWith(canvas ?? EMPTY_SLIDE)
      },
      undo: () => figure?.undo(),
      canvasBusy: () => figure?.canvas.getActiveObject() !== undefined || state.tool !== 'select',
    },
  )
  const previewing = slideHistory.preview !== null
  usePreviewLock(figure, previewing)
  const { deviceName, otherDeviceName } = sync
  const stripSlides = useMemo(
    () =>
      deviceName
        ? slides.slides.map((slide) => (slide.clashCopy ? { ...slide, badge: slide.clashFrom === undefined ? deviceName : slide.clashFrom || otherDeviceName } : slide))
        : slides.slides,
    [slides.slides, deviceName, otherDeviceName],
  )

  const pageToast = useRef('')
  const { followPageStep } = slides
  useEffect(() => {
    if (!figure) return
    figure.onPageStep = (step, direction) => {
      toasts.close(pageToast.current)
      setPageMm(pageInMm(direction === 'undo' ? step.from : step.to))
      void followPageStep(step, direction)
    }
  }, [figure, followPageStep, toasts])

  const changePage = (to: PageMm, announce = true) => {
    const from = pageMm
    if (!figure || (to.width === from.width && to.height === from.height)) return
    setPageMm(to)
    toasts.close(pageToast.current)
    void slides.resizePage(pagePx(to)).then(() => {
      if (!announce) return
      const preset = PAGE_PRESETS.find((item) => item.page.width === to.width && item.page.height === to.height)
      const toastId = toasts.add({
        title: t('editor.pageChanged', { size: preset ? t(`pageSize.presets.${preset.id}`).toLocaleLowerCase(currentLocale()) : t('newFigure.sizeMm', { width: to.width, height: to.height }) }),
        description: t('editor.pageChangedText'),
        actionProps: {
          children: t('toast.undo'),
          onClick: () => {
            toasts.close(toastId)
            const last = figure.undoResize
            if (last && samePage(last.from, pagePx(from)) && samePage(last.to, pagePx(to))) figure.undo()
            else changePage(from, false)
          },
        },
      })
      pageToast.current = toastId
    })
  }

  useEffect(() => figure ? announceDeletes(() => latestToasts.current, figure) : undefined, [figure])

  useEffect(() => {
    if (!figure) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target?.dataset.fabric === 'textarea'
      if (typing && finishesTyping(event)) {
        event.preventDefault()
        return figure.finishTyping()
      }
      const text = figure.textStyle()
      const textKey = text && (typing || !target?.closest('input, textarea, [contenteditable="true"]')) ? textActionForKey(event, typing) : undefined
      if (text && textKey) {
        event.preventDefault()
        if (textKey === 'bold') return void figure.changeText({ bold: !text.bold })
        if (textKey === 'italic') return void figure.changeText({ italic: !text.italic })
        if (textKey === 'underline') return void figure.changeText({ underline: !text.underline })
        const script = textKey === 'subscript' ? 'sub' : 'super'
        return void figure.changeText({ script: text.script === script ? 'none' : script })
      }
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      if (figure.selectInText(event)) return event.preventDefault()
      const forTable = figure.tableKey(event)
      if (forTable === 'typing') return
      if (forTable) {
        event.preventDefault()
        return
      }
      const action = actionForKey(event)
      if (!action) return
      if ((action.type === 'copy' || action.type === 'cut' || action.type === 'paste') && figure.hasPickedCells()) return
      if (action.type === 'nudge') {
        if (event.defaultPrevented || target?.closest(arrowOwners)) return
        if (figure.nudge(action.dx, action.dy, action.large)) event.preventDefault()
        return
      }
      if (action.type === 'paste') return
      // Fabric types into a hidden textarea while a text box is being edited; that
      // is caught above, so these keys only reach here outside text editing.
      event.preventDefault()
      switch (action.type) {
        case 'tool': {
          if (previewing) return void latestToasts.current.add({ id: 'history-lock', title: t('versionPreview.lock') })
          const panel = panelForTool[action.tool]
          if (panel) setRailTool(panel)
          return figure.setTool(action.tool)
        }
        case 'undo':
          return slides.undo()
        case 'redo':
          return slides.redo()
        case 'delete':
          return figure.deleteSelection()
        case 'zoom-in':
          return figure.setZoom(nextZoom(figure.zoom, 'in'))
        case 'zoom-out':
          return figure.setZoom(nextZoom(figure.zoom, 'out'))
        case 'zoom-fit':
          return zoomToFit()
        case 'zoom-actual': {
          const space = viewport.current
          const host = canvasHost.current
          if (!space || !host) return figure.setZoom(1)
          const view = space.getBoundingClientRect()
          return zoomKeeping(figure, space, host, 1, { x: view.left + view.width / 2, y: view.top + view.height / 2 })
        }
        case 'zoom-selection': {
          const space = viewport.current
          const host = canvasHost.current
          const center = space && figure.zoomToSelection({ width: space.clientWidth, height: space.clientHeight })
          if (!space || !host || !center) return
          const [page, view] = [host.getBoundingClientRect(), space.getBoundingClientRect()]
          space.scrollLeft += page.left + center.x * figure.zoom - (view.left + view.width / 2)
          space.scrollTop += page.top + center.y * figure.zoom - (view.top + view.height / 2)
          return
        }
        case 'bring-to-front':
          return figure.arrange('front')
        case 'send-to-back':
          return figure.arrange('back')
        case 'bring-forward':
          return figure.arrange('forward')
        case 'send-backward':
          return figure.arrange('backward')
        case 'lock':
          return figure.toggleLock()
        case 'select-all':
          return figure.selectAll()
        case 'duplicate':
          return void figure.duplicate()
        case 'copy':
          return void figure.copy()
        case 'cut':
          return void figure.cut()
        case 'paste-in-place':
          return void figure.pasteInPlace()
        case 'flip':
          return figure.flip(action.axis)
        case 'group':
          return figure.group()
        case 'ungroup':
          return figure.ungroup()
        case 'previous-slide':
          return slides.step(-1)
        case 'next-slide':
          return slides.step(1)
        case 'escape':
          figure.setTool('select')
          figure.canvas.discardActiveObject()
          figure.canvas.requestRenderAll()
          return
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [figure, zoomToFit, slides, previewing])

  useEffect(() => {
    if (!figure) return
    const onClipboard = (event: ClipboardEvent) => {
      if ((event.target as Partial<Element> | null)?.closest?.('input, textarea, [contenteditable="true"], [role="dialog"]')) return
      if (event.type === 'paste') {
        if (figure.pasteIntoCells(event.clipboardData?.getData('text/plain') ?? '')) event.preventDefault()
        if (figure.hasPickedCells()) return
        const files = [...(event.clipboardData?.files ?? [])]
        event.preventDefault()
        if (pasteRoute(files) === 'pictures') void uploadsRef.current.addFiles(files.filter(isPictureFile), {})
        else void figure.paste()
        return
      }
      const text = event.type === 'cut' ? figure.cutCells() : figure.copyCells()
      if (text === undefined) return
      event.clipboardData?.setData('text/plain', text)
      event.preventDefault()
    }
    const types = ['copy', 'cut', 'paste'] as const
    for (const type of types) document.addEventListener(type, onClipboard)
    return () => {
      for (const type of types) document.removeEventListener(type, onClipboard)
    }
  }, [figure])

  const openExport = () => {
    if (figure) setExportOpen(true)
  }

  const exportNow = () => {
    if (!figure) return
    setExportOpen(false)
    const settings = { ...exportSettings, dpi: usableDpi(pageMm, exportSettings.dpi) }
    if (!exportAll || slides.slides.length === 1) return void figure.prepareExport().then(() => startExport({ svg: figure.toSVG({ background: false }), pageMm, settings, name }))
    const list = withCurrent(slides.slides)
    void (async () => {
      const hidden = new FigureCanvas(document.createElement('canvas'), page)
      const svgs: string[] = []
      const contexts = letterContexts(list.map((slide) => slide.canvas))
      for (const [i, slide] of list.entries()) {
        await hidden.showSlide(slide.canvas, undefined, contexts.at(i))
        await hidden.prepareExport()
        svgs.push(hidden.toSVG({ background: false }))
      }
      void hidden.dispose()
      startExport({ svg: svgs, pageMm, settings, name })
    })()
  }

  const pickTool = (id: string) => {
    setRailTool(id)
    emitAppEvent({ name: 'tool', value: id })
    if (id === 'text') figure?.setTool('text')
    if (id === 'arrows' && state.selection?.kind !== 'line') figure?.setTool('arrow')
    if (id === 'shapes' && !selectedShape) {
      figure?.setDrawChoice({ shape: 'rectangle' })
      figure?.setTool('rectangle')
    }
    if (id === 'graph' && state.selection?.kind !== 'chart') figure?.setTool('chart')
  }

  const tools = editorTools({
    iconsPanel: (
      <IconsView
        figure={figure}
        icon={state.selection?.kind === 'icon' ? state.selection : undefined}
        open={panelOpen.icons}
        onBack={backToTiles}
        onReport={feedback.open}
        waiting={state.selection?.kind === 'space' && !state.selection.locked ? { onCancel: () => figure?.clearSelection() } : undefined}
        replace={(state.selection?.heldIcon || state.selection?.iconPicked) && !state.selection.locked ? { replacing, onStart: () => setReplacing(true), onCancel: () => setReplacing(false) } : undefined}
        onAdd={(icon) => replacing && (state.selection?.heldIcon || state.selection?.iconPicked) ? addIcon(icon.id, async () => { setReplacing(false); const svg = await loadIconSvg(icon.id); return svg && figure?.replaceHeldIcon(svg, icon.name, icon.id) }) : addIcon(icon.id, async () => { const svg = await loadIconSvg(icon.id); return svg && figure?.addSvg(svg, icon.name, undefined, placementSize(icon) * (figure?.placeScale ?? 1), icon.id) })}
      />
    ),
    arrowsPanel: <ArrowsView figure={figure} tool={state.tool} arrow={state.selection?.kind === 'line' ? state.selection : undefined} />,
    shapesPanel: (
      <ShapesView
        figure={figure}
        tool={state.tool}
        shape={selectedShape}
        open={panelOpen.shapes}
        onBack={backToTiles}
        next={state.drawChoice}
        textControls={<TextStyleControls figure={figure} style={selectedShape?.text ?? state.nextShapeText} forShapes />}
      />
    ),
    blocksPanel: <BlocksView figure={figure} panel={state.selection?.kind === 'panel' || state.selection?.kind === 'sequence' || state.selection?.kind === 'timeline' || state.selection?.kind === 'plate' || state.selection?.kind === 'legend' || state.selection?.kind === 'scalebar' || state.selection?.kind === 'callout' ? state.selection : undefined} open={panelOpen.blocks} onBack={backToTiles} mine={{ store: store.blocks, fresh: freshBlock, onTake: takeFreshBlock }} />,
    graphPanel: (
      <GraphView
        figure={figure}
        tool={state.tool}
        selection={state.selection?.chart ? state.selection : undefined}
        open={panelOpen.graph}
        onBack={backToTiles}
        onShowData={() => {
          if (!phone) openData(true)
        }}
        datasets={store.datasets}
        waiting={state.selection?.kind === 'chart-space' && !state.selection.locked ? { onCancel: () => figure?.clearSelection() } : undefined}
        dataOpen={dataFull && !phone}
        onCloseData={closeData}
        onImportChart={(file) => uploads.importChart(file, { force: true })}
      />
    ),
    tablePanel: <TableView figure={figure} selection={state.selection?.table ? state.selection : undefined} open={panelOpen.table} onBack={backToTiles} />,
    textPanel: <TextView figure={figure} state={state} />,
    uploadsPanel: <UploadsView figure={figure} store={store} uploads={uploads} selection={state.selection?.kind === 'picture' ? state.selection : undefined} open={panelOpen.uploads} onBack={backToTiles} />,
  })

  const propertiesPanel = (
    <PropertiesPanel
      selection={state.selection}
      home={home && panelName(home)}
      onShowHome={() => {
        if (!home) return
        setRailTool(home)
        setPropsOpen(true)
      }}
      pageMm={pageMm}
      onPageSize={changePage}
      gridMm={GRID_MM}
      snapToGrid={snapToGrid}
      onSnapToGrid={setSnapToGrid}
      onChange={(patch) => figure?.change(patch)}
      onResize={(change, keep) => figure?.resize(change, keep)}
      usedColors={() => figure?.usedColors() ?? []}
      figure={figure}
    />
  )

  const editing = phone && state.selection !== null && (home === undefined || propsOpen)
  const railPanel = tools.find((tool) => tool.id === railTool)?.panel
  const [groupRows, setGroupRows] = useState<string[]>()
  const groups = settingGroups(useRowFocus(sheetBody, editing ? groupRows : undefined, editing))
  const group = editing ? groups.find((each) => each.id === focus) : undefined
  const lineless = state.selection?.table?.borders === 'none'
  const barItems = groups.map((each) =>
    lineless && each.id === 'Line color'
      ? { ...each, off: { why: state.selection?.table?.look === 'soft' ? t('editor.noLines.soft') : t('editor.noLines.table'), goTo: 'Layout' } }
      : each,
  )
  const sets = shapeBarSets(barItems)
  const barKey = barSet ?? 'all'
  const shownItems = sets ? (barSet ? sets[barSet] : [...BAR_SET_ITEMS, ...sets.direct]) : barItems
  const backFromSet = sets && barSet ? { label: t('editor.backToSettings'), onBack: () => { setBarSet(undefined); setSheetOpen(false) } } : undefined
  if (group?.rows.join('|') !== groupRows?.join('|')) setGroupRows(group?.rows)
  const oneSetting = group?.rows.length === 1
  const pickSetting = (id: string) => {
    if (id === 'set:shape' || id === 'set:text') return setBarSet(id === 'set:shape' ? 'shape' : 'text')
    if (id === TYPE_TEXT) {
      setSheetOpen(false)
      figure?.typeInSelectedShape()
      return
    }
    if (id === EDIT_TEXT) {
      setSheetOpen(false)
      figure?.editSelectedText()
      return
    }
    if (sheetOpen && focus === id) return setSheetOpen(false)
    setFocus(id)
    setSheetOpen(true)
  }
  const placeTool = !editing ? (panelForTool[state.tool] === railTool ? state.tool : PLACE_DEFAULTS[railTool]) : undefined
  const placeText = placeTool && placeLabel(railTool)

  return (
    <div
      className={cn(
        'grid h-dvh w-full gap-px overflow-hidden bg-border text-sm text-foreground',
        phone
          ? 'grid-cols-1 grid-rows-[var(--topbar-height)_minmax(0,1fr)_auto]'
          : 'grid-cols-[calc(var(--rail-width)+1px+var(--panel-left-width))_minmax(0,1fr)_var(--panel-right-width)] grid-rows-[var(--topbar-height)_minmax(0,1fr)]',
      )}
    >
      <TopBar
        name={name}
        onRename={setName}
        onBack={goBack}
        saveFailed={saveFailed}
        sync={sync.status}
        onRetrySync={sync.retry}
        onShare={sharing.open}
        presence={sharing.presence}
        onHistory={slideHistory.toggle}
        historyOpen={slideHistory.open}
        you={sharing.you}
        canUndo={slides.canUndo(state)}
        canRedo={slides.canRedo(state)}
        onUndo={slides.undo}
        onRedo={slides.redo}
        onExport={openExport}
        onFeedback={feedback.open && (() => feedback.open?.())}
        theme={theme}
        onToggleTheme={toggleTheme}
        compact={phone}
        arrange={
          figure &&
          !phone &&
          state.selection && (
            <ArrangeBar selection={state.selection} commands={figure} />
          )
        }
      />
      {phone ? null : (
        <ToolRail
          value={railTool}
          disabledReason={previewing ? t('versionPreview.lock') : undefined}
          onValueChange={pickTool}
          onReselect={(id) => {
            if (id === 'text') figure?.setTool('text')
          }}
          tools={tools}
        />
      )}
      <div className="flex min-h-0 min-w-0 flex-col bg-canvas">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <CanvasArea
        canvasHostRef={canvasHost}
        viewportRef={viewport}
        cover={slideHistory.preview && <VersionPreview page={page} zoom={state.zoom} canvas={slideHistory.preview.canvas} label={slideHistory.preview.label} />}
        pageLabel={
          <>
            <PageSizeMenu
              options={pageOptions()}
              page={pageMm}
              onPick={(id) => {
                const preset = PAGE_PRESETS.find((item) => item.id === id)
                if (preset) changePage(preset.page)
              }}
              onCustom={() => setCustomSizeOpen(true)}
            />
            <NewFigureDialog
              open={customSizeOpen}
              onOpenChange={setCustomSizeOpen}
              initial={pageMm}
              title={t('editor.pageSize.title')}
              description={t('editor.pageSize.description')}
              submitLabel={t('editor.pageSize.submit')}
              onCreate={(to) => changePage(to)}
            />
            {theme === 'dark' && (
              <div className="ml-auto pl-2">
                <PageBrightness value={pageBrightness} onValueChange={setPageBrightness} />
              </div>
            )}
          </>
        }
        tool={state.tool}
        zoom={state.zoom}
        onZoomIn={() => figure?.setZoom(nextZoom(figure.zoom, 'in'))}
        onZoomOut={() => figure?.setZoom(nextZoom(figure.zoom, 'out'))}
        onPreview={() => {
          if (!figure) return
          void figure.prepareExport().then(() => {
            setPreviewSvg(figure.toSVG({ background: false }))
            setPreviewOpen(true)
          })
        }}
        onZoomFit={zoomToFit}
        onBackdropPress={() => {
          if (!figure?.canvas.getActiveObject()) return
          figure.canvas.discardActiveObject()
          figure.canvas.requestRenderAll()
        }}
        bottomInset={phone ? (coveredBottom > 0 ? coveredBottom + 72 : undefined) : dataInset}
        coveredBottom={coveredBottom}
        onDragIconOver={(point) => {
          const host = canvasHost.current?.getBoundingClientRect()
          if (!figure || !host) return
          figure.showIconDropAt(point && { x: (point.clientX - host.left) / figure.zoom, y: (point.clientY - host.top) / figure.zoom })
        }}
        onCropEnd={(result) => figure?.endCrop(result)}
        onDropUpload={(id, clientX, clientY) => {
          const upload = uploads.items?.find((item) => item.id === id)
          const host = canvasHost.current?.getBoundingClientRect()
          if (!figure || !upload || !host) return
          const at = { x: (clientX - host.left) / figure.zoom, y: (clientY - host.top) / figure.zoom }
          if (!figure.takesDropAt(at)) return
          void figure.addPicture(toPictureUpload(upload), at)
        }}
        onDropFiles={(files, clientX, clientY) => {
          const host = canvasHost.current?.getBoundingClientRect()
          if (!figure || !host) return
          const at = { x: (clientX - host.left) / figure.zoom, y: (clientY - host.top) / figure.zoom }
          if (!figure.takesDropAt(at)) return
          void uploads.addFiles(files, { at })
        }}
        onDropIcon={(id, clientX, clientY) => {
          const icon = iconById(id)
          const host = canvasHost.current?.getBoundingClientRect()
          if (!figure || !icon || !host) return
          const at = { x: (clientX - host.left) / figure.zoom, y: (clientY - host.top) / figure.zoom }
          if (!figure.takesDropAt(at)) return
          addIcon(icon.id, async () => { const svg = await loadIconSvg(icon.id); return svg && figure.addSvg(svg, icon.name, at, placementSize(icon), icon.id) })
        }}
        selection={state.selection}
        transforming={state.transforming || sliding}
        quickActions={(openMenu) =>
          figure && state.selection
            ? quickActionGroups(state.selection, figure, {
                onMore: openMenu,
                widget: (kind, close) => state.selection && <QuickWidget kind={kind} figure={figure} selection={state.selection} close={close} />,
                onEditData: phone ? undefined : () => (state.selection?.chart?.kind === 'venn' ? openPanelTab('chart-data') : openData(true)),
                phone,
                sequences: sequenceActions(toasts, figure),
                onSaveBlock: saveBlock,
                onFrameTogether: () => {
                  figure.frameTogether(figure.frameStyle)
                  openPanelTab('icon-frame')
                },
              })
            : []
        }
        menuSections={figure ? withScaleBarMenu(withLegendMenu(withCalloutMenu(withSequenceMenu(withPanelMenu(menuSections(state.selection, figure, figure.canPaste), state.selection, toasts, figure), state.selection, toasts, figure), state.selection, toasts, figure), state.selection, toasts, figure), state.selection, toasts, figure) : []}
        onRightClick={(x, y) => figure?.selectForMenu({ x, y })}
        compact={phone}
        sheetOpen={phone && sheetOpen}
      />
      {phone && (
        <BottomSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          label={editing ? t('editor.settings', { name: state.selection?.name ?? '' }) : (panelName(railTool) ?? t('editor.tool'))}
          title={group?.id === 'Axes' ? undefined : group?.label}
          onHeightChange={setSheetHeight}
          size={!editing && railTool === 'icons' ? 'tall' : 'fit'}
          footer={
            placeTool &&
            placeText && (
              <Button
                variant="primary"
                className="h-11 w-full"
                onClick={() => {
                  if (figure?.placeWithTool(placeTool)) setSheetOpen(false)
                }}
              >
                {placeText}
              </Button>
            )
          }
        >
          <div
            ref={sheetBody}
            onPointerDown={(event) => {
              if (!(event.target instanceof Element) || !event.target.closest('[data-slider]')) return
              setSliding(true)
              figure?.hideControls(true)
              const done = () => {
                setSliding(false)
                figure?.hideControls(false)
                window.removeEventListener('pointerup', done)
                window.removeEventListener('pointercancel', done)
              }
              window.addEventListener('pointerup', done)
              window.addEventListener('pointercancel', done)
            }}
            className={cn(
              'flex min-h-0 flex-1 flex-col',
              group && '[&_[data-prop-label]:not([data-prop-row]_*)]:col-span-2 [&_[data-prop-label]:not([data-prop-row]_*)]:pt-2 [&_[data-prop-row]:not([data-prop-row]_*)]:col-span-2 [&_[data-prop-row]:not([data-prop-row]_*)]:flex-wrap',
              oneSetting && '[&_[data-prop-label]:not([data-prop-row]_*)]:hidden',
            )}>
            <ExpandedControls value={editing}>{editing && home === undefined ? propertiesPanel : railPanel}</ExpandedControls>
          </div>
        </BottomSheet>
      )}
      {!phone && dataShown && state.selection?.chart && <ChartDataDrawer figure={figure} chart={state.selection.chart} onClose={closeData} fullScreen={dataFull} onFullScreenChange={openData} />}
      </div>
      {!phone && <SlideStrip
        className="shrink-0"
        slides={stripSlides}
        currentId={slides.currentId}
        aspect={page.width / page.height}
        onSelect={slides.select}
        onAdd={slides.add}
        onDuplicate={slides.duplicate}
        onDelete={slides.remove}
        onMove={slides.move}
      />}
      </div>
      {phone ? (
        editing ? (
          <PropertyBar label={t('editor.settings', { name: state.selection?.name ?? '' })} items={shownItems} value={sheetOpen ? focus : undefined} onPick={pickSetting} back={backFromSet} slide={sets ? { key: barKey, from: barSet ? 'right' : 'left' } : undefined} />
        ) : (
          <MobileTabBar
            tabs={tools.map((tool) => ({ ...tool, label: panelName(tool.id) ?? tool.label }))}
            value={sheetOpen ? railTool : undefined}
            onPick={(id) => {
              if (sheetOpen && id === railTool) return setSheetOpen(false)
              pickTool(id)
              setSheetOpen(true)
            }}
          />
        )
      ) : slideHistory.open ? (
        <div className="flex min-h-0 flex-col bg-panel">{slideHistory.panel}</div>
      ) : (
        <div className="flex min-h-0 flex-col divide-y divide-border bg-panel">
          {propertiesPanel}
          <LayersArea
            layers={state.layers}
            selectedIds={state.selectedLayerIds}
            onSelect={layerActions.onSelect}
            onRename={layerActions.onRename}
            onMove={layerActions.onMove}
            onToggleHidden={layerActions.onToggleHidden}
            onToggleLocked={layerActions.onToggleLocked}
          />
        </div>
      )}
      <PaperPreviewWindow
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        figureMm={pageMm}
        figure={<div className="contents" dangerouslySetInnerHTML={{ __html: previewSvg }} />}
      />
      {feedback.dialog}
      {sharing.dialog}
      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        pageMm={pageMm}
        settings={exportSettings}
        onSettingsChange={setExportSettings}
        slideCount={slides.slides.length}
        allSlides={exportAll}
        onAllSlidesChange={setExportAll}
        onExport={exportNow}
      />
      <EditorTips ids={state.layers.length > 0 ? [...EDITOR_TIPS, 'blocks', 'sequences'] : EDITOR_TIPS} />
    </div>
  )
}

const EDITOR_TIPS: TipId[] = ['icon-collections', 'add-frame', 'more-graphs', 'chart-data']

function useFigureEvents(state: CanvasState) {
  const layers = useRef<number | null>(null)
  useEffect(() => emitAppEvent({ name: 'figure_opened' }), [])
  useEffect(() => {
    const before = layers.current
    layers.current = state.layers.length
    if (before !== null && state.canUndo && state.layers.length > before) emitAppEvent({ name: 'item_added' })
  }, [state.layers.length, state.canUndo])
}
