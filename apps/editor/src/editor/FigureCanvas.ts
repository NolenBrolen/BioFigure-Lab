import {
  ActiveSelection,
  Canvas,
  Ellipse,
  FabricObject,
  FabricText,
  Gradient,
  Group,
  IText,
  Line,
  Path,
  Point,
  Rect,
  Textbox,
  cache,
  classRegistry,
  loadSVGFromString,
  util,
  type BasicTransformEvent,
  type Control,
  Control as FabricControl,
  controlsUtils,
  type TPointerEvent,
  type Transform,
  type TransformActionHandler,
  type TPointerEventInfo,
} from 'fabric'

import { tFor } from '@biofigure-lab/i18n'
import type { LayerItem } from '@biofigure-lab/ui/components/layers-panel/LayersPanel'

import { PASTE_OFFSET_PX, SNAP_DISTANCE_PX, align, distribute, marginBox, snap, snapPoint, snapResize, touchesMargin, type AlignEdge, type Axis, type Box, type Guide, type Move, type Side } from './arrange'

import { BRACKETS, CORNER_SHAPES, DOUBLE_BRACKETS, MAX_BEND, OPEN_SHAPES, SHAPES, defaultCornerRadius, headSize, routePoints, shapePath, type ArrowLook, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'

import { DRAG_THRESHOLD_PX, HIT_TOLERANCE_PX, cornerCursor, distance, rotateCursor, distanceToPolygon, distanceToSegment, type XY } from './geometry'
import { History, type PageDims, type PageStep } from './history'
import { keepFlipsOn } from './keep-flips'
import { nudgeStep } from './shortcuts'
import { toHex } from './color'
import { iconById, iconMainColor, isOnePencilColor, keepsColor, loadIconSvg, modeColor, recolorPart, tintColor, type ColorMode, shortIconName, styleOf, styleVersion } from './icon-library'
import { capSize, maxSide, resizedScale } from './resize'
import { MAX_ZOOM, MIN_ZOOM, mmToPx, PAGE_MARGIN_MM } from './units'
import { AngleTip } from './angle-tip'
import { DEFAULT_CHOICE, DEFAULT_STROKE, pressOnObject,shapeAt, shapeFromDrag, type DrawChoice, type ShapeSpec, type ShapeStyle, type Tool } from './shapes'
import { Connector, END_HANDLE_SIZE_PX, MOVE_END_ACTION, type ArrowEndSnapper, type Dir } from './Connector'
import { DEFAULT_FONT, fontByName, fontStack, loadFontFace } from './fonts'
import { CaptionEditor, hitsCaption } from './caption-editor'
import { CARD_PROPERTIES, DEFAULT_FRAME_STYLE, IconCard, directionOf, swapHeldIcon, bakeCardScale, captionOf, captionStyle, cardCaptionText, cardIcon, cardIcons, relayoutCard, frameIcon, frameIcons, frameOf as cardFrameOf, holdIcon, holderSettings, isBareHolder, rebuildCard, sizeHolderInSelection, sizeCard, replaceCardIcon, styleSettings, unframe, type FrameSettings, type FrameStyle } from './icon-card'
import { type Block, emptyPanel, partsSvg } from './blocks'
import {
  CALLOUT_PROPERTIES,
  INSET_SIZE_RANGE,
  NEW_MARKER_SIZE,
  CalloutInset,
  CalloutLabels,
  CalloutMarker,
  bakeInsetScale,
  bakeMarkerScale,
  detachedInsetParts,
  detachedLabelParts,
  fitInsetContent,
  frozenCopy,
  insetOfMarker,
  insetSettingsOf,
  insetSizeOf,
  inCalloutArea,
  insetRoom,
  insetSpace,
  isCalloutLabel,
  labelParts,
  labelSettingsOf,
  labelTextLook,
  labelsBox,
  layOutLabels,
  makeLabel,
  markerOf,
  markerSizeOf,
  nextLabelPlace,
  partPoint,
  redrawInset,
  redrawMarker,
  type CalloutInfo,
  type InsetSettings,
  type LabelSettings,
} from './callout-block'
import { ABSTRACT_MIN_SPREAD, ABSTRACT_PROPERTIES, AbstractBlock, PARTS, abstractSettingsOf, emptyParts, emptySpaceFor, partMiddles, takeWidthFromScale, type AbstractSettings } from './abstract-block'
import { COMPARISON_PROPERTIES, ComparisonBlock, ComparisonSide, LOOK_BETWEEN, comparisonName, comparisonSettingsOf, styleSide, swapMoves, type ComparisonSettings } from './comparison-block'
import { IconSpace, NEW_SPACE_SIZE, SPACE_PROPERTIES, bakeSpaceScale, buildIconSpace, iconSpaceAt, resizeIconSpace, sizeSpaceInSelection, spaceBox, spaceSize, tintIconSpace } from './icon-space'
import { CONTENT_SPACE_PROPERTIES, ContentSpace, bakeContentScale, contentBox, contentSpaceName } from './content-space'
import { GRID_PROPERTIES, GridBlock, cellBox, cellsOf, setCellBox, applyCellResize, applyGridResize, applySpacesStretch, changeLayout, detachedGridShapes, drawGridOutlines, filledCells, gridUnder, fitGridToBox, gridSettingsOf, isGridCell, startCellResize, startGridResize, startSpacesStretch, syncLetters, updateGrid, type CellResize, type GridLayoutId, type GridResize, type GridSettings, type SpacesStretch } from './grid-block'
import { PANEL_PROPERTIES, PanelBlock, panelFill, contentsOf, descendantsOf, bakePanelScale, bodyOf, detachedShapes, resizePanel, setPanelBox, innerOf, panelAt, panelIdOf, setPanelId, settingsOf, titleExtra, updatePanel, withDescendants, type PanelSettings } from './panel-block'
import {
  DEFAULT_SEQUENCE,
  GAP_RANGE,
  LOOK_GAP,
  MIN_GAP,
  sequencePlan,
  SEQUENCE_PROPERTIES,
  SequenceBlock,
  buildSequence,
  detachedSequenceParts,
  layOutSequence,
  nextLabel,
  orderedSteps,
  sequenceBox,
  sequenceSettingsOf,
  type SequenceSettings,
  type SequenceLook,
} from './sequence-block'
import { canAddStep, familyOf, minSteps, newStepCorner } from './process-looks'
import { IconTextEditor, hasSlotText, hitsSlot, iconOriginFromSvg, needsIconOrigin, noteIconOrigin, refreshSlotText, setIconOrigin, setSlotText, slotInfo, startSlotText } from './icon-text'
import { applyTextStyle, drawnWeight, foldTextScale, insertSymbol, readTextStyle, restoreText, snapshotText, textFaces, type TextSnapshot, type TextStyle } from './text-style'
import { ANCHOR_GAP, attachTargetAt, followEnds, sideNormal, sidePoint, straighten, type ConnectorEnd, type Frame, type Side as AnchorSide } from './connectors'
import { BlockTextEditor, blockTextSpots, onSpot, parseScaleText, type TextSpot } from './block-text'
import { CellEditor } from './CellEditor'
import { DEFAULT_TEXT_FIT, OUTSIDE_TEXT, ShapeTextEditor, changeTextFit, fitWhileResizing, growToFit, hitsLabel, hitsBracketTextArea, hitsDoubleBracketArms, bracketTextArea, changeTextSide, textSideOf, pieSideAt, pieTextAreas, isShapeTextBox, labelBox, labelCorners, labelFromText, labelOf, labelScale, labelText, lookFor, restyleLabel, startingLabel, textFitOf, textOfLabel, textShapeOf, type ShapeLabel, type TextFit, type TextSide } from './shape-text'
import { ALL_HANDLES, CHART_HANDLE, ChartObject, measureText } from './ChartObject'
import { ChartLabelEditor } from './chart-label-editor'
import { parseAmerican } from './legacy-spelling'
import { DEFAULT_LETTERS, FIRST_SLIDE, lettersInfo, legacyLetters, readLetters, startIndexOf, type LetterContext, type LettersInfo, type SlideLetters } from './panel-letters'
import { chartSizeForPage, createChart, heightToFit, isPickableRole, sameRole, type ChartData, type ChartKind, type ErrorBars, type TextRole } from './chart-model'
import { RESIZE_CELLS_ACTION, TableObject, holdTables, keepTablesUnstretched, type HeldTables } from './TableObject'
import { Picture } from './picture'
import { PictureCrop } from './picture-crop'
import { centerAfterCrop } from './uploads/crop-math'
import { onPicturesChanged, pictureElement, prepareExportData } from './uploads/picture-cache'
import { readMatplotlibChart } from './uploads/matplotlib-import'
import type { MatplotlibText } from './uploads/matplotlib-svg'
import type { Refusal } from './uploads/types'
import { PICTURE_STEP_PX, fitInside, fitMatplotlibChart, fitNewPicture, maxCorner, snapsOnResize } from './uploads/picture-logic'
import type { UploadType } from './uploads/types'
import { applyShapeRules, cornerRadiusOf, keepBracketArms, kindOf, outline, redrawOutline } from './shape-outline'
import {
  DEFAULT_CELL_FILL,
  DEFAULT_TABLE_CHOICE,
  clearCells,
  moveCell,
  colWidthForPage,
  cellTextStyle,
  createTable,
  fullRange,
  hasMerge,
  layoutOf,
  runTableCommand,
  styleCells,
  styleTable,
  tableSize,
  wholeTable,
  type CellRange,
  type TableChoice,
  type TableCommand,
  type Move as CellMove,
  type TableStyle,
  shownCell,
  cellsText,
  parseCells,
  pasteCells,
  pickAfterChange,
  rowHeightsOf,
} from './table-model'
import { newId } from './new-id'
import { setUpTextHandles } from './text-resize'
import { TIMELINE_PROPERTIES, TimelineBlock, axisWidthFor, bakeTimelineScale, detachedTimelineParts, nextEvent, redrawTimeline, timelineBox, timelineSettingsOf, type TimelineEvent, type TimelineSettings } from './timeline-block'
import { LegendBlock, bakeLegendScale, detachedLegendParts, nextRow as nextLegendRow, sizeToFit, type LegendRow, type LegendSettings } from './legend-block'
import { ScaleBar, bakeScaleBarScale, detachedScaleBarParts, fitScaleBar, type ScaleBarSettings } from './scale-bar'
import { shiftRuns } from './chart-text'
import { applyRuns, filterRunsIn, runsIn, runsOfBox, setRunsIn, withoutKey, type RunList, type ScriptRun } from './script-text'
import { PATHWAY_PROPERTIES, PATHWAY_SMALLEST_STEP, PATHWAY_TIGHT_SPREAD, PATHWAY_WIDTH, PathwayBlock, SPREAD, insertIndex, pathwayPlan, pathwaySettingsOf, withStepAt, withoutSteps, type PathwaySettings } from './pathway-block'
import { WellPlate, wellsOnPlate, bakePlateScale, detachedPlateParts, resizedPlate, wellName, NEW_CONDITION_COLORS, type PlateCondition, type PlateSettings, type WellCount } from './well-plate'

// Fabric 7 places objects by their center by default. Our shapes are placed by
FabricObject.ownDefaults.originX = 'left'
FabricObject.ownDefaults.originY = 'top'
Object.assign(FabricObject.ownDefaults, {
  borderColor: '#2563eb',
  cornerColor: '#ffffff',
  cornerStrokeColor: '#2563eb',
  cornerStyle: 'rect',
  cornerSize: 9,
  transparentCorners: false,
  padding: 0,
  noScaleCache: false,
})
const EDGE_HANDLE_LENGTH_PX = 16
const EDGE_HANDLE_THICKNESS_PX = 6

const ROTATE_ZONE_OFFSET_PX = 12
const ROTATE_ZONE_SIZE_PX = 18

export const ROTATE_STEP_DEG = 15

const ROTATE_SNAP_DEG = 4

const rotateInSteps: TransformActionHandler = (event, transform, x, y) => {
  const target = transform.target
  const before = { snapAngle: target.snapAngle, snapThreshold: target.snapThreshold }
  target.set(event.shiftKey ? { snapAngle: 0 } : { snapAngle: ROTATE_STEP_DEG, snapThreshold: ROTATE_SNAP_DEG })
  try {
    return controlsUtils.rotationWithSnapping(event, transform, x, y)
  } finally {
    target.set(before)
  }
}

// Fabric checks controls last-first, so the rotate areas go first and the corner handles win where they overlap.
const createControls = FabricObject.createControls.bind(FabricObject)
FabricObject.createControls = () => {
  const made = createControls()
  const top: Control | undefined = made.controls.mtr
  if (top) top.actionHandler = rotateInSteps
  const rotateZones: Record<string, Control> = {}
  for (const key of ['tl', 'tr', 'bl', 'br']) {
    const control: Control | undefined = made.controls[key]
    if (!control) continue
    control.cursorStyleHandler = (_event, corner, object) => cornerCursor(corner, object.getTotalAngle(), object.flipX, object.flipY)
    rotateZones[`rotate-${key}`] = new FabricControl({
      x: control.x,
      y: control.y,
      offsetX: Math.sign(control.x) * ROTATE_ZONE_OFFSET_PX,
      offsetY: Math.sign(control.y) * ROTATE_ZONE_OFFSET_PX,
      sizeX: ROTATE_ZONE_SIZE_PX,
      sizeY: ROTATE_ZONE_SIZE_PX,
      actionName: 'rotate',
      actionHandler: rotateInSteps,
      cursorStyleHandler: (_event, corner, object) => rotateCursor(corner, object.getTotalAngle(), object.flipX, object.flipY),
      render: () => undefined,
    })
  }
  for (const key of ['mt', 'mb', 'ml', 'mr']) {
    const control: Control | undefined = made.controls[key]
    if (!control) continue
    const along = control.y !== 0
    control.sizeX = along ? EDGE_HANDLE_LENGTH_PX : EDGE_HANDLE_THICKNESS_PX
    control.sizeY = along ? EDGE_HANDLE_THICKNESS_PX : EDGE_HANDLE_LENGTH_PX
    control.touchSizeX = control.sizeX + 8
    control.touchSizeY = control.sizeY + 8
    control.render = (ctx, left, top, _style, object) => {
      ctx.save()
      ctx.translate(left, top)
      ctx.rotate(util.degreesToRadians(object.getTotalAngle()))
      ctx.beginPath()
      ctx.roundRect(-control.sizeX / 2, -control.sizeY / 2, control.sizeX, control.sizeY, EDGE_HANDLE_THICKNESS_PX / 2)
      ctx.fillStyle = object.cornerColor
      ctx.strokeStyle = object.cornerStrokeColor
      ctx.lineWidth = 1
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }
  made.controls = { ...rotateZones, ...made.controls }
  return made
}

// Fabric would start typing on a second click, so its mouse-up only finishes what's already being typed.
// eslint-disable-next-line @typescript-eslint/unbound-method -- called below with the text as `this`
const textMouseUp = IText.prototype.mouseUpHandler
IText.prototype.mouseUpHandler = function (this: IText, options) {
  if (this.isEditing) textMouseUp.call(this, options)
  else this.canvas?.textEditingManager.unregister(this)
}

export class Arrow extends Line {
  static type = 'Arrow'

  private headPoints(): [[number, number], [number, number], [number, number]] {
    const { x1, y1, x2, y2 } = this.calcLinePoints()
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const length = Math.max(8, this.strokeWidth * 4)
    const spread = Math.PI / 7
    return [
      [x2, y2],
      [x2 - length * Math.cos(angle - spread), y2 - length * Math.sin(angle - spread)],
      [x2 - length * Math.cos(angle + spread), y2 - length * Math.sin(angle + spread)],
    ]
  }

  _render(ctx: CanvasRenderingContext2D): void {
    super._render(ctx)
    const [tip, left, right] = this.headPoints()
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(...tip)
    ctx.lineTo(...left)
    ctx.lineTo(...right)
    ctx.closePath()
    ctx.fillStyle = typeof this.stroke === 'string' ? this.stroke : '#000000'
    ctx.fill()
    ctx.restore()
  }

  _toSVG(): string[] {
    const points = this.headPoints()
      .map(([x, y]) => `${x} ${y}`)
      .join(' ')
    const fill = typeof this.stroke === 'string' ? this.stroke : '#000000'
    return [...super._toSVG(), `<polygon points="${points}" fill="${fill}" />
`]
  }
}
classRegistry.setClass(Arrow)

const OWN_PROPERTIES = ['name', 'iconId', 'layerId', 'locked', 'figureId', 'shapeKind', 'cornerRadius', 'label', 'textFit', 'textSide', 'growLimit', 'baseWeight', 'colorMode', 'baseColors', 'slotText', 'slotStyles', 'slotShown', 'iconOrigin', 'uploadId', 'uploadType', 'naturalWidth', 'naturalHeight', ...CARD_PROPERTIES, ...PANEL_PROPERTIES, ...SPACE_PROPERTIES, ...SEQUENCE_PROPERTIES, ...CONTENT_SPACE_PROPERTIES, ...GRID_PROPERTIES, ...COMPARISON_PROPERTIES, ...ABSTRACT_PROPERTIES, ...TIMELINE_PROPERTIES, ...CALLOUT_PROPERTIES, ...PATHWAY_PROPERTIES]
setUpTextHandles(OWN_PROPERTIES)

export type LockedNotice = 'locked' | 'kept' | 'grouped'

export class FigureGroup extends Group {
  static type = 'FigureGroup'
}
classRegistry.setClass(FigureGroup)

type Own = FabricObject & { figureId?: string; shapeKind?: ShapeKind }
function settleCharts(object: FabricObject): void {
  if (object instanceof ChartObject) object.settleStretch()
  else if (object instanceof FigureGroup || object instanceof ActiveSelection) object.getObjects().forEach(settleCharts)
}

export const idOf = (object: FabricObject) => (object as Own).figureId

const allObjects = (objects: readonly FabricObject[]): FabricObject[] =>
  objects.flatMap((object) => (object instanceof FigureGroup ? [object, ...allObjects(object.getObjects())] : [object]))

const frameOf = (object: FabricObject): Frame => ({
  matrix: object.calcTransformMatrix(),
  width: object.width + object.strokeWidth,
  height: object.height + object.strokeWidth,
  round: object instanceof Ellipse || ['ellipse', 'circle', 'cell'].includes((object as Own).shapeKind ?? ''),
})

function anchorOnScreen(frame: Frame, side: AnchorSide, vpt: Canvas['viewportTransform']): { at: XY; out: XY } {
  const spot = sidePoint(frame, side, ANCHOR_GAP)
  const normal = sideNormal(frame, side)
  const [x, y] = [vpt[0] * normal.x + vpt[2] * normal.y, vpt[1] * normal.x + vpt[3] * normal.y]
  const length = Math.hypot(x, y) || 1
  return { at: { x: vpt[0] * spot.x + vpt[2] * spot.y + vpt[4], y: vpt[1] * spot.x + vpt[3] * spot.y + vpt[5] }, out: { x: x / length, y: y / length } }
}

function drawAnchorMarker(ctx: CanvasRenderingContext2D, at: XY, out: XY, active: boolean): void {
  const k = active ? ANCHOR_ACTIVE_SCALE : 1
  const across = { x: -out.y, y: out.x }
  const pt = (along: number, side: number): XY => ({ x: at.x + (out.x * along + across.x * side) * k, y: at.y + (out.y * along + across.y * side) * k })
  const polygon = (points: XY[]) => {
    ctx.beginPath()
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  }
  ctx.fillStyle = ANCHOR_COLOR
  ctx.strokeStyle = ANCHOR_COLOR
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (active) {
    const center = pt(ANCHOR_ARROW_LENGTH_PX / 2, 0)
    ctx.globalAlpha = 0.2
    ctx.beginPath()
    ctx.arc(center.x, center.y, ANCHOR_HALO_RADIUS_PX, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.lineWidth = 2 * k
  polygon([pt(0, 0), pt(ANCHOR_SHAFT_PX, 0)])
  ctx.stroke()
  polygon([pt(ANCHOR_ARROW_LENGTH_PX, 0), pt(ANCHOR_SHAFT_PX, -3), pt(ANCHOR_SHAFT_PX, 3)])
  ctx.fill()
}

function drawAnchorDot(ctx: CanvasRenderingContext2D, at: XY, active: boolean): void {
  ctx.fillStyle = ANCHOR_COLOR
  if (active) {
    ctx.globalAlpha = 0.2
    ctx.beginPath()
    ctx.arc(at.x, at.y, ANCHOR_HALO_RADIUS_PX, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(at.x, at.y, active ? ANCHOR_DOT_ACTIVE_RADIUS_PX : ANCHOR_DOT_RADIUS_PX, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
}

const isCallout = (object: FabricObject) => object instanceof CalloutInset || object instanceof CalloutMarker || object instanceof CalloutLabels

const isLineLike = (object: FabricObject) => object instanceof Line || object instanceof Connector

const isOpen = (object: FabricObject) => object instanceof Line || object instanceof Connector || OPEN_SHAPES.has((object as Own).shapeKind as ShapeKind)

const paintedParts = (objects: readonly FabricObject[]): FabricObject[] =>
  objects.flatMap((object) => (object instanceof FigureGroup ? paintedParts(object.getObjects()) : [object]))

const isBlock = (object: FabricObject): boolean =>
  object instanceof PanelBlock || object instanceof SequenceBlock || object instanceof TimelineBlock || object instanceof WellPlate || object instanceof LegendBlock || object instanceof ScaleBar || isCallout(object)

const paintableParts = (objects: readonly FabricObject[]): FabricObject[] => paintedParts(objects).filter((part) => !isBlock(part) && !(part instanceof IconSpace) && !(part instanceof ContentSpace))

const isIcon = (object: FabricObject) => object instanceof Group && !(object instanceof FigureGroup) && !(object instanceof IconCard) && !(object instanceof PanelBlock) && !(object instanceof IconSpace) && !(object instanceof SequenceBlock) && !(object instanceof ContentSpace) && !(object instanceof TimelineBlock) && !isCallout(object)

const iconOf = (object: FabricObject): Group | undefined => (object instanceof IconCard ? cardIcon(object) : isIcon(object) ? (object as Group) : undefined)

const iconsOf = (object: FabricObject): Group[] => (object instanceof IconCard ? cardIcons(object) : isIcon(object) ? [object as Group] : [])

function hitsIcon(icon: Group, point: Point): boolean {
  const local = util.transformPoint(point, util.invertTransform(icon.calcTransformMatrix()))
  return Math.abs(local.x) <= icon.width / 2 && Math.abs(local.y) <= icon.height / 2
}

function isMirrorable(object: FabricObject): boolean {
  if (object instanceof FabricText || object instanceof TableObject || object instanceof ChartObject || object instanceof WellPlate || object instanceof LegendBlock || object instanceof ScaleBar) return false
  if (isIcon(object)) return true
  if (object instanceof Group) return object.constructor === FigureGroup && !allObjects([object]).some((part) => part instanceof FabricText)
  return true
}

const isLooseIcon = (object: FabricObject): boolean => isIcon(object) && !isLocked(object) && panelIdOf(object) === undefined

const iconParts = (object: FabricObject): FabricObject[] =>
  object instanceof Group ? object.getObjects().flatMap(iconParts) : [object]

function iconColors(object: FabricObject): string[] {
  return iconParts(object).flatMap((part) =>
    [part.fill, part.stroke].flatMap((paint) => (paint instanceof Gradient ? paint.colorStops.map((stop) => stop.color) : typeof paint === 'string' ? [paint] : [])),
  )
}

function tintGradient(gradient: Gradient<'linear' | 'radial'>, from: string, to: string): Gradient<'linear' | 'radial'> {
  return new Gradient({ ...gradient.toObject(), colorStops: gradient.colorStops.map((stop) => ({ ...stop, color: tintColor(stop.color, from, to) })) })
}

function recolorIcon(object: FabricObject, color: string): void {
  const mode = colorModeOf(object)
  showBaseColors(object)
  const iconId = iconIdOf(object)
  const from = isOnePencilColor(iconId) ? undefined : iconMainColor(iconColors(object), iconId)
  for (const part of iconParts(object)) {
    const next = recolorPart(part, color, from)
    if (typeof part.fill === 'string' && keepsColor(part.fill, iconId)) delete next.fill
    if (typeof part.stroke === 'string' && keepsColor(part.stroke, iconId)) delete next.stroke
    part.set(next)
    if (!from) continue
    if (part.fill instanceof Gradient) part.set({ fill: tintGradient(part.fill, from, color) })
    if (part.stroke instanceof Gradient) part.set({ stroke: tintGradient(part.stroke, from, color) })
  }
  setColorMode(object, mode)
}

async function carryColors(old: FabricObject, oldId: string, oldSvg: string | undefined, next: FabricObject): Promise<void> {
  const mode = colorModeOf(old)
  const picked = iconMainColor(baseIconColors(old), oldId)
  if (oldSvg && picked) {
    const { objects } = await loadSVGFromString(oldSvg)
    const original = iconMainColor(iconColors(util.groupSVGElements(objects.filter((object): object is FabricObject => object !== null))), oldId)
    if (original && toHex(original) !== toHex(picked)) recolorIcon(next, picked)
  }
  setColorMode(next, mode)
}

const iconIdOf = (object: FabricObject): string | undefined => {
  const id = (object as FabricObject & { iconId?: unknown }).iconId
  return typeof id === 'string' ? id : undefined
}

type SavedPaint = string | { gradient: Record<string, unknown> } | null
const LEGACY_CMYK = 'cmyk'
type IconWithMode = FabricObject & { colorMode?: ColorMode | typeof LEGACY_CMYK; baseColors?: { fill: SavedPaint; stroke: SavedPaint }[] }

const savePaint = (paint: unknown): SavedPaint =>
  paint instanceof Gradient ? { gradient: paint.toObject() as Record<string, unknown> } : typeof paint === 'string' ? paint : null
const loadPaint = (paint: SavedPaint): string | Gradient<'linear' | 'radial'> | null =>
  paint !== null && typeof paint === 'object' ? new Gradient(paint.gradient) : paint

const colorModeOf = (object: FabricObject): ColorMode => ((object as IconWithMode).colorMode === 'gray' ? 'gray' : 'rgb')

function showBaseColors(object: FabricObject): void {
  const icon = object as IconWithMode
  const base = icon.baseColors
  const parts = iconParts(object)
  if (base?.length === parts.length) parts.forEach((part, i) => part.set({ fill: loadPaint(base[i]?.fill ?? null), stroke: loadPaint(base[i]?.stroke ?? null) }))
  icon.baseColors = undefined
  icon.colorMode = undefined
  object.set({ dirty: true })
}

function setColorMode(object: FabricObject, mode: ColorMode): void {
  showBaseColors(object)
  if (mode === 'rgb') return
  const icon = object as IconWithMode
  const parts = iconParts(object)
  icon.baseColors = parts.map((part) => ({ fill: savePaint(part.fill), stroke: savePaint(part.stroke) }))
  icon.colorMode = mode
  const draw = (paint: unknown) =>
    paint instanceof Gradient
      ? new Gradient({ ...paint.toObject(), colorStops: paint.colorStops.map((stop) => ({ ...stop, color: modeColor(stop.color, mode) })) })
      : typeof paint === 'string'
        ? modeColor(paint, mode)
        : paint
  for (const part of parts) part.set({ fill: draw(part.fill), stroke: draw(part.stroke) })
  object.set({ dirty: true })
}

function baseIconColors(object: FabricObject): string[] {
  const base = (object as IconWithMode).baseColors
  if (!base) return iconColors(object)
  return base.flatMap(({ fill, stroke }) =>
    [fill, stroke].flatMap((paint) =>
      typeof paint === 'string' ? [paint] : paint ? ((paint.gradient.colorStops as { color: string }[] | undefined) ?? []).map((stop) => stop.color) : [],
    ),
  )
}

function paintFor(object: FabricObject, paint: Pick<StyleChange, 'fill' | 'stroke' | 'strokeWidth'>, icons: readonly Group[] = iconsOf(object)): Partial<FabricObject> {
  if (icons.length > 0) {
    for (const icon of icons) {
      if (paint.fill !== undefined) recolorIcon(icon, paint.fill)
      if (paint.fill !== undefined && icon !== object) icon.set({ dirty: true })
    }
    return paint.fill === undefined ? {} : { dirty: true }
  }
  const { fill, stroke, strokeWidth } = paint
  if (object instanceof IText) return fill === undefined ? {} : { fill }
  const outline = { ...(stroke !== undefined && { stroke }), ...(strokeWidth !== undefined && { strokeWidth }) }
  if (isOpen(object)) return outline
  return { ...(fill !== undefined && { fill }), ...outline }
}

type Carry = {
  moved: ReadonlySet<FabricObject>
  panels: ReadonlyMap<Holder, XY>
  followers: ReadonlyMap<FabricObject, XY>
  skipped: ReadonlySet<FabricObject>
  locked: ReadonlyMap<FabricObject, string>
  start?: { target: FabricObject; left: number; top: number; arrows: ReadonlyMap<Connector, ArrowEnds> }
}
type ArrowEnds = Pick<Connector, 'attachStart' | 'attachStartSide' | 'attachEnd' | 'attachEndSide'>

const stepSize = (step: FabricObject): { width: number; height: number } => (step instanceof IconSpace ? spaceBox(step) : plainBox(step))

const sizeOfContent = (content: FabricObject): { width: number; height: number } => {
  const { width, height } = content instanceof ContentSpace || content instanceof ChartObject ? cellBox(content) : stepSize(content)
  return { width, height }
}

type ContentSizes = ReadonlyMap<FabricObject, { width: number; height: number }>

const SMALLEST_STEP = 28

const PROCESS_TIGHT_GAP: Record<SequenceLook, number> = { ...MIN_GAP, ring: 24, segments: 0, loop: 24, tree: 8, fan: 16, rows: 0 }

const scaledBox = (k: number) => (step: FabricObject) => {
  const box = plainBox(step)
  return { x: box.x + (box.width * (1 - k)) / 2, y: box.y + (box.height * (1 - k)) / 2, width: box.width * k, height: box.height * k }
}

function largest(low: number, high: number, ok: (value: number) => boolean): number {
  if (ok(high)) return high
  for (let round = 0; round < 30 && high - low > 0.0001; round++) {
    const middle = (low + high) / 2
    if (ok(middle)) low = middle
    else high = middle
  }
  return low
}

type Holder = PanelBlock | SequenceBlock | CalloutInset | CalloutLabels
const isHolder = (object: FabricObject | undefined): object is Holder => object instanceof PanelBlock || object instanceof SequenceBlock || object instanceof CalloutInset || object instanceof CalloutLabels
const holderBox = (holder: Holder): PlainBox => (holder instanceof PanelBlock || holder instanceof SequenceBlock || holder instanceof CalloutLabels ? plainBox(holder) : drawnBox(holder))

const freeInBlock = (object: FabricObject, holder: Holder | undefined): boolean => object instanceof CalloutMarker || holder instanceof CalloutLabels || holder instanceof CalloutInset

const isSlot = (object: FabricObject, holder: Holder): boolean => {
  if (holder instanceof GridBlock) return isGridCell(object)
  if (holder instanceof PanelBlock) return object instanceof IconSpace || object instanceof ContentSpace || isHeldIcon(object)
  return true
}

type RowResize = { target: FabricObject; panel: PanelBlock; start: PlainBox; body: PlainBox; around: PlainBox; others: ReadonlyMap<FabricObject, { box: PlainBox; moves: ReadonlyMap<FabricObject, XY> }> }
type PlainBox = { x: number; y: number; width: number; height: number }

type SpacesInSelection = {
  selection: ActiveSelection
  sizes: ReadonlyMap<FabricObject, { width: number; height: number }>
  stretch: { x: number; y: number }
  boxes: ReadonlyMap<FabricObject, PlainBox>
  onlySpaces: boolean
  panels: readonly { panel: PanelBlock; body: PlainBox; around: PlainBox; contents: readonly FabricObject[]; others: ReadonlyMap<FabricObject, { box: PlainBox; moves: ReadonlyMap<FabricObject, XY> }> }[]
}

const isHeldIcon = (object: FabricObject): object is IconCard => object instanceof IconCard && cardFrameOf(object).holder !== undefined

function plainBox(object: FabricObject): PlainBox {
  if (object instanceof IconSpace) return spaceBox(object)
  if (object instanceof PanelBlock) return bodyOf(object)
  if (object instanceof SequenceBlock) return sequenceBox(object)
  if (object instanceof CalloutLabels) return labelsBox(object)
  const rect = object.getBoundingRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

function drawnBox(object: FabricObject): PlainBox {
  const rect = object.getBoundingRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

function unionOf(boxes: readonly PlainBox[]): PlainBox {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y }
}

const DROP_RING = { color: '#2563eb', width: 3 }

function drawPlus(ctx: CanvasRenderingContext2D, left: number, top: number): void {
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = DROP_RING.color
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(left, top, 11, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 1.75
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(left - 5, top)
  ctx.lineTo(left + 5, top)
  ctx.moveTo(left, top - 5)
  ctx.lineTo(left, top + 5)
  ctx.stroke()
  ctx.restore()
}
const LIFT_CARD = { padding: 8, radius: 10, shadow: 'rgba(15, 23, 42, 0.28)', blur: 18, offsetY: 6 }

function panelRules(panel: PanelBlock): void {
  panel.set({ lockRotation: true })
  panel.setControlVisible('mtr', false)
}

function tintArrow(object: FabricObject, color: string): void {
  if (object instanceof Connector || object instanceof Arrow) object.set({ stroke: color, dirty: true })
  if (object instanceof IconSpace) tintIconSpace(object, color)
}

function spaceRules(space: IconSpace): void {
  space.set({ lockRotation: true })
  space.setControlVisible('mtr', false)
}

let lastFrameStyle: FrameStyle = DEFAULT_FRAME_STYLE

/** The browser may refuse to write to the clipboard without a click or key press. */
function emptySystemClipboard(): void {
  try {
    if (typeof navigator !== 'undefined') void navigator.clipboard?.writeText('').catch(() => undefined)
  } catch {}
}

let clipboard: FabricObject | undefined
let clipboardHome: { left: number; top: number } | undefined

const GUIDE_COLOR = '#e11d48'

const ANCHOR_COLOR = '#2563eb'
const ANCHOR_SHAFT_PX = 6
const ANCHOR_ARROW_LENGTH_PX = 10
const ANCHOR_ACTIVE_SCALE = 1.5
const ANCHOR_HALO_RADIUS_PX = 9
const ANCHOR_REACH_PX = (ANCHOR_ARROW_LENGTH_PX * ANCHOR_ACTIVE_SCALE) / 2 + 5
const ANCHOR_OUTLINE_GAP_PX = 3
const ANCHOR_DOT_RADIUS_PX = 4
const ANCHOR_DOT_ACTIVE_RADIUS_PX = 6

type AnchorHover = { id: string; side?: AnchorSide; frame: Frame }

const SNAP_MARGIN_MM = PAGE_MARGIN_MM

const snapMarginPx = () => mmToPx(SNAP_MARGIN_MM)

const ARROW_HIT_PX = 8

function arrowHit(arrow: Connector, point: XY, zoom: number): boolean {
  const reach = ARROW_HIT_PX / zoom
  const along = distanceToObject(arrow, point)
  if (along <= reach) return true
  const head = headSize(arrow.strokeWidth)
  const nearEnd = arrow.pagePoints().some((end) => Math.hypot(end.x - point.x, end.y - point.y) <= head)
  return nearEnd && along <= reach + head * 0.7
}

function distanceToObject(object: FabricObject, point: XY): number {
  if (object instanceof Connector) {
    const matrix = object.calcTransformMatrix()
    const own = routePoints({ x: object.x1, y: object.y1 }, { x: object.x2, y: object.y2 }, object.route, object.ownDirs(), object.bend)
    const path = own.map((p) => util.transformPoint(new Point(p.x, p.y), matrix))
    const nearest = Math.min(...path.slice(1).map((p, i) => distanceToSegment(point, path.at(i)!, p)))
    return Math.max(0, nearest - object.strokeWidth / 2 - (object.size.outline ?? 0))
  }
  if (object instanceof Line) {
    const { x1, y1, x2, y2 } = object.calcLinePoints()
    const matrix = object.calcTransformMatrix()
    const a = util.transformPoint(new Point(x1, y1), matrix)
    const b = util.transformPoint(new Point(x2, y2), matrix)
    return Math.max(0, distanceToSegment(point, a, b) - object.strokeWidth / 2)
  }
  return distanceToPolygon(point, object.getCoords())
}

export const samePage = (a: PageDims, b: PageDims) => Math.abs(a.width - b.width) < 0.01 && Math.abs(a.height - b.height) < 0.01

const SAME_SHAPE = 0.03

export function fitObjects(objects: FabricObject[], from: PageDims, to: PageDims): void {
  const alike = Math.abs((to.width / to.height) / (from.width / from.height) - 1) < SAME_SHAPE
  const scale = alike ? to.width / from.width : Math.min(to.width / from.width, to.height / from.height)
  const move: Parameters<typeof util.multiplyTransformMatrices>[0] = [scale, 0, 0, scale, (to.width - from.width * scale) / 2, (to.height - from.height * scale) / 2]
  for (const object of objects) {
    util.applyTransformToObject(object, util.multiplyTransformMatrices(move, object.calcOwnMatrix()))
    object.setCoords()
  }
}

class FigureFabricCanvas extends Canvas {
  grid: number | undefined

  snapArrowEnd: ArrowEndSnapper | undefined
  inAnchorMarker: ((point: XY) => boolean) | undefined
  pressedInComparison: FabricObject | undefined
  pressedFor: TPointerEvent | undefined

  _renderBackground(ctx: CanvasRenderingContext2D): void {
    super._renderBackground(ctx)
    if (!this.grid || ctx !== this.getContext()) return
    const step = this.grid * this.getZoom()
    ctx.save()
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = step; x < this.width; x += step) {
      ctx.moveTo(Math.round(x) + 0.5, 0)
      ctx.lineTo(Math.round(x) + 0.5, this.height)
    }
    for (let y = step; y < this.height; y += step) {
      ctx.moveTo(0, Math.round(y) + 0.5)
      ctx.lineTo(this.width, Math.round(y) + 0.5)
    }
    ctx.stroke()
    ctx.restore()
  }

  _checkTarget(object: FabricObject, point: Point): boolean {
    if (!object.visible || !object.evented) return false
    if (object instanceof Connector && !(object === this._activeObject && !this.skipTargetFind)) return arrowHit(object, point, this.getZoom())
    if (object === this._activeObject && isLineLike(object)) return distanceToPolygon(point, object.getCoords()) <= HIT_TOLERANCE_PX / this.getZoom()
    const kind = kindOf(object)
    if (kind !== undefined && DOUBLE_BRACKETS.has(kind) && object !== this._activeObject) return hitsDoubleBracketArms(object, point, HIT_TOLERANCE_PX / this.getZoom()) || hitsLabel(object, point)
    if (distanceToObject(object, point) <= HIT_TOLERANCE_PX / this.getZoom()) return true
    if (object instanceof CalloutInset && inCalloutArea(object, markerOf(object, this._objects), point)) return true
    return kind !== undefined && OUTSIDE_TEXT.has(kind) && (object === this._activeObject ? hitsBracketTextArea(object, point) : hitsLabel(object, point))
  }

  findTarget(e: TPointerEvent): ReturnType<Canvas['findTarget']> {
    const active = this._activeObject
    if (!this._targetInfo && this.skipTargetFind && active instanceof Connector && !active.group) {
      const control = active.findControl(this.getViewportPoint(e))
      const zone = this.inAnchorMarker?.(this.getScenePoint(e)) === true
      const onIt = control ? control.key === 'p1' || control.key === 'p2' || control.key === 'bend' || !zone : !zone && arrowHit(active, this.getScenePoint(e), this.getZoom())
      if (onIt) return { target: active, currentTarget: active, subTargets: [], currentSubTargets: [] }
    }
    const info = super.findTarget(e)
    // Fabric looks more than once for the same press; only a new pointer event starts afresh.
    if (e !== this.pressedFor) {
      this.pressedInComparison = undefined
      this.pressedFor = e
    }
    const onHandle = active !== undefined && info.target === active && active.findControl(this.getViewportPoint(e)) !== undefined
    const labeled = info.target && !onHandle ? this.labeledTarget(info.target, e) : undefined
    const block = labeled ?? (info.target && !onHandle && this.blockFirst(info.target))
    return block ? { ...info, target: block, currentTarget: block } : info
  }

  labelBlockAround(object: FabricObject): CalloutLabels | undefined {
    if (object instanceof CalloutLabels) return object
    const id = panelIdOf(object)
    return id ? this._objects.find((other): other is CalloutLabels => other instanceof CalloutLabels && idOf(other) === id) : undefined
  }

  labelPartAt(block: CalloutLabels, point: Point): FabricObject | undefined {
    return contentsOf(block, this._objects)
      .toReversed()
      .find((object) => this._checkTarget(object, point))
  }

  private labeledTarget(target: FabricObject, e: TPointerEvent): FabricObject | undefined {
    const block = this.labelBlockAround(target)
    if (!block) return undefined
    const active = this._activeObject
    const working = active !== undefined && active !== block && !(active instanceof ActiveSelection) && this.labelBlockAround(active) === block
    if (!working) return block
    return this.labelPartAt(block, this.getScenePoint(e)) ?? block
  }

  private blockFirst(target: FabricObject): Holder | undefined {
    const id = panelIdOf(target)
    if (!id || target instanceof CalloutMarker) return undefined
    const holder = this._objects.find((object): object is Holder => isHolder(object) && idOf(object) === id)
    const outer = holder instanceof ComparisonBlock || holder instanceof AbstractBlock ? holder : holder && this._objects.find((object): object is ComparisonBlock => object instanceof ComparisonBlock && idOf(object) === panelIdOf(holder))
    if (outer) {
      const active = this._activeObject
      const picked = active instanceof ActiveSelection ? active.getObjects() : active ? [active] : []
      const family = new Set([outer, ...descendantsOf(outer, this._objects)])
      if (!picked.some((object) => family.has(object))) return outer
      if (target === active && !(target instanceof ComparisonSide)) return undefined
      this.pressedInComparison = target
      return outer
    }
    if (!holder || (holder instanceof PanelBlock && !(target instanceof IconSpace || target instanceof ContentSpace))) return undefined
    const active = this._activeObject
    const picked = active instanceof ActiveSelection ? active.getObjects() : active ? [active] : []
    const inside = picked.some((object) => idOf(object) === id || panelIdOf(object) === id || object === target)
    if (inside) return undefined
    return holder
  }

  objectAt(point: XY): FabricObject | undefined {
    return this.getObjects()
      .toReversed()
      .find((object) => this._checkTarget(object, new Point(point.x, point.y)))
  }
}

export type PictureUpload = { id: string; type: UploadType; width: number; height: number; name: string }

export type SelectionInfo = {
  kind: 'shape' | 'line' | 'text' | 'icon' | 'group' | 'table' | 'chart' | 'panel' | 'space' | 'sequence' | 'timeline' | 'callout' | 'chart-space' | 'plate' | 'legend' | 'scalebar' | 'picture' | 'multiple'
  name: string
  count: number
  fillMixed?: boolean
  strokeMixed?: boolean
  strokeWidthMixed?: boolean
  opacityMixed?: boolean
  noPaint?: boolean
  loneBlock?: boolean
  blockSteps?: number
  hasGroup: boolean
  locked: boolean
  bounds: Box
  fill?: string
  stroke?: string
  strokeWidth?: number
  text?: TextStyle
  textRange?: boolean
  typingInShape?: boolean
  textPicked?: boolean
  opacity: number
  left: number
  top: number
  width: number
  height: number
  table?: TableInfo
  chart?: ChartData
  chartPart?: TextRole
  chartPartBounds?: Box
  textFit?: TextFit
  textSide?: TextSide
  colorMode?: ColorMode
  iconId?: string
  frame?: (FrameSettings & { captionText: string; captionStyle: TextStyle }) | null
  heldIcon?: boolean
  framedIcons?: number
  iconPicked?: boolean
  canFrameTogether?: boolean
  frames?: FramesInfo
  slot?: { text: string; shown: boolean } | null
  shapeKind?: ShapeKind
  cornerRadius?: number
  picture?: PictureInfo
  cropping?: true
  panel?: PanelSettings & { contents: PanelContent[] }
  grid?: GridSettings & { cells: number; filled: number }
  letters?: LettersInfo
  sequence?: SequenceSettings & { steps: number }
  pathway?: PathwaySettings
  callout?: CalloutInfo
  timeline?: TimelineSettings
  comparison?: ComparisonSettings & { titles: string[]; titleStyles: (ScriptRun[] | undefined)[] }
  abstract?: AbstractSettings
  plate?: PlateSettings & { brush: string | null | undefined }
  legend?: LegendSettings
  scaleBar?: ScaleBarSettings
  canMakeRow?: boolean
  arrowLook?: ArrowLook
  plainLine?: ArrowLook
  arrowBend?: number
  arrowStyle?: ArrowStyle
}

export type PictureInfo = {
  uploadId: string
  uploadType: UploadType
  naturalWidth: number
  naturalHeight: number
  cropped: boolean
  missing: boolean
  maxCorner: number
}

export type FramesInfo = { count: number; style?: FrameStyle; fill?: string | null; outline?: string | null; corners?: number; padding?: number; font?: string; size?: number }

export type ArrowStyle = { outline?: string | undefined; outlineWidth: number }
export type ArrowStyleChange = Partial<ArrowStyle> & { color?: string }

export const MIN_ARROW_WIDTH = 0.5

const lineLook = (line: FabricObject): ArrowLook => ({ route: 'straight', line: line.strokeDashArray?.length ? 'dashed' : 'solid', start: 'none', end: line instanceof Arrow ? 'filled' : 'none', mid: 'none' })

export const defaultArrowOutline = (strokeWidth: number) => Math.max(1, Math.round(strokeWidth / 10))

export type PanelContent = { id: string; name: string; kind: LayerItem['kind'] }

export type TableInfo = TableStyle & {
  picked: boolean
  canMerge: boolean
  canUnmerge: boolean
}

export type CanvasState = {
  selection: SelectionInfo | null
  layers: LayerItem[]
  selectedLayerIds: string[]
  canUndo: boolean
  canRedo: boolean
  undoAt: number
  redoAt: number
  zoom: number
  tool: Tool
  transforming: boolean
  newText: TextStyle
  nextShapeText: TextStyle
  drawChoice: DrawChoice
}

export type StyleChange = Partial<Pick<SelectionInfo, 'fill' | 'stroke' | 'strokeWidth' | 'opacity' | 'left' | 'top'>>
export type SizeChange = { width?: number; height?: number }

const tc = tFor('canvas')

const objectName = (object: FabricObject): string => {
  const { name, iconId } = object as FabricObject & { name?: string; iconId?: unknown }
  if (name) return typeof iconId === 'string' ? shortIconName(name) : name
  if (object instanceof FigureGroup) return tc('names.group')
  if (object instanceof Rect) return tc('names.rectangle')
  if (object instanceof Ellipse) return tc('names.ellipse')
  if (object instanceof Arrow || object instanceof Connector) return tc('names.arrow')
  const shape = SHAPES.find((item) => item.id === (object as Own).shapeKind)
  if (shape) return (tFor('ui') as (key: string) => string)(`shapes.name.${shape.id}`)
  if (object instanceof Line) return tc('names.line')
  if (object instanceof IText) return tc('names.text')
  if (object instanceof TableObject) return tc('names.table')
  if (object instanceof ChartObject) return tc('names.chart')
  if (object instanceof PanelBlock) return settingsOf(object).title.trim() || tc('names.panel')
  if (object instanceof IconSpace) return tc('names.emptyIconSpace')
  if (object instanceof ContentSpace) return contentSpaceName(object)
  if (object instanceof ComparisonBlock) return comparisonName(object)
  if (object instanceof AbstractBlock) return tc('names.graphicalAbstract')
  if (object instanceof TimelineBlock) return tc('names.experimentTimeline')
  if (object instanceof PathwayBlock) return tc('names.pathway')
  if (object instanceof SequenceBlock) return tc({ sequence: 'names.sequence', cycle: 'names.cycle', branch: 'names.branching' }[familyOf(sequenceSettingsOf(object).look)] as 'names.sequence' | 'names.cycle' | 'names.branching')
  if (object instanceof WellPlate) return tc('names.wellPlate')
  if (object instanceof LegendBlock) return tc('names.legend')
  if (object instanceof ScaleBar) return tc('names.scaleBar')
  if (object instanceof Picture) return tc('names.picture')
  if (object instanceof CalloutLabels) return tc('names.labeledIcon')
  if (object instanceof CalloutInset) return tc('names.zoomInset')
  if (object instanceof CalloutMarker) return tc('names.zoomMarker')
  return tc('names.object')
}

type LayerProps = { layerId?: string }
const layerProps = (object: FabricObject) => object as FabricObject & LayerProps

let nextLayerId = 0
const newLayerId = () => `layer-${Date.now().toString(36)}-${(nextLayerId++).toString(36)}`

const layerKind = (object: FabricObject): LayerItem['kind'] =>
  object instanceof FigureGroup || object instanceof SequenceBlock || object instanceof TimelineBlock || object instanceof CalloutLabels || object instanceof LegendBlock || object instanceof ScaleBar ? 'group'
    : object instanceof TableObject || object instanceof WellPlate ? 'table'
    : object instanceof ChartObject || object instanceof ContentSpace ? 'graph'
    : isIcon(object) || object instanceof IconCard || object instanceof IconSpace ? 'icon'
    : object instanceof Picture ? 'picture'
      : object instanceof Arrow || object instanceof Connector ? 'arrow'
        : object instanceof Line ? 'line'
          : object instanceof IText ? 'text'
            : 'shape'

const color = (value: unknown) => (typeof value === 'string' ? value : undefined)

const MIN_PINCH_SIZE = 4

const pinchedParts = (object: FabricObject): FabricObject[] => (object instanceof ActiveSelection ? [object, ...object.getObjects()] : [object])

const SHARPEN_AT = 1.2

/** Fabric's own (internal) cache step, and the zoom the cached picture was drawn at. */
type CachedObject = FabricObject & { _updateCacheCanvas: () => boolean; zoomX?: number }

/** Fabric's `noScaleCache` keeps stretching the cached picture only for handle drags, not for pinches. */
function keepCachedPicture(object: FabricObject, keep: boolean): void {
  if (!keep) {
    Reflect.deleteProperty(object, '_updateCacheCanvas')
    object.set('dirty', true)
    return
  }
  const cached = object as CachedObject
  const redraw = cached._updateCacheCanvas.bind(cached)
  Object.assign(object, {
    _updateCacheCanvas: () => {
      const drawnAt = cached.zoomX ?? 0
      return drawnAt === 0 || object.getTotalObjectScaling().x > drawnAt * SHARPEN_AT ? redraw() : false
    },
  })
}

const DOUBLE_TAP_MS = 400

type IconLookup = (iconId: string) => { svg: string; name: string } | undefined | Promise<{ svg: string; name: string } | undefined>
const libraryEntry: IconLookup = async (iconId) => {
  const meta = iconById(iconId)
  const svg = meta && (await loadIconSvg(iconId))
  return meta && svg ? { svg, name: meta.name } : undefined
}

const isTouch = (e: TPointerEvent): boolean => ('pointerType' in e ? e.pointerType === 'touch' : typeof TouchEvent !== 'undefined' && e instanceof TouchEvent)

export class FigureCanvas {
  readonly canvas: FigureFabricCanvas
  private drawing: { start: XY; object: FabricObject } | undefined
  private editingBeforeClick: IText | undefined
  private activeBeforeClick: FabricObject | undefined
  private piePress: { pie: FabricObject; side: TextSide } | undefined
  private pressPoint: XY | undefined
  private labelPress: { part: FabricObject; x: number; y: number } | undefined
  private chartPress: { chart: ChartObject; role: TextRole | undefined; x: number; y: number } | undefined
  private chartPart: { chart: ChartObject; role: TextRole } | undefined
  private lastTap: { target: FabricObject; at: number; cell?: string } | undefined
  private pickedText: FabricObject | undefined
  private freshText: IText | undefined
  private placingText: IText | undefined
  private cellDrag: { table: TableObject; anchor: { r: number; c: number }; again?: boolean } | undefined
  private heldTables: HeldTables | undefined
  private plateBrush: { plate: WellPlate; id: string | null } | undefined
  private brushToKeep: { plate: string | undefined; id: string | null } | undefined
  private plateDrag: { plate: WellPlate; from: { r: number; c: number }; to: { r: number; c: number } } | undefined
  private history: History
  private restored: Promise<void> = Promise.resolve()
  private restoring = false
  private readonly abort = new AbortController()
  private tool: Tool = 'select'
  private choice: DrawChoice = DEFAULT_CHOICE
  private tableChoice: TableChoice = DEFAULT_TABLE_CHOICE
  private chartChoice: { kind: ChartKind; errorBars: ErrorBars } = { kind: 'bar', errorBars: 'sd' }
  private readonly cells: CellEditor
  private readonly shapeText: ShapeTextEditor
  private readonly iconText: IconTextEditor
  private readonly captionText: CaptionEditor
  private readonly blockText: BlockTextEditor
  private readonly chartLabel: ChartLabelEditor
  private drawingAttach: string | undefined
  private drawingSide: AnchorSide | undefined
  private altCopy: { phase: 'pending' | 'swapping' | 'dragging'; e: TPointerEvent; originals: FabricObject[]; copies: FabricObject[]; transform?: Transform; canceled: boolean } | undefined
  private ignoreRelease = false
  private dragGate: { arrow: Connector; press: XY; left: number; top: number; passed: boolean } | undefined
  private anchorHover: AnchorHover | undefined
  private endDragging = false
  private endDragFarId: string | undefined
  private lastEndSnap: { point: XY; hover: AnchorHover | undefined } | undefined
  private listeners = new Set<(state: CanvasState) => void>()
  private lockedListeners = new Set<(notice: LockedNotice) => void>()
  private lockedPress: XY | undefined
  private deleteListeners = new Set<(count: number) => void>()
  private snapTargets: Box[] | undefined
  private guides: Guide[] = []
  private angleTip: AngleTip
  private transforming = false
  private pinch: { object: FabricObject; scaleX: number; scaleY: number; center: Point } | undefined
  private newText: Partial<TextStyle> = {}
  private preview: { text: IText; before: TextSnapshot; change?: Partial<TextStyle> } | undefined
  private textDrag: { start: XY; box: Rect } | undefined
  private carry: Carry | undefined
  private dropPanel: Holder | undefined
  private swapTarget: FabricObject | undefined
  private rowResize: RowResize | undefined
  private spacesInSelection: SpacesInSelection | undefined
  private gridResize: GridResize | CellResize | undefined
  private spacesStretch: SpacesStretch | undefined
  private hoverGrid: GridBlock | undefined
  private lettersSet: SlideLetters | undefined
  private lettersFallback: SlideLetters = DEFAULT_LETTERS
  private letterContext: LetterContext = FIRST_SLIDE
  private comparisonClick: { object: FabricObject; x: number; y: number } | undefined
  private hoverSpace: IconSpace | undefined
  private crop: PictureCrop | undefined
  private readonly stopPictureUpdates: () => void
  private textSelecting: { text: IText; anchor: number } | undefined
  private emitFrame: number | undefined
  private lastState: CanvasState | undefined

  page: { width: number; height: number }

  constructor(element: HTMLCanvasElement, page: { width: number; height: number }, saved?: string) {
    this.page = page
    this.canvas = new FigureFabricCanvas(element, {
      width: page.width,
      height: page.height,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
      selectionColor: 'rgba(37, 99, 235, 0.08)',
      selectionBorderColor: '#2563eb',
      stopContextMenu: false,
    })
    this.stopPictureUpdates = onPicturesChanged((ids) => void this.refreshPictures(ids))
    this.canvas.snapArrowEnd = (point, arrow, e, end) => this.snapArrowEnd(point, arrow, e, end)
    this.canvas.inAnchorMarker = (point) => this.tool === 'arrow' && this.anchorAt(point)?.side !== undefined
    this.angleTip = new AngleTip(this.canvas.wrapperEl)
    this.history = new History(this.serialize())
    this.cells = new CellEditor(this.canvas, () => this.commit(), () => this.emit())
    this.shapeText = new ShapeTextEditor(
      this.canvas,
      () => this.followConnectors(),
      () => this.commit(),
      () => this.emit(),
    )
    this.iconText = new IconTextEditor(this.canvas, () => this.emit(), () => this.commit())
    this.captionText = new CaptionEditor(
      this.canvas,
      (card, text, runs) => {
        const next = this.rebuildCard(card, { caption: { text, runs } })
        this.emit()
        return next
      },
      () => this.commit(),
    )
    this.blockText = new BlockTextEditor(this.canvas, (block, key, value) => this.setBlockText(block, key, value))
    this.chartLabel = new ChartLabelEditor(this.canvas, (chart, data) => {
      chart.setChart(data)
      this.canvas.requestRenderAll()
      this.commit()
    })

    const changed = () => {
      this.letGoOfPick()
      this.emit()
    }
    const squareUp = ({ deselected }: { deselected: FabricObject[] }) => {
      for (const object of deselected) if (object instanceof Connector) object.squareUp()
      for (const object of deselected) if (object instanceof TableObject) object.cellRange = undefined
      if (this.plateBrush && deselected.includes(this.plateBrush.plate)) this.setPlateBrush(undefined)
      this.letGoOfPick()
      this.emit()
    }
    const holdStill = () => {
      const active = this.canvas.getActiveObject()
      if (!(active instanceof ActiveSelection)) return
      const held = active.getObjects().some(isLocked)
      active.set({ lockMovementX: held, lockMovementY: held, lockScalingX: held, lockScalingY: held, lockRotation: held, hasControls: !held })
    }
    this.canvas.on('selection:created', holdStill)
    this.canvas.on('selection:cleared', () => this.endCrop('cancel'))
    this.canvas.on('selection:updated', () => this.endCrop('cancel'))
    this.canvas.on('selection:updated', holdStill)
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !this.cancelDrag()) return
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { capture: true, signal: this.abort.signal },
    )
    keepFlipsOn(this.canvas)
    // Fabric has no way to drop a release, so its handler for it is wrapped. It has already stopped following the pointer by then.
    const fabric = this.canvas as unknown as { __onMouseUp: (e: TPointerEvent) => void }
    const release = fabric.__onMouseUp.bind(this.canvas)
    fabric.__onMouseUp = (e) => {
      if (this.ignoreRelease && !(e as MouseEvent).button) this.ignoreRelease = false
      else release(e)
    }
    this.canvas.on('mouse:down:before', () => {
      this.ignoreRelease = false
    })

    this.canvas.on('selection:created', changed)
    this.canvas.on('selection:updated', squareUp)
    this.canvas.on('selection:cleared', squareUp)
    this.canvas.on('object:moving', (event) => {
      const gate = this.dragGate
      if (gate && event.target === gate.arrow && !gate.passed) {
        const pointer = this.canvas.getViewportPoint(event.e)
        if (Math.hypot(pointer.x - gate.press.x, pointer.y - gate.press.y) < DRAG_THRESHOLD_PX) {
          gate.arrow.set({ left: gate.left, top: gate.top })
          gate.arrow.setCoords()
          return
        }
        gate.passed = true
        this.unstickDraggedArrows()
      }
      this.snapWhileMoving(event)
      if (this.carry) this.applyCarry(this.carry)
      this.calloutsFollow(event.target)
      this.findDropPanel(event.e)
      this.followConnectors()
      this.transforming = true
      this.emitSoon()
    })
    this.canvas.on('object:rotating', ({ e, target }) => {
      this.showAngle(e, target)
      this.followConnectors()
      this.transforming = true
      this.emitSoon()
    })
    this.canvas.on('object:resizing', () => this.followConnectors())
    this.canvas.on('before:transform', ({ e, transform }) => {
      if (this.altCopy?.phase === 'pending') return
      if (this.altCopy === undefined && this.startAltCopy(e, transform)) return
      this.carry = transform.action === 'drag' ? this.startCarry(transform.target instanceof ActiveSelection ? transform.target.getObjects() : [transform.target], transform.target) : undefined
      this.dropPanel = undefined
      this.swapTarget = undefined
      this.rowResize = transform.action?.startsWith('scale') ? this.startRow(transform.target) : undefined
      this.spacesInSelection = transform.action?.startsWith('scale') && transform.target instanceof ActiveSelection ? this.startSpacesInSelection(transform.target) : undefined
      const scaling = transform.action?.startsWith('scale') === true
      this.gridResize = scaling ? (startGridResize(transform.target, this.canvas.getObjects()) ?? startCellResize(transform.target, this.canvas.getObjects())) : undefined
      this.spacesStretch = scaling && transform.target instanceof ActiveSelection ? startSpacesStretch(transform.target) : undefined
      this.heldTables = scaling ? holdTables(transform.target) : undefined
    })
    this.canvas.on('before:transform', ({ e, transform }) => {
      if (this.altCopy?.phase === 'pending') return
      if (transform.action === 'drag' && transform.target instanceof Connector) {
        const press = this.canvas.getViewportPoint(e)
        this.dragGate = { arrow: transform.target, press: { x: press.x, y: press.y }, left: transform.target.left, top: transform.target.top, passed: false }
        return
      }
      this.dragGate = undefined
      if (transform.action === 'drag' || transform.action === 'rotate') this.unstickDraggedArrows()
    })
    this.canvas.on('mouse:down', ({ e, scenePoint }) => {
      const pressed = this.canvas.pressedFor === e ? this.canvas.pressedInComparison : undefined
      this.comparisonClick = pressed && { object: pressed, x: scenePoint.x, y: scenePoint.y }
    })
    this.canvas.on('mouse:up', ({ scenePoint }) => {
      const click = this.comparisonClick
      this.comparisonClick = undefined
      if (!click || Math.hypot(scenePoint.x - click.x, scenePoint.y - click.y) > 3 / this.zoom || !this.canvas.getObjects().includes(click.object)) return
      this.canvas.setActiveObject(click.object)
      this.canvas.requestRenderAll()
      this.emit()
    })
    this.canvas.on('mouse:up', () => this.endAltCopy())
    this.canvas.on('mouse:up', ({ e }) => {
      const pressed = this.chartPress
      this.chartPress = undefined
      if (!pressed) return
      const at = this.canvas.getViewportPoint(e)
      if (Math.hypot(at.x - pressed.x, at.y - pressed.y) < DRAG_THRESHOLD_PX && this.canvas.getActiveObject() === pressed.chart) this.pickChartPart(pressed.role)
    })
    this.canvas.on('mouse:up', ({ e }) => {
      const pressed = this.labelPress
      this.labelPress = undefined
      if (pressed) {
        const at = this.canvas.getViewportPoint(e)
        if (Math.hypot(at.x - pressed.x, at.y - pressed.y) < DRAG_THRESHOLD_PX && this.canvas.getObjects().includes(pressed.part)) {
          this.canvas.setActiveObject(pressed.part)
          this.canvas.requestRenderAll()
          this.emit()
        }
      }
      this.angleTip.hide()
      this.endSnapping()
      this.rowResize = undefined
      this.spacesInSelection = undefined
      this.heldTables = undefined
      if (this.carry || this.dropPanel || this.swapTarget) {
        this.carry = undefined
        this.dropPanel = undefined
        this.swapTarget = undefined
        this.canvas.requestRenderAll()
      }
      if (this.activeTable()) this.emit()
      if (!this.transforming) return
      this.transforming = false
      this.emit()
    })
    this.canvas.on('after:render', ({ ctx }) => {
      if (this.crop && ctx === this.canvas.getContext()) this.crop.draw(ctx)
      this.drawGuides(ctx)
      this.drawDropRing(ctx)
      this.drawLifted(ctx)
      if (ctx === this.canvas.getContext()) drawGridOutlines(ctx, this.canvas.getObjects(), this.zoom, this.hoverGrid, new Set(this.canvas.getActiveObjects()))
      this.drawWaitingSpace(ctx)
      this.drawPickedIcon(ctx)
      this.drawPickedChartPart(ctx)
      this.drawPickedText(ctx)
      this.drawAnchors(ctx)
    })
    this.canvas.on('object:scaling', ({ e, target, transform }) => {
      this.snapWhileResizing(e, target, transform)
      if (target instanceof TableObject || target instanceof ChartObject) target.bakeScale()
      if (this.heldTables?.holder === target) keepTablesUnstretched(this.heldTables)
      if (target instanceof Connector) target.bakeScale(transform.originX as string, transform.originY as string)
      if (target instanceof IconCard) bakeCardScale(target, transform.originX as 'left', transform.originY as 'top', transform.corner)
      if (target instanceof PanelBlock) bakePanelScale(target, transform.originX as 'left', transform.originY as 'top')
      if (target instanceof IconSpace) bakeSpaceScale(target, transform.originX as 'left', transform.originY as 'top')
      this.calloutScaling(target, transform.originX as 'left', transform.originY as 'top')
      if (target instanceof TimelineBlock) bakeTimelineScale(target, transform.originX as 'left')
      if (target instanceof AbstractBlock) this.resizeAbstract(target, transform.originX as 'left')
      if (target instanceof PathwayBlock) this.pathwayScaling(target, transform.originX as string)
      if (target instanceof WellPlate) bakePlateScale(target, transform.originX as 'left', transform.originY as 'top')
      if (target instanceof LegendBlock) bakeLegendScale(target, transform.originX as 'left', transform.originY as 'top')
      if (target instanceof ScaleBar) bakeScaleBarScale(target, transform.originX as 'left', e.shiftKey)
      if (target instanceof ContentSpace) bakeContentScale(target, transform.originX as 'left', transform.originY as 'top')
      if (this.gridResize && 'cells' in this.gridResize && this.gridResize.grid === target) applyGridResize(this.gridResize, this.canvas.getObjects())
      if (this.gridResize && 'target' in this.gridResize && this.gridResize.target === target) applyCellResize(this.gridResize, this.canvas.getObjects())
      if (this.spacesStretch?.selection === target) applySpacesStretch(this.spacesStretch)
      if (this.rowResize?.target === target) this.applyRow(this.rowResize)
      this.layOutAround(target)
      if (this.spacesInSelection?.selection === target) this.sizeSpacesInSelection(this.spacesInSelection, transform.originX as string, transform.originY as string)
      keepBracketArms(target)
      fitWhileResizing(target, transform)
      this.followConnectors()
      this.transforming = true
      this.emitSoon()
    })
    this.canvas.on('object:modified', ({ target, action }) => {
      const gate = this.dragGate
      this.dragGate = undefined
      if (action === 'drag' && gate && gate.arrow === target && !gate.passed) return
      if (action === MOVE_END_ACTION && target instanceof Connector) this.stickEnds(target)
      if (target instanceof ChartObject) target.bakeScale()
      if (target && action?.startsWith('scale')) settleCharts(target)
      if (target instanceof IconCard) bakeCardScale(target, 'center', 'center')
      if (target instanceof PanelBlock) bakePanelScale(target)
      if (target instanceof IconSpace) bakeSpaceScale(target)
      if (target instanceof TimelineBlock) bakeTimelineScale(target)
      if (target instanceof AbstractBlock) this.resizeAbstract(target)
      if (target instanceof PathwayBlock) this.pathwayScaling(target, 'left')
      if (target instanceof WellPlate) bakePlateScale(target)
      if (target instanceof LegendBlock) bakeLegendScale(target)
      if (target instanceof ScaleBar) bakeScaleBarScale(target)
      if (action === 'drag' && this.carry && this.carry.locked.size > 0) this.tradePlaces(this.carry, this.swapTarget)
      else if (action === 'drag' && this.carry) this.dropInto(this.carry, this.dropPanel)
      else if (target) this.layOutAround(target)
      if (target instanceof ActiveSelection && this.spacesInSelection?.selection === target) {
        this.spacesInSelection = undefined
        this.reselectSpaces(target)
      }
      if (target instanceof ActiveSelection && action?.startsWith('scale')) this.bakeInSelection()
      if (target instanceof FigureGroup && this.heldTables?.holder === target) target.triggerLayout()
      if (target && growToFit(target)) this.followConnectors()
      if (target instanceof TableObject) {
        target.bakeScale()
        target.finishDrag()
      }
      this.commit()
    })
    this.canvas.on('text:editing:exited', ({ target }) => {
      this.freshText = undefined
      const placing = target === this.placingText
      if (placing) this.placingText = undefined
      this.commit(undefined, placing)
    })
    this.canvas.on('text:changed', ({ target }) => {
      this.freshText = undefined
      this.calloutsFollow(target)
    })
    this.canvas.on('text:selection:changed', () => this.emit())
    // Fabric ends text editing as soon as a click lands elsewhere, before
    this.canvas.on('mouse:down:before', ({ e }) => {
      const active = this.canvas.getActiveObject()
      this.activeBeforeClick = active
      this.pressPoint = this.canvas.getScenePoint(e)
      const part = active instanceof CalloutLabels ? this.canvas.labelPartAt(active, new Point(this.pressPoint.x, this.pressPoint.y)) : undefined
      const press = this.canvas.getViewportPoint(e)
      this.labelPress = part && { part, x: press.x, y: press.y }
      const chart = this.tool === 'select' && active instanceof ChartObject && !isLocked(active) && active.containsPoint(new Point(this.pressPoint.x, this.pressPoint.y)) && !active.findControl(press) ? active : undefined
      const text = chart?.textAt(this.pressPoint)
      this.chartPress = chart && { chart, role: text && isPickableRole(text.role) ? text.role : undefined, x: press.x, y: press.y }
      this.editingBeforeClick = active instanceof IText && active.isEditing ? active : undefined
      this.piePress = this.otherPieSideAt(new Point(this.pressPoint.x, this.pressPoint.y))
      this.selectArrowAtEnd(e)
    })
    this.canvas.on('mouse:down', (event) => this.onPointerDown(event))
    this.canvas.on('mouse:dblclick', ({ e, target, scenePoint, viewportPoint }) => {
      if (this.tool === 'select' && target && isLocked(target)) return this.tellLocked()
      if (this.tool === 'select' && target instanceof Picture) return this.startCrop()
      const text = target && asText(target)
      if (this.tool === 'select' && text && !text.isEditing && text.editable && !isLocked(text)) return this.startTyping(text, e)
      if (this.tool === 'select' && target && textShapeOf(target) && !isLocked(target)) return this.typeInShape(target, e)
      const words = this.tool === 'select' ? this.blockTextAt(scenePoint) : undefined
      if (words) {
        this.blockText.start(words.block, words.spot, e)
        return this.emit()
      }
      if (this.tool === 'select' && target instanceof IconCard && !isLocked(target) && hitsCaption(target, scenePoint)) {
        this.canvas.setActiveObject(target)
        this.captionText.start(target, e)
        return this.emit()
      }
      if (this.tool === 'select' && target instanceof IconCard && !isLocked(target) && cardIcons(target).length > 1) {
        const icon = cardIcons(target).find((each) => hitsIcon(each, scenePoint))
        if (icon) {
          this.canvas.setActiveObject(target)
          this.picked = { card: target, icon }
          this.canvas.requestRenderAll()
          return this.emit()
        }
      }
      if (this.tool === 'select' && target && isIcon(target) && !isLocked(target) && hitsSlot(target, scenePoint)) {
        this.canvas.setActiveObject(target)
        this.iconText.start(target, e)
        return this.emit()
      }
      if (this.tool === 'select' && target instanceof ChartObject) {
        const text = target.textAt(scenePoint)
        if (text) {
          this.chartLabel.start(target, text)
          this.emit()
        }
        return
      }
      if (this.tool !== 'select' || !(target instanceof TableObject)) return
      const column = target.columnBarAt(viewportPoint)
      if (column !== undefined) {
        if (target.fitColumn(column)) this.canvas.fire('object:modified', { target, action: RESIZE_CELLS_ACTION })
        return this.canvas.requestRenderAll()
      }
      const cell = target.cellAtPoint(scenePoint)
      if (cell) this.cells.start(target, cell)
      this.emit()
    })
    this.canvas.on('mouse:move', (event) => {
      this.lightChartHandle(event.viewportPoint, event.scenePoint)
      this.onPointerMove(event)
    })
    this.canvas.on('mouse:up', (event) => this.onPointerUp(event))
    this.canvas.on('mouse:over', ({ target }) => this.lightGrid(gridUnder(target, this.canvas.getObjects())))
    this.canvas.on('mouse:out', () => this.lightGrid(undefined))
    this.canvas.on('object:added', ({ target }) => {
      this.prepareLayer(target)
      if (target instanceof PanelBlock) panelRules(target)
      if (target instanceof IconSpace) spaceRules(target)
      if (target instanceof SequenceBlock) this.sequenceRules(target)
      this.calloutRules(target)
      if (target instanceof TimelineBlock) this.timelineRules(target)
      if (target instanceof LegendBlock) this.legendRules(target)
    })

    if (saved) void this.restore(saved, true)
  }

  onDelete(listener: (count: number) => void): () => void {
    this.deleteListeners.add(listener)
    return () => this.deleteListeners.delete(listener)
  }

  stillLastStep(): () => boolean {
    const history = this.history
    const state = history.current
    return () => this.history === history && history.current === state
  }

  subscribe(listener: (state: CanvasState) => void): () => void {
    this.listeners.add(listener)
    listener(this.state())
    return () => this.listeners.delete(listener)
  }

  onLockedAttempt(listener: (notice: LockedNotice) => void): () => void {
    this.lockedListeners.add(listener)
    return () => this.lockedListeners.delete(listener)
  }

  private tellLocked(notice: LockedNotice = 'locked'): void {
    for (const listener of this.lockedListeners) listener(notice)
  }

  serialize(): string {
    this.crop?.suspend()
    const data = this.canvas.toObject(OWN_PROPERTIES) as Record<string, unknown>
    this.crop?.resume()
    if (this.lettersSet) data.letters = this.lettersSet
    return JSON.stringify(data)
  }

  get letters(): SlideLetters {
    return this.lettersSet ?? this.lettersFallback
  }

  setSlideLetters(change: Partial<SlideLetters>, mergeKey?: string): void {
    const next = readLetters({ ...this.letters, ...change })
    if (!next || JSON.stringify(next) === JSON.stringify(this.letters)) return
    this.lettersSet = next
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  setLetterStart(context: LetterContext): void {
    if (JSON.stringify(context) === JSON.stringify(this.letterContext)) return
    this.letterContext = context
    if (this.relabel()) {
      this.followConnectors()
      this.canvas.requestRenderAll()
    }
    this.emit()
  }

  private lettersState(): LettersInfo {
    return lettersInfo(this.letters, this.letterContext)
  }

  private relabel(): boolean {
    return syncLetters(this.canvas.getObjects(), this.letters, startIndexOf(this.letters, this.letterContext))
  }

  get drawChoice(): DrawChoice {
    return this.choice
  }

  setTool(tool: Tool): void {
    if (tool !== this.tool) this.cancelDrawing()
    this.tool = tool
    this.anchorHover = undefined
    this.canvas.defaultCursor = tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'crosshair'
    this.canvas.skipTargetFind = tool === 'arrow' || tool === 'line' || tool === 'text'
    this.canvas.selection = tool === 'select'
    if (tool !== 'select') this.canvas.discardActiveObject()
    this.canvas.requestRenderAll()
    this.emit()
  }

  private cancelDrawing(): void {
    if (this.drawing) this.canvas.remove(this.drawing.object)
    if (this.textDrag) this.canvas.remove(this.textDrag.box)
    this.drawing = undefined
    this.textDrag = undefined
  }

  finishTyping(letGo = false): void {
    const active = this.canvas.getActiveObject()
    const shape = active && isShapeTextBox(active) && !letGo ? (this.shapeText.shape ?? this.iconText.icon ?? this.captionText.card ?? this.chartLabel.chart ?? this.blockText.owner) : undefined
    if (active instanceof IText && active.isEditing) active.exitEditing()
    if (shape && this.canvas.getObjects().includes(shape)) this.canvas.setActiveObject(shape)
    else this.canvas.discardActiveObject()
    this.setTool('select')
  }

  pressOutsidePage(): void {
    if (this.cells.editing) this.cells.finish()
    const active = this.canvas.getActiveObject()
    if (active instanceof IText && active.isEditing) this.finishTyping(true)
  }

  setDrawChoice(change: { shape?: ShapeKind; look?: Partial<ArrowLook>; style?: Partial<ShapeStyle> }, restyleSelection = false): boolean {
    this.choice = { shape: change.shape ?? this.choice.shape, look: { ...this.choice.look, ...change.look }, style: { ...this.choice.style, ...change.style } }
    if (change.style || change.shape) this.emit()
    if (!restyleSelection || !change.look) return false
    const active = this.canvas.getActiveObject()
    if (active instanceof Line) {
      const now = lineLook(active)
      if (Object.entries(change.look).every(([key, value]) => now[key as keyof ArrowLook] === value)) return true
    }
    const arrows = this.arrowsToRestyle()
    if (arrows.length === 0) return false
    for (const arrow of arrows) arrow.setLook(change.look)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  setArrowBend(bend: number | undefined): void {
    const arrows = this.canvas.getActiveObjects().filter((object): object is Connector => object instanceof Connector && !object.group)
    if (arrows.length === 0) return
    for (const arrow of arrows) arrow.setLook({ bend: bend === undefined ? undefined : Math.max(-MAX_BEND, Math.min(MAX_BEND, bend)) })
    this.canvas.requestRenderAll()
    this.commit('bend')
  }

  setArrowStyle(change: ArrowStyleChange): void {
    const arrows = this.arrowsToRestyle()
    if (arrows.length === 0) return
    for (const arrow of arrows) {
      const [a, b] = arrow.pagePoints()
      if (change.color) arrow.set({ stroke: change.color })
      if ('outline' in change) arrow.set({ outline: change.outline })
      if (change.outlineWidth !== undefined) arrow.set({ outlineWidth: Math.max(0, change.outlineWidth) })
      if (arrow.outline && !(arrow.outlineWidth! > 0)) arrow.set({ outlineWidth: defaultArrowOutline(arrow.strokeWidth) })
      arrow.setPagePoints(a, b)
    }
    this.canvas.requestRenderAll()
    this.commit(`arrowStyle:${Object.keys(change).sort().join(',')}`)
  }

  reverseArrows(): void {
    const arrows = this.arrowsToRestyle()
    if (arrows.length === 0) return
    for (const arrow of arrows) arrow.setLook({ start: arrow.endEnd, end: arrow.startEnd })
    this.canvas.requestRenderAll()
    this.commit()
  }

  private arrowsToRestyle(): Connector[] {
    const active = this.canvas.getActiveObject()
    if (!(active instanceof Line)) return this.canvas.getActiveObjects().filter((object): object is Connector => object instanceof Connector && !object.group)
    const { x1, y1, x2, y2 } = active.calcLinePoints()
    const matrix = active.calcTransformMatrix()
    const [a, b] = [new Point(x1, y1), new Point(x2, y2)].map((point) => util.transformPoint(point, matrix)) as [Point, Point]
    const arrow = Connector.between(a, b, lineLook(active), { stroke: typeof active.stroke === 'string' ? active.stroke : DEFAULT_STROKE, strokeWidth: active.strokeWidth })
    const kept = active as FabricObject & { name?: string; layerId?: string; figureId?: string }
    for (const key of ['name', 'layerId', 'figureId'] as const) if (kept[key] !== undefined) Object.assign(arrow, { [key]: kept[key] })
    arrow.set({ opacity: active.opacity, visible: active.visible, strokeUniform: true })
    applyShapeRules(arrow)
    if (isLocked(active)) setLocked(arrow, true)
    this.replaceObject(active, arrow)
    return [arrow]
  }

  usedColors(): string[] {
    const counts = new Map<string, number>()
    const painted = allObjects(this.canvas.getObjects()).flatMap((object) => (object instanceof IconCard ? object.getObjects().filter((part) => !(part instanceof Group)) : [object]))
    for (const object of painted) {
      for (const paint of [object.fill, object.stroke]) {
        const hex = typeof paint === 'string' ? toHex(paint) : undefined
        if (hex) counts.set(hex, (counts.get(hex) ?? 0) + 1)
      }
    }
    return [...counts].sort((a, b) => b[1] - a[1]).map(([hex]) => hex)
  }

  setBracketStyle(kind: ShapeKind): void {
    if (BRACKETS.has(kind)) this.setShapeKind(kind)
  }

  setShapeKind(kind: ShapeKind): void {
    this.setDrawChoice({ shape: kind })
    const active = this.canvas.getActiveObject()
    const now = active && !active.group ? kindOf(active) : undefined
    if (!active || !now || now === kind || OPEN_SHAPES.has(kind) !== OPEN_SHAPES.has(now) || BRACKETS.has(kind) !== BRACKETS.has(now) || DOUBLE_BRACKETS.has(kind) !== DOUBLE_BRACKETS.has(now)) return
    const radius = kind === 'rectangle' && now === 'rounded' ? 0 : kind === 'rounded' && !cornerRadiusOf(active) ? undefined : cornerRadiusOf(active)
    this.replaceShape(active, kind, radius)
  }

  setCornerRadius(radius: number): void {
    radius = Math.max(0, radius)
    this.setDrawChoice({ style: { cornerRadius: radius } })
    const active = this.canvas.getActiveObject()
    const kind = active && !active.group ? kindOf(active) : undefined
    if (!active || !kind || !CORNER_SHAPES.has(kind) || cornerRadiusOf(active) === radius) return
    if (!(active instanceof Path)) return this.replaceShape(active, kind, radius)
    Object.assign(active, { cornerRadius: radius })
    redrawOutline(active, true)
    this.canvas.requestRenderAll()
    this.commit('cornerRadius')
  }

  private replaceShape(active: FabricObject, kind: ShapeKind, radius: number | undefined): void {
    let width = active.width * active.scaleX
    let height = active.height * active.scaleY
    if (kind === 'circle') width = height = Math.max(width, height)
    const open = OPEN_SHAPES.has(kind)
    const corners = CORNER_SHAPES.has(kind) ? (radius ?? defaultCornerRadius(kind, width, height)) : undefined
    const drawn = open ? { d: shapePath(kind, width, height), scaleX: 1, scaleY: 1 } : outline(kind, width, height, corners)
    const { fill, stroke, strokeWidth, strokeDashArray, strokeUniform, opacity, angle, flipX, flipY } = active
    const next = new Path(drawn.d, {
      fill: open ? null : fill,
      stroke,
      strokeWidth,
      strokeDashArray,
      strokeUniform,
      opacity,
      angle,
      flipX,
      flipY,
      scaleX: drawn.scaleX,
      scaleY: drawn.scaleY,
      strokeLineCap: 'round',
      strokeLineJoin: 'round',
    })
    for (const prop of OWN_PROPERTIES) {
      const value = (active as unknown as Record<string, unknown>)[prop]
      if (value !== undefined) Object.assign(next, { [prop]: value })
    }
    Object.assign(next, { shapeKind: kind, cornerRadius: corners })
    applyShapeRules(next)
    next.setPositionByOrigin(active.getCenterPoint(), 'center', 'center')
    next.setCoords()
    const index = this.canvas.getObjects().indexOf(active)
    this.canvas.remove(active)
    this.canvas.insertAt(index, next)
    growToFit(next)
    this.canvas.setActiveObject(next)
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit()
  }

  setChartChoice(change: Partial<{ kind: ChartKind; errorBars: ErrorBars }>): void {
    this.chartChoice = { ...this.chartChoice, ...change }
    const errorBars = change.errorBars
    if (errorBars && this.activeChart()) this.updateChart((chart) => ({ ...chart, errorBars }))
  }

  updateChart(change: (chart: ChartData) => ChartData, save = true, mergeKey?: string, fit = false): number | undefined {
    const chart = this.activeChart()
    if (!chart) return undefined
    let next = change(chart.chart)
    let grewFrom: number | undefined
    let top: number | undefined
    if (fit && !chart.angle) {
      const corner = chart.getPointByOrigin('left', 'top')
      const own = next.grown ?? { height: next.height, top: corner.y, grownTop: corner.y }
      const moved = next.grown !== undefined && Math.abs(next.grown.grownTop - corner.y) > 0.5
      const base = { ...next, height: own.height }
      const needed = heightToFit(base, measureText, this.page.height) ?? own.height
      if (needed > own.height) {
        const from = moved ? corner.y : own.top
        top = from + needed > this.page.height ? Math.max(this.page.height - needed, 0) : from
        if (needed > next.height) grewFrom = next.height
        next = { ...next, height: needed, grown: { height: own.height, top: moved ? corner.y : own.top, grownTop: top } }
      } else if (next.grown) {
        top = moved ? corner.y : own.top
        next = { ...next, height: own.height, grown: undefined }
      }
    }
    chart.setChart(next)
    if (top !== undefined) {
      const corner = chart.getPointByOrigin('left', 'top')
      chart.setPositionByOrigin(new Point(corner.x, top), 'left', 'top')
      chart.setCoords()
    }
    this.canvas.requestRenderAll()
    if (save) this.commit(mergeKey)
    else this.emit()
    return grewFrom
  }

  shrinkChartBack(): void {
    const chart = this.activeChart()
    const grown = chart?.chart.grown
    if (!chart || !grown) return
    const corner = chart.getPointByOrigin('left', 'top')
    const moved = Math.abs(grown.grownTop - corner.y) > 0.5
    chart.setChart({ ...chart.chart, height: grown.height, grown: undefined })
    if (!moved) {
      chart.setPositionByOrigin(new Point(chart.getPointByOrigin('left', 'top').x, grown.top), 'left', 'top')
      chart.setCoords()
    }
    this.canvas.requestRenderAll()
    this.commit()
  }

  chartId(): string | undefined {
    const chart = this.activeChart()
    return chart && idOf(chart)
  }

  saveChart(): void {
    this.commit()
  }

  setTableChoice(change: Partial<TableChoice>, restyleSelection = false): void {
    this.tableChoice = { ...this.tableChoice, ...change }
    if (!restyleSelection || this.activeTable() === undefined) return
    this.setTableStyle({ ...(change.layout && { layout: change.layout }), ...(change.look && { look: change.look }) })
  }

  placeScale = 1

  placeWithTool(tool: Tool = this.tool): boolean {
    if (tool === 'select') return false
    const point = this.pageCenter()
    if (tool === 'text') return this.placeText(point)
    const object =
      tool === 'chart' ? this.placeChart(point, point, true) : tool === 'table' ? this.placeTable(point, point, true) : this.placeShape(shapeAt(tool, point.x, point.y, this.choice, this.placeScale))
    this.setTool('select')
    this.canvas.setActiveObject(object)
    this.canvas.requestRenderAll()
    this.emit()
    return true
  }

  private placeText(point: XY): boolean {
    const text = asText(toFabric(shapeAt('text', point.x, point.y, undefined, this.placeScale)))
    if (!text) return false
    this.setTool('select')
    this.styledText(text)
    text.initDimensions()
    text.set({ left: point.x - text.width / 2, top: point.y - text.height / 2 })
    text.setCoords()
    this.add(text)
    this.placingText = text
    text.enterEditing()
    text.selectAll()
    this.freshText = text
    this.emit()
    return true
  }

  addTable(): void {
    this.setTool('select')
    this.placeTable(this.pageCenter(), this.pageCenter(), true)
  }

  private pageCenter(): XY {
    return { x: this.page.width / 2, y: this.page.height / 2 }
  }

  tableCommand(command: TableCommand): void {
    const table = this.activeTable()
    if (!table) return
    if (isLocked(table)) return this.tellLocked()
    this.cells.finish()
    const result = runTableCommand(table.table, table.cellRange, command)
    table.setTable(result.table)
    table.cellRange = result.range
    this.canvas.requestRenderAll()
    this.commit()
  }

  setTableStyle(patch: Partial<TableStyle>): void {
    const table = this.activeTable()
    if (!table) return
    const limit = maxSide(this.page)
    const held = { ...patch, ...(patch.colWidth !== undefined && { colWidth: Math.min(patch.colWidth, limit) }), ...(patch.rowHeight !== undefined && { rowHeight: Math.min(patch.rowHeight, limit) }) }
    table.setTable(styleTable(table.table, table.cellRange, held))
    this.canvas.requestRenderAll()
    this.commit(`${Object.keys(patch).join(',')}:${JSON.stringify(table.cellRange ?? null)}`)
  }

  addShape(spec: ShapeSpec, commit = true): FabricObject {
    const object = toFabric(spec)
    this.add(object, commit)
    return object
  }

  addChart(data: ChartData, at: XY, commit = true): ChartObject {
    const chart = new ChartObject({ chart: data, left: at.x, top: at.y })
    this.add(chart, commit)
    return chart
  }

  attachArrow(arrow: FabricObject, ends: { start?: string; end?: string }, commit = true): void {
    if (!(arrow instanceof Connector)) return
    arrow.set({ attachStart: ends.start ?? arrow.attachStart, attachEnd: ends.end ?? arrow.attachEnd })
    this.followConnectors()
    this.canvas.requestRenderAll()
    if (commit) this.commit()
  }

  takesDropAt(at: { x: number; y: number }): boolean {
    if (at.x >= 0 && at.y >= 0 && at.x <= this.page.width && at.y <= this.page.height) return true
    return iconSpaceAt(at, this.canvas.getObjects()) !== undefined
  }

  async addSvg(svg: string, name: string, at?: { x: number; y: number }, size = 74, iconId?: string): Promise<FabricObject> {
    const { objects, options } = await loadSVGFromString(svg)
    const group = util.groupSVGElements(
      objects.filter((object): object is FabricObject => object !== null),
      options,
    )
    noteIconOrigin(group, iconId)
    const space = at ? iconSpaceAt(at, this.canvas.getObjects()) : this.waitingSpace()
    this.hoverSpace = undefined
    if (space && !isLocked(space)) return this.fillSpace(space, group, name, iconId)
    const center = at ?? { x: this.page.width / 2, y: this.page.height / 2 }
    const area = group.width * group.height
    group.scale(area > 0 ? size / Math.sqrt(area) : size / Math.max(group.width, group.height, 1))
    group.set({ left: center.x - group.getScaledWidth() / 2, top: center.y - group.getScaledHeight() / 2 })
    Object.assign(group, { name, iconId })
    startSlotText(group, iconId)
    this.add(group, false)
    if (!at) this.stepOffTaken([group])
    this.canvas.setActiveObject(group)
    this.commit()
    return group
  }

  async addMatplotlibChart(source: string, name: string, at?: { x: number; y: number }): Promise<{ ok: true; text: MatplotlibText } | Refusal> {
    const chart = await readMatplotlibChart(source, this.abort.signal)
    if (!chart.ok || this.abort.signal.aborted) return chart.ok ? { ok: true, text: chart.text } : chart
    const size = fitMatplotlibChart(chart, this.page)
    const group = new FigureGroup(chart.objects)
    const factor = size.width / chart.width
    group.set({ scaleX: factor, scaleY: factor })
    const center = at ?? { x: this.page.width / 2, y: this.page.height / 2 }
    group.set({ left: center.x - size.width / 2 + group.left * factor, top: center.y - size.height / 2 + group.top * factor })
    Object.assign(group, { name })
    this.add(group, false)
    if (!at) this.stepOffTaken([group])
    this.canvas.setActiveObject(group)
    this.commit()
    return { ok: true, text: chart.text }
  }

  async addPicture(upload: PictureUpload, at?: { x: number; y: number }, step = 0): Promise<FabricObject | undefined> {
    const element = await pictureElement(upload.id)
    if (!element || this.abort.signal.aborted) return undefined
    const size = fitNewPicture(upload, this.page)
    const picture = new Picture(element, {
      uploadId: upload.id,
      uploadType: upload.type,
      naturalWidth: upload.width,
      naturalHeight: upload.height,
      width: upload.width,
      height: upload.height,
      scaleX: size.width / upload.width,
      scaleY: size.height / upload.height,
      name: upload.name,
    })
    const space = at ? iconSpaceAt(at, this.canvas.getObjects()) : this.waitingSpace()
    this.hoverSpace = undefined
    if (space && !isLocked(space)) return this.fillSpaceWithPicture(space, picture)
    const center = at ?? { x: this.page.width / 2, y: this.page.height / 2 }
    const offset = step * PICTURE_STEP_PX
    picture.set({ left: center.x - size.width / 2 + offset, top: center.y - size.height / 2 + offset })
    this.add(picture, false)
    if (!at) this.stepOffTaken([picture])
    this.canvas.setActiveObject(picture)
    this.commit()
    return picture
  }

  private fillSpaceWithPicture(space: IconSpace, picture: Picture): FabricObject {
    const box = spaceBox(space)
    const fitted = fitInside(box, { width: picture.naturalWidth, height: picture.naturalHeight })
    picture.set({ scaleX: fitted.width / picture.naturalWidth, scaleY: fitted.height / picture.naturalHeight })
    setPanelId(picture, panelIdOf(space))
    const index = this.canvas.getObjects().indexOf(space)
    this.canvas.discardActiveObject()
    this.canvas.remove(space)
    this.add(picture, false)
    picture.setPositionByOrigin(new Point(box.x + box.width / 2, box.y + box.height / 2), 'center', 'center')
    picture.setCoords()
    this.canvas.moveObjectTo(picture, index)
    this.canvas.setActiveObject(picture)
    this.canvas.requestRenderAll()
    this.commit()
    return picture
  }

  async replacePicture(upload: PictureUpload): Promise<boolean> {
    const picture = this.onlySelected()
    if (!(picture instanceof Picture) || isLocked(picture)) return false
    const element = await pictureElement(upload.id)
    if (!element || this.abort.signal.aborted || this.canvas.getActiveObject() !== picture) return false
    const middle = picture.getCenterPoint()
    const fitted = fitInside({ width: picture.getScaledWidth(), height: picture.getScaledHeight() }, upload)
    picture.set({ uploadId: upload.id, uploadType: upload.type, naturalWidth: upload.width, naturalHeight: upload.height, cropX: 0, cropY: 0, name: upload.name, scaleX: fitted.width / upload.width, scaleY: fitted.height / upload.height })
    picture.setElement(element, { width: upload.width, height: upload.height })
    picture.setPositionByOrigin(middle, 'center', 'center')
    picture.set('dirty', true)
    picture.setCoords()
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  startCrop(): void {
    if (this.crop) return
    const picture = this.onlySelected()
    if (!(picture instanceof Picture)) return
    if (isLocked(picture)) return this.tellLocked()
    if (this.isTyping() || !picture.hasPicture) return
    this.crop = new PictureCrop(picture, this.canvas, () => this.emit(), (result) => this.endCrop(result))
    this.emit()
  }

  endCrop(result: 'done' | 'cancel'): void {
    const crop = this.crop
    if (!crop) return
    this.crop = undefined
    const apply = result === 'done' && crop.changedBox
    if (apply) crop.applyBox()
    else crop.restore()
    this.canvas.requestRenderAll()
    crop.close()
    if (apply) this.commit()
  }

  resetCrop(): void {
    const picture = this.onlySelected()
    if (!(picture instanceof Picture) || isLocked(picture) || !picture.hasCrop() || this.crop) return
    const from = { x: picture.cropX, y: picture.cropY, w: picture.width, h: picture.height }
    const to = { x: 0, y: 0, w: picture.naturalWidth, h: picture.naturalHeight }
    const { scaleX, scaleY, flipX, flipY, angle } = picture
    const middle = centerAfterCrop({ center: picture.getCenterPoint(), angle, scaleX, scaleY, flipX, flipY }, from, to)
    picture.set({ cropX: 0, cropY: 0, width: to.w, height: to.h })
    picture.setPositionByOrigin(new Point(middle.x, middle.y), 'center', 'center')
    picture.set('dirty', true)
    picture.setCoords()
    this.canvas.requestRenderAll()
    this.commit()
  }

  setPictureCorners(radius: number): void {
    const picture = this.onlySelected()
    if (!(picture instanceof Picture) || isLocked(picture)) return
    const scale = picture.getObjectScaling()
    const next = Math.min(Math.max(0, Math.round(radius)), maxCorner({ width: picture.width * scale.x, height: picture.height * scale.y }))
    if (next === (picture.cornerRadius ?? 0)) return
    picture.set({ cornerRadius: next, dirty: true })
    this.canvas.requestRenderAll()
    this.commit('picture-corners')
  }

  async prepareExport(): Promise<void> {
    const ids = allObjects(this.canvas.getObjects()).flatMap((object) => (object instanceof Picture && object.uploadId ? [object.uploadId] : []))
    if (ids.length > 0) await prepareExportData(ids)
  }

  async refreshPictures(ids?: readonly string[]): Promise<void> {
    const wanted = ids && new Set(ids)
    const pictures = allObjects(this.canvas.getObjects()).filter((object): object is Picture => object instanceof Picture && (wanted ? wanted.has(object.uploadId) : !object.hasPicture))
    for (const picture of pictures) {
      if (!picture.hasPicture) {
        const element = await pictureElement(picture.uploadId)
        if (element && !this.abort.signal.aborted) picture.showElement(element)
      }
      picture.markDirty()
    }
    if (pictures.length > 0 && !this.abort.signal.aborted) this.canvas.requestRenderAll()
  }

  usesUpload(id: string): boolean {
    return allObjects(this.canvas.getObjects()).some((object) => object instanceof Picture && object.uploadId === id)
  }

  async resetIconColors(svgOf: (iconId: string) => string | undefined | Promise<string | undefined> = loadIconSvg): Promise<void> {
    const icons = this.selected().targets.flatMap((target) => this.iconsIn(target)).filter((icon) => typeof (icon as FabricObject & { iconId?: unknown }).iconId === 'string')
    let changed = false
    for (const icon of icons) {
      const svg = await svgOf((icon as unknown as { iconId: string }).iconId)
      if (!svg) continue
      const { objects, options } = await loadSVGFromString(svg)
      const original = iconParts(util.groupSVGElements(objects.filter((object): object is FabricObject => object !== null), options))
      const parts = iconParts(icon)
      if (original.length !== parts.length) continue
      const mode = colorModeOf(icon)
      showBaseColors(icon)
      parts.forEach((part, i) => part.set({ fill: original[i]?.fill, stroke: original[i]?.stroke }))
      setColorMode(icon, mode)
      icon.set({ dirty: true })
      changed = true
    }
    if (!changed) return
    this.canvas.requestRenderAll()
    this.commit()
  }

  async swapIcon(iconId: string, library: IconLookup = libraryEntry): Promise<void> {
    const target = this.selected().targets[0]
    const card = target instanceof IconCard ? target : undefined
    const old = card ? (this.pickedIn(card) ?? cardIcon(card)) : target
    const next = await library(iconId)
    const oldId = old && iconIdOf(old)
    if (!(old instanceof Group) || !isIcon(old) || !next || typeof oldId !== 'string' || oldId === iconId) return
    const { objects, options } = await loadSVGFromString(next.svg)
    const group = util.groupSVGElements(objects.filter((object): object is FabricObject => object !== null), options)
    noteIconOrigin(group, iconId)
    group.set({ scaleX: old.scaleX, scaleY: old.scaleY, angle: old.angle, flipX: old.flipX, flipY: old.flipY, skewX: old.skewX, skewY: old.skewY, opacity: old.opacity })
    for (const prop of OWN_PROPERTIES) {
      const value = (old as unknown as Record<string, unknown>)[prop]
      if (value !== undefined && prop !== 'colorMode' && prop !== 'baseColors' && prop !== 'iconOrigin') Object.assign(group, { [prop]: value })
    }
    if ((group as FabricObject & { slotText?: unknown }).slotText === undefined) startSlotText(group, iconId)
    const oldEntry = await library(oldId)
    const ownName = (old as FabricObject & { name?: string }).name
    const renamed = ownName !== undefined && shortIconName(ownName) !== shortIconName(oldEntry?.name ?? '')
    Object.assign(group, { iconId, name: renamed ? ownName : next.name })
    await carryColors(old, oldId, oldEntry?.svg, group)
    if (card) {
      const inPlace = this.pickedIn(card) === old
      const swapped = replaceCardIcon(card, group as Group, old)
      this.replaceObject(card, swapped)
      if (inPlace) this.picked = { card: swapped, icon: group as Group }
      this.commit()
      return
    }
    group.setPositionByOrigin(old.getCenterPoint(), 'center', 'center')
    group.setCoords()
    const index = this.canvas.getObjects().indexOf(old)
    this.canvas.remove(old)
    this.canvas.insertAt(index, group)
    this.canvas.setActiveObject(group)
    this.canvas.requestRenderAll()
    this.commit()
  }

  async setIconText(text: string, shown: boolean, save = true): Promise<void> {
    const targets = this.selected().targets
    const icon = targets.length === 1 && targets[0] ? (this.pickedIn(targets[0]) ?? iconOf(targets[0])) : undefined
    if (!icon || !slotInfo(icon)) return
    if (needsIconOrigin(icon)) {
      const svg = await loadIconSvg(iconIdOf(icon) ?? '')
      if (svg) setIconOrigin(icon, await iconOriginFromSvg(svg))
    }
    const before = slotInfo(icon)
    setSlotText(icon, text, before?.runs && before.text !== text ? shiftRuns(before.text, text, before.runs) : before?.runs)
    Object.assign(icon, { slotShown: shown })
    refreshSlotText(icon)
    this.canvas.requestRenderAll()
    if (save) this.commit()
    else this.emit()
    await loadFontFace(DEFAULT_FONT, 400, false)
    if (this.abort.signal.aborted) return
    cache.clearFontCache()
    refreshSlotText(icon)
    this.canvas.requestRenderAll()
  }

  saveIconText(): void {
    this.commit()
  }

  addFrame(style: FrameStyle = DEFAULT_FRAME_STYLE): void {
    const { targets } = this.selected()
    const cards = targets.length > 1 ? this.selectedCards() : []
    if (cards.length > 0) {
      lastFrameStyle = style
      this.stopCaptionTyping()
      this.rebuildSelectedCards(cards, (card) => ({ settings: this.restyled(card, style) }))
      this.commit()
      return
    }
    const target = this.onlySelected()
    if (!target || isLocked(target)) return
    const icon = iconOf(target)
    if (!icon) return
    const color = iconMainColor(baseIconColors(icon), iconIdOf(icon)) ?? '#0072b2'
    const settings = styleSettings(style, color)
    lastFrameStyle = style
    if (target instanceof IconCard) {
      this.stopCaptionTyping()
      this.rebuildCard(target, { settings: this.restyled(target, style) })
    } else {
      const index = this.canvas.getObjects().indexOf(target)
      this.canvas.discardActiveObject()
      this.canvas.remove(target)
      const card = frameIcon(icon, settings, objectName(icon))
      this.canvas.insertAt(index, card)
      this.canvas.setActiveObject(card)
      this.canvas.requestRenderAll()
    }
    this.commit()
  }

  private restyled(card: IconCard, style: FrameStyle): FrameSettings {
    const icon = cardIcon(card)
    const color = (icon && iconMainColor(baseIconColors(icon), iconIdOf(icon))) ?? '#0072b2'
    const settings = styleSettings(style, color)
    const now = cardFrameOf(card)
    const before = styleSettings(now.style, color)
    const same = (a: string | null, b: string | null) => (a && toHex(a)) === (b && toHex(b))
    const picked = !isBareHolder(now, card.cardCaption ?? '') && (!same(now.fill, before.fill) || !same(now.outline, before.outline))
    return { ...(picked ? { ...settings, fill: now.fill, outline: now.outline, ...(now.text && { text: now.text }) } : settings), ...(now.holder && { holder: now.holder }), ...(now.gap !== undefined && { gap: now.gap }), ...(now.direction && { direction: now.direction }) }
  }

  private looseIcons(): Group[] | undefined {
    const picked = this.selectedInStackOrder()
    const icons = picked.filter((object): object is Group => object instanceof Group && isLooseIcon(object))
    return picked.length >= 2 && icons.length === picked.length && !this.isTyping() ? icons : undefined
  }

  frameTogether(style: FrameStyle = DEFAULT_FRAME_STYLE): void {
    const icons = this.looseIcons()
    if (!icons) return
    this.canvas.discardActiveObject()
    for (const icon of icons) icon.setCoords()
    const middles = new Map(icons.map((icon) => [icon, icon.getCenterPoint()]))
    const at = (icon: Group) => middles.get(icon) ?? icon.getCenterPoint()
    const spread = (axis: 'x' | 'y') => Math.max(...icons.map((icon) => at(icon)[axis])) - Math.min(...icons.map((icon) => at(icon)[axis]))
    const direction = spread('x') > spread('y') ? 'across' : 'down'
    const axis = direction === 'across' ? 'x' : 'y'
    const ordered = [...icons].sort((a, b) => at(a)[axis] - at(b)[axis])
    const first = ordered.at(0)
    if (!first) return
    const boxes = icons.map((icon) => icon.getBoundingRect())
    const middle = new Point(
      (Math.min(...boxes.map((box) => box.left)) + Math.max(...boxes.map((box) => box.left + box.width))) / 2,
      (Math.min(...boxes.map((box) => box.top)) + Math.max(...boxes.map((box) => box.top + box.height))) / 2,
    )
    const lowest = Math.min(...icons.map((icon) => this.canvas.getObjects().indexOf(icon)))
    const mean = (side: 'scaleX' | 'scaleY') => icons.reduce((total, icon) => total + Math.abs(icon[side]), 0) / icons.length
    const [scaleX, scaleY] = [mean('scaleX'), mean('scaleY')]
    const color = iconMainColor(baseIconColors(first), iconIdOf(first)) ?? '#0072b2'
    const caption = [...new Set(ordered.map((icon) => objectName(icon).replace(/,.*$/s, '').trim()))].join(', ')
    lastFrameStyle = style
    for (const icon of icons) {
      this.canvas.remove(icon)
      icon.set({ scaleX: scaleX * (icon.scaleX < 0 ? -1 : 1), scaleY: scaleY * (icon.scaleY < 0 ? -1 : 1) })
    }
    const card = frameIcons(ordered, { ...styleSettings(style, color), direction }, caption, middle)
    Object.assign(card, { name: caption })
    this.canvas.insertAt(Math.max(0, lowest), card)
    this.canvas.setActiveObject(card)
    this.canvas.requestRenderAll()
    this.commit()
  }

  get frameStyle(): FrameStyle {
    return lastFrameStyle
  }

  private selectedCards(): IconCard[] {
    const { targets } = this.selected()
    const only = targets.at(0)
    if (targets.length === 1) return only instanceof IconCard ? [only] : []
    const cards = targets.filter((object): object is IconCard => object instanceof IconCard && !isLocked(object) && cardFrameOf(object).holder === undefined)
    return cards.length === targets.length ? cards : []
  }

  private rebuildSelectedCards(cards: IconCard[], change: (card: IconCard) => Parameters<typeof rebuildCard>[1]): void {
    const only = cards.at(0)
    if (only && cards.length === 1) {
      this.rebuildCard(only, change(only))
      return
    }
    const selection = this.canvas.getActiveObject()
    if (!(selection instanceof ActiveSelection)) return
    const objects = selection.getObjects()
    this.canvas.discardActiveObject()
    const next = objects.map((object) => {
      const fresh = object instanceof IconCard && cards.includes(object) ? rebuildCard(object, change(object)) : undefined
      if (fresh) this.replaceObject(object, fresh)
      return fresh ?? object
    })
    this.canvas.setActiveObject(new ActiveSelection(next, { canvas: this.canvas }))
    this.canvas.requestRenderAll()
  }

  setFrame(change: Partial<FrameSettings>, mergeKey?: string): void {
    this.stopCaptionTyping()
    const cards = this.selectedCards()
    if (cards.length === 0) return
    this.rebuildSelectedCards(cards, (card) => {
      const settings = { ...cardFrameOf(card), ...change }
      if (change.fill !== undefined && change.text === undefined) delete settings.text
      const look = { ...card.cardText }
      if (change.text !== undefined) delete look.color
      return { settings, text: look }
    })
    this.commit(mergeKey)
  }

  setCaption(caption: string): void {
    const card = this.onlySelected()
    if (!(card instanceof IconCard) || card.cardCaption === caption) return
    const before = captionOf(card)
    this.rebuildCard(card, { caption: { text: caption, runs: before.runs && shiftRuns(before.text, caption, before.runs) } })
    this.commit('frame-caption')
  }

  async setCaptionStyle(change: Partial<TextStyle>): Promise<void> {
    const cards = this.selectedCards()
    const first = cards.at(0)
    if (!first) return
    const look = { ...captionStyle(first), ...change }
    if (change.font !== undefined || change.weight !== undefined || change.bold !== undefined || change.italic !== undefined) await loadFontFace(fontByName(look.font) ?? DEFAULT_FONT, drawnWeight(look), look.italic)
    const now = this.selectedCards()
    if (now.length !== cards.length || now.some((card) => !cards.includes(card))) return
    this.rebuildSelectedCards(cards, (card) => ({ text: { ...card.cardText, ...change } }))
    this.commit(`caption:${Object.keys(change).join(',')}`)
  }

  addCaptionSymbol(symbol: string): void {
    const card = this.onlySelected()
    if (!(card instanceof IconCard)) return
    this.rebuildCard(card, { caption: { text: (card.cardCaption ?? '') + symbol, runs: card.cardCaptionStyles } })
    this.commit()
  }

  removeFrame(): void {
    this.stopCaptionTyping()
    const card = this.onlySelected()
    if (!(card instanceof IconCard)) return
    const holder = cardFrameOf(card).holder
    if (holder) {
      this.rebuildCard(card, { settings: holderSettings(holder) })
      this.commit()
      return
    }
    const index = this.canvas.getObjects().indexOf(card)
    this.canvas.discardActiveObject()
    this.canvas.remove(card)
    const icons = unframe(card)
    for (const [i, icon] of icons.entries()) {
      if (i > 0) Object.assign(icon, { figureId: newId() })
      this.canvas.insertAt(index + i, icon)
    }
    const only = icons.at(0)
    if (icons.length > 1) this.canvas.setActiveObject(new ActiveSelection(icons, { canvas: this.canvas }))
    else if (only) this.canvas.setActiveObject(only)
    this.canvas.requestRenderAll()
    this.commit()
  }

  addPanel(): void {
    this.addBlock(emptyPanel)
  }

  addBlock(make: (center: { x: number; y: number }, area?: { width: number; height: number }) => Block): void {
    if (this.isTyping()) return
    this.setTool('select')
    const emptyPage = !this.canvas.getObjects().some((object) => !object.excludeFromExport)
    const { panel, spaces, inner } = make(this.pageCenter(), emptyPage ? chartSizeForPage(this.page, true) : undefined)
    if (panel instanceof PanelBlock && Object.getPrototypeOf(panel) === PanelBlock.prototype && this.canvas.getObjects().some((object) => (object instanceof GridBlock ? gridSettingsOf(object).letters : object instanceof PanelBlock && settingsOf(object).letter))) panel.panel = { ...settingsOf(panel), letter: true }
    this.canvas.discardActiveObject()
    this.add(panel, false)
    for (const space of spaces) {
      setPanelId(space, idOf(panel))
      this.add(space, false)
    }
    for (const { holder, objects } of inner ?? []) {
      for (const object of objects) {
        setPanelId(object, idOf(holder))
        this.add(object, false)
      }
    }
    if (panel instanceof SequenceBlock) this.layOut(panel)
    if (panel instanceof PathwayBlock) this.fitPathwayToPage(panel)
    this.calloutRules(panel)
    this.stepOffTaken([panel, ...spaces, ...(inner ?? []).flatMap(({ objects }) => objects)])
    if (panel instanceof PathwayBlock) this.placePathwayPlus(panel)
    this.canvas.setActiveObject(panel)
    this.canvas.requestRenderAll()
    this.commit()
  }

  private stepOffTaken(placed: readonly FabricObject[]): void {
    const [lead] = placed
    if (!lead) return
    const middle = (object: FabricObject) => {
      const box = plainBox(object)
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const own = new Set(placed)
    const others = this.canvas.getObjects().filter((object) => !own.has(object) && object.visible && object.constructor === lead.constructor).map(middle)
    const at = middle(lead)
    let offset = 0
    while (others.some((other) => Math.abs(other.x - at.x - offset) < 1 && Math.abs(other.y - at.y - offset) < 1)) offset += PASTE_OFFSET_PX
    if (offset === 0) return
    for (const object of placed) {
      object.set({ left: object.left + offset, top: object.top + offset })
      object.setCoords()
    }
  }

  private blockTextAt(point: Point): { block: FabricObject; spot: TextSpot } | undefined {
    const top = this.canvas
      .getObjects()
      .toReversed()
      .find((object) => object.visible && object.evented && this.canvas._checkTarget(object, point))
    if (!top || isLocked(top)) return undefined
    const holder = this.sequenceOf(top)
    if (holder instanceof ComparisonBlock && isLocked(holder)) return undefined
    const spot = blockTextSpots(top, (sequence) => {
      const steps = this.stepsOf(sequence)
      return sequence.planLayout(steps, plainBox, orderedSteps(sequence, steps, plainBox)[0])
    }).find((each) => onSpot(each, point))
    return spot && { block: top, spot }
  }

  private setBlockText(block: FabricObject, key: string, value: string): void {
    if (!this.canvas.getObjects().includes(block)) return
    const [kind, id = ''] = key.split(':')
    const put = (list: readonly string[]) => {
      const next = [...list]
      while (next.length < Number(id)) next.push('')
      next[Number(id)] = value
      return next
    }
    if (block instanceof ScaleBar) {
      const change = parseScaleText(value)
      if (!change) return
      block.setScaleBar(change, change.length !== undefined ? 'left' : 'center')
    } else if (block instanceof LegendBlock) {
      block.setLegend(kind === 'title' ? { title: value } : { rows: block.legend.rows.map((row) => (row.id === id ? { ...row, label: value } : row)) })
    } else if (block instanceof PanelBlock) {
      updatePanel(block, { title: value })
      const holder = this.sequenceOf(block)
      if (holder instanceof ComparisonBlock) this.layOut(holder, block)
    } else if (block instanceof ComparisonBlock) {
      block.comparison = { ...comparisonSettingsOf(block), arrowLabel: value }
      this.layOut(block, this.sidesOf(block)[0])
    } else if (block instanceof SequenceBlock) {
      if (block instanceof AbstractBlock) {
        const settings = abstractSettingsOf(block)
        block.abstract = { ...settings, ...(kind === 'title' ? { title: value } : kind === 'heading' ? { headings: put(settings.headings) } : { captions: put(settings.captions) }) }
      } else if (block instanceof PathwayBlock && (kind === 'role' || kind === 'verb')) {
        const settings = pathwaySettingsOf(block)
        block.pathway = { ...settings, ...(kind === 'role' ? { roles: put(settings.roles) } : { verbs: put(settings.verbs) }) }
      } else {
        const settings = sequenceSettingsOf(block)
        block.sequence = { ...settings, ...(kind === 'title' ? { title: value } : { labels: put(settings.labels) }) }
      }
      this.layOut(block, orderedSteps(block, this.stepsOf(block), plainBox)[0])
    }
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit()
  }

  private sequenceOf(object: FabricObject): SequenceBlock | undefined {
    const id = panelIdOf(object)
    return id ? this.canvas.getObjects().find((other): other is SequenceBlock => other instanceof SequenceBlock && idOf(other) === id) : undefined
  }

  private stepsOf(sequence: SequenceBlock): FabricObject[] {
    return contentsOf(sequence, this.canvas.getObjects())
  }

  private growForTitle(panel: PanelBlock, grow: number): void {
    if (Math.abs(grow) < 0.01) return
    const body = bodyOf(panel)
    setPanelBox(panel, { ...body, height: body.height + grow })
    for (const content of contentsOf(panel, this.canvas.getObjects())) this.moveStep(content, 0, grow)
  }

  private readonly moveStep = (step: FabricObject, dx: number, dy: number): void => {
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return
    for (const object of [step, ...descendantsOf(step, this.canvas.getObjects())]) {
      object.set({ left: object.left + dx, top: object.top + dy })
      object.setCoords()
    }
  }

  private layOut(sequence: SequenceBlock, pinned?: FabricObject): void {
    if (sequence instanceof ComparisonBlock) this.styleSides(sequence)
    layOutSequence(sequence, this.stepsOf(sequence), plainBox, pinned, this.moveStep)
    this.sequenceRules(sequence)
    this.followConnectors()
  }

  private layOutAround(target: FabricObject): void {
    const sequence = this.sequenceOf(target)
    if (sequence) {
      this.layOut(sequence, target)
      return
    }
    const side = this.holdersById().get(panelIdOf(target) ?? '')
    const comparison = side && this.sequenceOf(side)
    if (side && comparison instanceof ComparisonBlock) this.layOut(comparison, side)
  }

  private relayOut(ids: Iterable<string | undefined>, keep: (step: FabricObject) => boolean = () => true): void {
    for (const id of new Set(ids)) {
      const sequence = id ? this.canvas.getObjects().find((object): object is SequenceBlock => object instanceof SequenceBlock && idOf(object) === id) : undefined
      if (!sequence) continue
      const steps = this.stepsOf(sequence)
      if (steps.length === 0 && !(sequence instanceof AbstractBlock)) {
        this.canvas.remove(sequence)
        continue
      }
      this.layOut(sequence, orderedSteps(sequence, steps, plainBox).find(keep))
    }
  }

  private sequenceRules(sequence: SequenceBlock): void {
    if (sequence instanceof AbstractBlock) {
      const { ml, mr } = controlsUtils.createObjectDefaultControls()
      sequence.set({ lockRotation: true, lockScalingX: false, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
      sequence.controls = { ml, mr }
      sequence.setCoords()
      return
    }
    sequence.set({ lockRotation: true, lockScalingX: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
    const { direction, look } = sequenceSettingsOf(sequence)
    const family = familyOf(look)
    if (sequence instanceof ComparisonBlock || !canAddStep(family, this.stepsOf(sequence).length)) {
      sequence.controls = {}
      sequence.setCoords()
      return
    }
    if (sequence instanceof PathwayBlock) return this.pathwayRules(sequence)
    const across = family === 'cycle' ? false : family === 'branch' ? look === 'fan' : direction === 'across'
    const corner = family === 'cycle'
    sequence.controls = {
      addStep: new FabricControl({
        x: corner ? 0.5 : across ? 0.5 : 0,
        y: corner ? 0.5 : across ? 0 : 0.5,
        offsetX: corner ? 14 : across ? 20 : 0,
        offsetY: corner ? 14 : across ? 0 : 20,
        sizeX: 24,
        sizeY: 24,
        cursorStyle: 'pointer',
        actionName: 'addStep',
        mouseUpHandler: (_event, transform) => {
          if (transform.target === sequence) this.addStep()
          return true
        },
        render: (ctx, left, top) => drawPlus(ctx, left, top),
      }),
    }
    sequence.setCoords()
  }

  private editableAbstract(): AbstractBlock | undefined {
    const only = this.onlySelected()
    return only instanceof AbstractBlock && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  abstractSelected(): boolean {
    return this.onlySelected() instanceof AbstractBlock
  }

  setAbstract(change: Partial<AbstractSettings>, mergeKey?: string): void {
    const block = this.editableAbstract()
    if (!block) return
    const settings = abstractSettingsOf(block)
    const restyled = change.look !== undefined && change.look !== settings.look
    const before = sequenceBox(block)
    const next = { ...settings, ...change, headings: [...(change.headings ?? settings.headings)], captions: [...(change.captions ?? settings.captions)] }
    for (const key of ['titleStyles', 'headingStyles', 'captionStyles'] as const) if (!next[key]?.length) delete next[key]
    block.abstract = next
    if (restyled) this.restyleAbstract(block, before)
    else this.layOut(block)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  private restyleAbstract(block: AbstractBlock, current: PlainBox): void {
    const { box, sizes } = this.startRestyle(block, current)
    block.abstract = { ...abstractSettingsOf(block), width: box.width, spread: 0 }
    this.layOut(block)
    block.abstract = { ...abstractSettingsOf(block), spread: Math.max(ABSTRACT_MIN_SPREAD, box.height - sequenceBox(block).height) }
    this.layOut(block)
    for (let round = 0; round < 3 && sequenceBox(block).height > box.height + 0.5; round++) {
      const contents = this.stepsOf(block)
      const tallest = Math.max(...contents.map((content) => sizeOfContent(content).height))
      const k = Math.max(0.3, (tallest - (sequenceBox(block).height - box.height)) / tallest)
      for (const content of contents) this.scaleContent(content, k)
      this.layOut(block)
    }
    const now = sequenceBox(block)
    this.shiftWithContents(block, box.x + box.width / 2 - (now.x + now.width / 2), box.y + box.height / 2 - (now.y + now.height / 2))
    this.layOut(block)
    this.finishRestyle(block, box, sizes)
  }

  setAbstractText(field: 'headings' | 'captions', index: number, text: string, runs?: ScriptRun[]): void {
    const block = this.editableAbstract()
    if (!block) return
    const settings = abstractSettingsOf(block)
    const list = [...settings[field]]
    list[index] = text
    const styles = field === 'headings' ? 'headingStyles' : 'captionStyles'
    this.setAbstract({ [field]: list, [styles]: setRunsIn(settings[styles], index, runs) ?? [] }, `abstract-${field}-${index}`)
  }

  private resizeAbstract(block: AbstractBlock, originX: 'left' | 'center' | 'right' = 'left'): void {
    const held = block.getPointByOrigin(originX, 'top')
    if (!takeWidthFromScale(block, originX)) return
    this.layOut(block)
    const now = block.getPointByOrigin(originX, 'top')
    this.shiftWithContents(block, held.x - now.x, held.y - now.y)
  }

  private syncAbstracts(): boolean {
    let changed = false
    for (const block of this.canvas.getObjects()) {
      if (!(block instanceof AbstractBlock) || block.group) continue
      const steps = this.stepsOf(block)
      const empty = steps.length < PARTS ? emptyParts(block, steps, plainBox) : []
      if (empty.length === 0) continue
      const middles = partMiddles(block, steps, plainBox)
      const color = abstractSettingsOf(block).color
      for (const index of empty) {
        const space = emptySpaceFor(index, middles.at(index) ?? { x: 0, y: 0 }, color)
        setPanelId(space, idOf(block))
        this.add(space, false)
      }
      this.layOut(block)
      changed = true
    }
    return changed
  }

  private timelineRules(block: TimelineBlock): void {
    block.set({ lockRotation: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
    const { ml, mr } = block.controls
    block.controls = {
      ...(ml && { ml }),
      ...(mr && { mr }),
      addEvent: new FabricControl({
        x: 0.5,
        y: 0.5,
        offsetX: 14,
        offsetY: 14,
        sizeX: 24,
        sizeY: 24,
        cursorStyle: 'pointer',
        actionName: 'addEvent',
        mouseUpHandler: (_event, transform) => {
          if (transform.target === block) this.addEvent()
          return true
        },
        render: (ctx, left, top) => drawPlus(ctx, left, top),
      }),
    }
    block.setCoords()
  }

  private editableTimeline(): TimelineBlock | undefined {
    const only = this.onlySelected()
    return only instanceof TimelineBlock && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  setTimeline(change: Partial<TimelineSettings>, mergeKey?: string): void {
    const block = this.editableTimeline()
    if (!block) return
    const settings = timelineSettingsOf(block)
    const before = timelineBox(block)
    const restyled = change.style !== undefined && change.style !== settings.style
    const next = { ...settings, ...change }
    block.timeline = restyled && change.width === undefined ? { ...next, width: axisWidthFor(next, before.width) } : next
    redrawTimeline(block)
    if (restyled) {
      const now = timelineBox(block)
      block.set({ left: block.left + before.x + before.width / 2 - (now.x + now.width / 2), top: block.top + before.y + before.height / 2 - (now.y + now.height / 2) })
      block.setCoords()
    }
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  addEvent(): void {
    const block = this.editableTimeline()
    if (!block) return
    const settings = timelineSettingsOf(block)
    const event = nextEvent(settings)
    this.setTimeline({ events: [...settings.events, event], length: Math.max(settings.length, event.day) })
  }

  setEvent(index: number, change: Partial<TimelineEvent>, mergeKey?: string): void {
    const block = this.editableTimeline()
    if (!block) return
    const settings = timelineSettingsOf(block)
    const events = settings.events.map((event, i) => (i === index ? { ...event, ...change } : event))
    const day = events.at(index)?.day ?? 0
    this.setTimeline({ events, length: Math.max(settings.length, day) }, mergeKey)
  }

  removeEvent(index: number): boolean {
    const block = this.editableTimeline()
    if (!block) return false
    const settings = timelineSettingsOf(block)
    if (settings.events.length < 2 || !settings.events.at(index)) return false
    this.setTimeline({ events: settings.events.filter((_, i) => i !== index) })
    return true
  }

  removeEventKind(kind: number): boolean {
    const block = this.editableTimeline()
    if (!block) return false
    const settings = timelineSettingsOf(block)
    if (settings.kinds.length < 2 || !settings.kinds.at(kind)) return false
    const events = settings.events.filter((event) => event.kind !== kind).map((event) => (event.kind > kind ? { ...event, kind: event.kind - 1 } : event))
    this.setTimeline({ kinds: settings.kinds.filter((_, i) => i !== kind), events: events.length > 0 ? events : [{ kind: 0, day: 0 }] })
    return true
  }

  detachTimeline(): boolean {
    const block = this.editableTimeline()
    if (!block) return false
    const index = this.canvas.getObjects().indexOf(block)
    const outer = panelIdOf(block)
    this.canvas.discardActiveObject()
    const parts = detachedTimelineParts(block)
    this.canvas.remove(block)
    for (const part of parts) {
      ;(part as Own).figureId = newId()
      setPanelId(part, outer)
      part.setCoords()
    }
    this.canvas.insertAt(Math.max(0, index), ...parts)
    this.select(parts)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  makeRow(): number {
    if (this.isTyping()) return 0
    const steps = this.rowCandidates()
    if (steps.length < 2) return 0
    const objects = this.canvas.getObjects()
    const middles = steps.map((step) => plainBox(step)).map((box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 }))
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values)
    const direction = spread(middles.map((point) => point.x)) >= spread(middles.map((point) => point.y)) ? 'across' : 'down'
    const outer = new Set(steps.map(panelIdOf))
    const holder = outer.size === 1 ? [...outer][0] : undefined
    const left = new Set(steps.map(panelIdOf).filter((id) => id !== holder))
    this.canvas.discardActiveObject()
    const sequence = buildSequence({ ...DEFAULT_SEQUENCE, direction, labels: [] }, steps, plainBox, this.moveStep)
    this.add(sequence, false)
    setPanelId(sequence, holder)
    for (const step of steps) setPanelId(step, idOf(sequence))
    const lowest = Math.min(...steps.map((step) => objects.indexOf(step)))
    this.canvas.moveObjectTo(sequence, Math.max(0, lowest))
    this.layOut(sequence, orderedSteps(sequence, steps, plainBox)[0])
    this.relayOut(left)
    this.canvas.setActiveObject(sequence)
    this.canvas.requestRenderAll()
    this.commit()
    return steps.length
  }

  private rowCandidates(): FabricObject[] {
    const picked = this.selectedInStackOrder()
    if (picked.length < 2 || picked.some(isLocked)) return []
    return picked.filter((object) => !(object instanceof Connector) && !(object instanceof Arrow) && !(object instanceof Line))
  }

  addStep(): void {
    const only = this.onlySelected()
    const sequence = only instanceof SequenceBlock ? only : only && this.sequenceOf(only)
    if (!sequence || sequence instanceof AbstractBlock || isLocked(sequence) || this.isTyping()) return
    const steps = orderedSteps(sequence, this.stepsOf(sequence), plainBox)
    if (sequence instanceof PathwayBlock) return this.addPathwayStep(sequence, steps)
    const last = steps.at(-1)
    const settings = sequenceSettingsOf(sequence)
    const family = familyOf(settings.look)
    if (!canAddStep(family, steps.length)) return
    const across = settings.direction === 'across'
    const box = last ? plainBox(last) : { x: sequenceBox(sequence).x, y: sequenceBox(sequence).y, width: NEW_SPACE_SIZE, height: NEW_SPACE_SIZE }
    const size = { width: Math.min(160, Math.max(28, box.width)), height: Math.min(160, Math.max(28, box.height)) }
    const corner =
      family !== 'sequence'
        ? newStepCorner(settings.look, steps.map(plainBox), size, settings.gap)
        : across
          ? { x: box.x + box.width + settings.gap, y: box.y + (box.height - size.height) / 2 }
          : { x: box.x + (box.width - size.width) / 2, y: box.y + box.height + settings.gap }
    const space = buildIconSpace(corner, size, undefined)
    const kept = Boolean(settings.labels[steps.length])
    const labelStyles = setRunsIn(settings.labelStyles, steps.length, kept ? runsIn(settings.labelStyles, steps.length) : undefined)
    const next: SequenceSettings = { ...withoutKey(settings, 'labelStyles'), labels: Object.assign([...settings.labels], { [steps.length]: nextLabel(settings.labels, steps.length) }), ...(labelStyles ? { labelStyles } : {}) }
    this.addStepSpace(sequence, steps, space, next)
  }

  private addStepSpace(sequence: SequenceBlock, steps: readonly FabricObject[], space: IconSpace, settings: SequenceSettings, pathway?: PathwaySettings): void {
    const before = sequenceBox(sequence)
    const axes = this.fitAxes(sequence)
    const margin = mmToPx(PAGE_MARGIN_MM)
    const within = (axis: 'width' | 'height') => before[axis] <= this.page[axis] - 2 * margin + 0.5
    const putOff = axes.some((axis) => {
      const start = axis === 'width' ? before.x : before.y
      return within(axis) && (start < -0.5 || start + before[axis] > this.page[axis] + 0.5)
    })
    if (axes.every(within) && !putOff && !this.stepFit(sequence, [...steps, space], steps[0], settings, pathway).fits) {
      this.onNoRoomForStep?.()
      return
    }
    setPanelId(space, idOf(sequence))
    const index = Math.max(...[sequence, ...steps].map((object) => this.canvas.getObjects().indexOf(object))) + 1
    this.add(space, false)
    this.canvas.moveObjectTo(space, index)
    sequence.sequence = settings
    if (sequence instanceof PathwayBlock) sequence.pathway = pathway
    this.layOut(sequence, steps[0])
    if (!putOff) this.fitOnPage(sequence)
    this.canvas.discardActiveObject()
    this.canvas.setActiveObject(sequence)
    this.canvas.requestRenderAll()
    this.commit()
  }

  onNoRoomForStep?: () => void

  private fitAxes(sequence: SequenceBlock): ('width' | 'height')[] {
    if (sequence instanceof PathwayBlock) return ['height']
    const { look, direction } = sequenceSettingsOf(sequence)
    if (familyOf(look) !== 'sequence') return ['width', 'height']
    return [direction === 'across' ? 'width' : 'height']
  }

  private stepFit(sequence: SequenceBlock, steps: readonly FabricObject[], first: FabricObject | undefined, settings: SequenceSettings, pathway?: PathwaySettings): { fits: boolean; spacing: number; scales: Map<FabricObject, number> } {
    const axes = this.fitAxes(sequence)
    const margin = mmToPx(PAGE_MARGIN_MM)
    const smallest = pathway ? PATHWAY_SMALLEST_STEP : SMALLEST_STEP
    const side = (step: FabricObject) => Math.max(1, Math.min(plainBox(step).width, plainBox(step).height))
    const scaleOf = (step: FabricObject, k: number) => (isHolder(step) || step instanceof TimelineBlock ? 1 : Math.max(k, Math.min(1, smallest / side(step))))
    const row = familyOf(settings.look) === 'sequence'
    const spacing = pathway ? (pathway.spread ?? 1) : settings.gap
    const floor = Math.min(spacing, pathway ? PATHWAY_TIGHT_SPREAD[pathway.look] : row ? MIN_GAP[settings.look] : PROCESS_TIGHT_GAP[settings.look])
    const ok = (each: number, k: number) => {
      const boxOf = (step: FabricObject) => scaledBox(scaleOf(step, k))(step)
      const { frame } = pathway ? pathwayPlan({ ...pathway, spread: each }, settings, steps, boxOf, first) : sequencePlan({ ...settings, gap: each }, steps, boxOf, first)
      return axes.every((axis) => frame[axis] <= this.page[axis] - 2 * margin + 0.5)
    }
    const least = Math.min(1, smallest / Math.max(...steps.map(side)))
    let k = 1
    let fitted = spacing
    if (pathway || row) {
      fitted = largest(floor, spacing, (each) => ok(each, 1))
      if (!ok(fitted, 1)) k = largest(least, 1, (each) => ok(fitted, each))
    } else {
      k = largest(least, 1, (each) => ok(spacing, each))
      if (!ok(spacing, k)) fitted = Math.floor(largest(floor, spacing, (each) => ok(each, k)))
    }
    return { fits: ok(fitted, k), spacing: fitted, scales: new Map(steps.map((step) => [step, scaleOf(step, k)])) }
  }

  private fitOnPage(sequence: SequenceBlock): void {
    const axes = this.fitAxes(sequence)
    const margin = mmToPx(PAGE_MARGIN_MM)
    const box = sequenceBox(sequence)
    const out = axes.filter((axis) => {
      const start = axis === 'width' ? box.x : box.y
      return start < margin - 0.5 || start + box[axis] > this.page[axis] - margin + 0.5
    })
    if (out.length === 0) return
    const steps = this.stepsOf(sequence)
    const first = orderedSteps(sequence, steps, plainBox)[0]
    const settings = sequenceSettingsOf(sequence)
    const pathway = sequence instanceof PathwayBlock ? pathwaySettingsOf(sequence) : undefined
    const { spacing, scales } = this.stepFit(sequence, steps, first, settings, pathway)
    if (sequence instanceof PathwayBlock && pathway) {
      if (spacing !== (pathway.spread ?? 1)) sequence.pathway = { ...pathway, spread: spacing }
    } else sequence.sequence = { ...settings, gap: spacing }
    for (const [step, scale] of scales) this.scaleContent(step, scale)
    this.layOut(sequence, first)
    const now = sequenceBox(sequence)
    const dx = out.includes('width') ? (this.page.width - now.width) / 2 - now.x : 0
    const dy = out.includes('height') ? (this.page.height - now.height) / 2 - now.y : 0
    for (const step of steps) this.moveStep(step, dx, dy)
    this.layOut(sequence, first)
  }

  removeStep(index: number): boolean {
    const only = this.onlySelected()
    const sequence = only instanceof SequenceBlock ? only : only && this.sequenceOf(only)
    if (!sequence || sequence instanceof AbstractBlock || isLocked(sequence) || this.isTyping()) return false
    const steps = orderedSteps(sequence, this.stepsOf(sequence), plainBox)
    const step = steps.at(index)
    if (!step || steps.length <= (sequence instanceof PathwayBlock ? 2 : minSteps(familyOf(sequenceSettingsOf(sequence).look)))) return false
    this.forgetLabels([step])
    this.canvas.discardActiveObject()
    this.canvas.remove(...withDescendants([step], this.canvas.getObjects()))
    this.layOut(sequence, steps.find((other) => other !== step))
    this.canvas.setActiveObject(sequence)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  private forgetLabels(going: readonly FabricObject[]): void {
    const bySequence = new Map<SequenceBlock, Set<FabricObject>>()
    for (const object of going) {
      const sequence = this.sequenceOf(object)
      if (sequence) bySequence.set(sequence, (bySequence.get(sequence) ?? new Set()).add(object))
    }
    for (const [sequence, gone] of bySequence) {
      const settings = sequenceSettingsOf(sequence)
      const order = orderedSteps(sequence, this.stepsOf(sequence), plainBox)
      const labelStyles = filterRunsIn(settings.labelStyles, (i) => gone.has(order.at(i) ?? sequence))
      sequence.sequence = { ...withoutKey(settings, 'labelStyles'), labels: settings.labels.filter((_, i) => !gone.has(order.at(i) ?? sequence)), ...(labelStyles ? { labelStyles } : {}) }
      if (sequence instanceof PathwayBlock) sequence.pathway = withoutSteps(pathwaySettingsOf(sequence), order.length, new Set(order.flatMap((step, i) => (gone.has(step) ? [i] : []))))
    }
  }

  setSequence(change: Partial<SequenceSettings>, mergeKey?: string): void {
    const sequence = this.onlySelected()
    if (!(sequence instanceof SequenceBlock) || isLocked(sequence)) return
    const settings = sequenceSettingsOf(sequence)
    const newLook = change.look && change.look !== settings.look ? change.look : undefined
    const gap = newLook && change.gap === undefined ? LOOK_GAP[newLook] : (change.gap ?? settings.gap)
    sequence.sequence = { ...settings, ...change, gap, labels: [...(change.labels ?? settings.labels)] }
    const saved = sequence.sequence
    if (change.title !== undefined && !('titleStyles' in change)) delete saved.titleStyles
    if (!saved.titleStyles?.length) delete saved.titleStyles
    if (!saved.labelStyles?.length) delete saved.labelStyles
    if (newLook && change.gap === undefined) return this.restyleInBox(sequence, sequenceBox(sequence), mergeKey)
    const turned = change.direction !== undefined && change.direction !== settings.direction && this.onPage(sequenceBox(sequence))
    this.layOut(sequence, orderedSteps(sequence, this.stepsOf(sequence), plainBox)[0])
    if (turned) this.fitOnPage(sequence)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  private onPage(box: PlainBox): boolean {
    return box.x >= -0.5 && box.y >= -0.5 && box.x + box.width <= this.page.width + 0.5 && box.y + box.height <= this.page.height + 0.5
  }

  private startRestyle(block: SequenceBlock, current: PlainBox): { box: PlainBox; sizes: ContentSizes } {
    const contents = descendantsOf(block, this.canvas.getObjects())
    const kept = this.styleBoxes.get(block)
    const untouched = kept?.signature === this.sizesSignature(block) ? kept : undefined
    const size = untouched ?? current
    const box = { x: current.x + (current.width - size.width) / 2, y: current.y + (current.height - size.height) / 2, width: size.width, height: size.height }
    if (untouched) for (const [content, was] of untouched.sizes) if (contents.includes(content)) this.sizeContent(content, was)
    return { box, sizes: untouched?.sizes ?? new Map(contents.map((content) => [content, sizeOfContent(content)])) }
  }

  private finishRestyle(block: SequenceBlock, box: PlainBox, sizes: ContentSizes): void {
    this.styleBoxes.set(block, { width: box.width, height: box.height, sizes, signature: this.sizesSignature(block) })
  }

  private sizesSignature(block: SequenceBlock): string {
    return descendantsOf(block, this.canvas.getObjects())
      .map((content) => `${Math.round(sizeOfContent(content).width)}x${Math.round(sizeOfContent(content).height)}`)
      .join(' ')
  }

  private sizeContent(content: FabricObject, size: { width: number; height: number }): void {
    if (isHolder(content) || content instanceof TimelineBlock) return
    const now = sizeOfContent(content)
    if (Math.abs(now.width - size.width) < 0.01 && Math.abs(now.height - size.height) < 0.01) return
    if (content instanceof ContentSpace || content instanceof ChartObject) {
      const box = cellBox(content)
      setCellBox(content, { x: box.x + (box.width - size.width) / 2, y: box.y + (box.height - size.height) / 2, width: size.width, height: size.height })
      return
    }
    this.sizeStepTo(content, size)
  }

  private scaleContent(content: FabricObject, k: number): void {
    if (Math.abs(k - 1) < 1e-4) return
    const now = sizeOfContent(content)
    this.sizeContent(content, { width: now.width * k, height: now.height * k })
  }

  private restyleInBox(sequence: SequenceBlock, current: PlainBox, mergeKey?: string): void {
    const { box, sizes } = this.startRestyle(sequence, current)
    const steps = this.stepsOf(sequence)
    const first = orderedSteps(sequence, steps, plainBox)[0]
    const settings = sequenceSettingsOf(sequence)
    const row = familyOf(settings.look) === 'sequence' ? (settings.direction === 'across' ? 'width' : 'height') : undefined
    const fits = (gap: number, k = 1) => {
      const frame = sequencePlan({ ...settings, gap }, steps, scaledBox(k), first).frame
      return row ? frame[row] <= box[row] + 0.01 : frame.width <= box.width + 0.5 && frame.height <= box.height + 0.5
    }
    const minGap = MIN_GAP[settings.look]
    let k = 1
    let gap: number
    if (fits(minGap)) {
      gap = largest(minGap, GAP_RANGE.max, (each) => fits(each))
      if (!row) gap = Math.floor(gap)
      else if (gap === GAP_RANGE.max) k = largest(1, 3, (each) => fits(GAP_RANGE.max, each))
    } else if (row) {
      gap = minGap
      const smallest = Math.min(1, SMALLEST_STEP / Math.max(...steps.map((step) => sizeOfContent(step)[row])))
      k = largest(smallest, 1, (each) => fits(minGap, each))
    } else {
      const lookGap = LOOK_GAP[settings.look]
      k = largest(0.2, 1, (each) => fits(lookGap * each, each))
      gap = Math.floor(lookGap * k)
    }
    sequence.sequence = { ...settings, gap }
    for (const step of steps) this.scaleContent(step, k)
    this.layOut(sequence, first)
    const now = sequenceBox(sequence)
    const dx = box.x + box.width / 2 - (now.x + now.width / 2)
    const dy = box.y + box.height / 2 - (now.y + now.height / 2)
    for (const step of steps) this.moveStep(step, dx, dy)
    this.layOut(sequence, first)
    this.finishRestyle(sequence, box, sizes)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  private sizeStepTo(step: FabricObject, size: { width: number; height: number }): void {
    if (isHolder(step) || step instanceof TimelineBlock) return
    if (step instanceof IconSpace) {
      const middle = step.getCenterPoint()
      resizeIconSpace(step, size, PATHWAY_SMALLEST_STEP)
      step.setPositionByOrigin(middle, 'center', 'center')
      step.setCoords()
      return
    }
    const now = stepSize(step)
    if (now.width <= 0 || now.height <= 0) return
    const middle = step.getCenterPoint()
    step.set({ scaleX: (step.scaleX * size.width) / now.width, scaleY: (step.scaleY * size.height) / now.height })
    step.setPositionByOrigin(middle, 'center', 'center')
    if (step instanceof ContentSpace) bakeContentScale(step, 'center', 'center')
    if (step instanceof IconCard) bakeCardScale(step, 'center', 'center')
    step.setCoords()
  }

  private resizeStep(step: FabricObject, k: number): void {
    if (isHolder(step) || step instanceof TimelineBlock) return
    const middle = step.getCenterPoint()
    const smallest = step instanceof IconSpace ? Math.min(spaceSize(step).width, spaceSize(step).height) : undefined
    step.set({ scaleX: step.scaleX * k, scaleY: step.scaleY * k })
    step.setPositionByOrigin(middle, 'center', 'center')
    if (step instanceof IconSpace) bakeSpaceScale(step, 'center', 'center', smallest)
    if (step instanceof ContentSpace) bakeContentScale(step, 'center', 'center')
    step.setCoords()
  }

  setStepLabel(index: number, text: string, runs?: ScriptRun[]): void {
    const sequence = this.onlySelected()
    if (!(sequence instanceof SequenceBlock)) return
    const settings = sequenceSettingsOf(sequence)
    const labels = [...settings.labels]
    while (labels.length < index) labels.push('')
    labels[index] = text
    const labelStyles = setRunsIn(settings.labelStyles, index, runs)
    this.setSequence({ labels, labelStyles }, `sequence-label-${index}`)
  }

  private pathwayRules(block: PathwayBlock): void {
    block.set({ lockScalingX: false, lockScalingFlip: true })
    const { ml, mr } = controlsUtils.createObjectDefaultControls()
    const at = block.plusAt ?? { x: -0.5, y: 0.5 }
    block.controls = {
      ml,
      mr,
      addStep: new FabricControl({
        x: at.x,
        y: at.y,
        sizeX: 24,
        sizeY: 24,
        cursorStyle: 'pointer',
        actionName: 'addStep',
        mouseUpHandler: (_event, transform) => {
          if (transform.target === block) this.addStep()
          return true
        },
        render: (ctx, left, top) => drawPlus(ctx, left, top),
      }),
    }
    block.setCoords()
  }

  private placePathwayPlus(block: PathwayBlock): void {
    const steps = this.stepsOf(block)
    if (steps.length > 0) block.planLayout(steps, plainBox, orderedSteps(block, steps, plainBox)[0])
    this.sequenceRules(block)
  }

  private pathwayScaling(block: PathwayBlock, originX: string): void {
    if (block.scaleX === 1 && block.scaleY === 1) return
    const box = sequenceBox(block)
    const right = box.x + box.width
    block.pathway = { ...pathwaySettingsOf(block), width: Math.max(PATHWAY_WIDTH.min, Math.min(PATHWAY_WIDTH.max, box.width)) }
    block.set({ scaleX: 1, scaleY: 1 })
    const first = orderedSteps(block, this.stepsOf(block), plainBox)[0]
    this.layOut(block, first)
    if (originX === 'right') {
      const now = sequenceBox(block)
      const dx = right - (now.x + now.width)
      if (Math.abs(dx) > 0.01) {
        for (const step of this.stepsOf(block)) this.moveStep(step, dx, 0)
        this.layOut(block, first)
      }
    }
  }

  private fitPathwayToPage(block: PathwayBlock): void {
    const room = chartSizeForPage(this.page, true).height
    for (let round = 0; round < 3; round++) {
      const steps = this.stepsOf(block)
      const height = sequenceBox(block).height
      if (height <= room + 0.5) break
      const stepsHeight = steps.reduce((sum, step) => sum + plainBox(step).height, 0)
      if (stepsHeight <= 0) break
      const k = Math.max(0.3, (stepsHeight - (height - room)) / stepsHeight)
      for (const step of steps) this.resizeStep(step, k)
      this.layOut(block, orderedSteps(block, steps, plainBox)[0])
    }
    const box = sequenceBox(block)
    const center = this.pageCenter()
    const dx = center.x - (box.x + box.width / 2)
    const dy = center.y - (box.y + box.height / 2)
    for (const step of this.stepsOf(block)) this.moveStep(step, dx, dy)
    this.layOut(block, orderedSteps(block, this.stepsOf(block), plainBox)[0])
  }

  private addPathwayStep(block: PathwayBlock, steps: readonly FabricObject[]): void {
    const settings = pathwaySettingsOf(block)
    const index = insertIndex(settings, steps.length)
    const before = steps.at(index - 1)
    const after = steps.at(index)
    const above = before ? plainBox(before) : sequenceBox(block)
    const afterChain = index - 1 > (settings.ligand ? 1 : 0)
    const size = Math.min(160, Math.max(PATHWAY_SMALLEST_STEP, afterChain ? Math.min(above.width, above.height) : NEW_SPACE_SIZE * 0.9))
    const middle = above.x + above.width / 2
    const next = after && plainBox(after)
    const top = next ? Math.min(above.y + above.height + 1, next.y + next.height / 2 - size / 2 - 1) : above.y + above.height + 30
    const space = buildIconSpace({ x: middle - size / 2, y: top }, { width: size, height: size }, undefined)
    resizeIconSpace(space, { width: size, height: size }, PATHWAY_SMALLEST_STEP)
    const changed = withStepAt(settings, sequenceSettingsOf(block).labels, index, steps.length, sequenceSettingsOf(block).labelStyles)
    const names = { ...withoutKey(sequenceSettingsOf(block), 'labelStyles'), labels: changed.names, ...(changed.nameStyles ? { labelStyles: changed.nameStyles } : {}) }
    this.addStepSpace(block, steps, space, names, changed.pathway)
  }

  setLigand(on: boolean): boolean {
    const block = this.onlySelected()
    if (!(block instanceof PathwayBlock) || isLocked(block) || this.isTyping()) return false
    const settings = pathwaySettingsOf(block)
    if (settings.ligand === on) return false
    const steps = orderedSteps(block, this.stepsOf(block), plainBox)
    const [first, second] = steps
    if (!first) return false
    if (!on) {
      if (second) {
        this.forgetLabels([first])
        this.canvas.remove(...withDescendants([first], this.canvas.getObjects()))
        this.layOut(block, second)
      } else block.pathway = { ...settings, ligand: false }
    } else {
      const below = plainBox(first)
      const size = Math.min(160, Math.max(28, Math.min(below.width, below.height) * (4 / 7)))
      const space = buildIconSpace({ x: below.x + (below.width - size) / 2, y: below.y - size - 1 }, { width: size, height: size }, undefined)
      setPanelId(space, idOf(block))
      const position = Math.max(...[block, ...steps].map((object) => this.canvas.getObjects().indexOf(object))) + 1
      this.add(space, false)
      this.canvas.moveObjectTo(space, position)
      const names = sequenceSettingsOf(block).labels
      block.sequence = { ...sequenceSettingsOf(block), labels: ['Ligand', ...names] }
      block.pathway = { ...settings, ligand: true, roles: ['', ...settings.roles], verbs: ['', ...settings.verbs] }
      this.layOut(block, first)
    }
    this.canvas.setActiveObject(block)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  setPathway(change: Partial<Omit<PathwaySettings, 'ligand'>>, mergeKey?: string): void {
    const block = this.onlySelected()
    if (!(block instanceof PathwayBlock) || isLocked(block)) return
    const settings = pathwaySettingsOf(block)
    const restyled = change.look !== undefined && change.look !== settings.look
    const before = sequenceBox(block)
    block.pathway = { ...settings, ...change }
    if (restyled) this.restylePathway(block, before)
    else this.layOut(block, orderedSteps(block, this.stepsOf(block), plainBox)[0])
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  private restylePathway(block: PathwayBlock, current: PlainBox): void {
    const { box, sizes } = this.startRestyle(block, current)
    const steps = this.stepsOf(block)
    const first = orderedSteps(block, steps, plainBox)[0]
    const settings = { ...pathwaySettingsOf(block), width: box.width }
    const names = sequenceSettingsOf(block)
    const heightWith = (spread: number) => pathwayPlan({ ...settings, spread }, names, steps, plainBox, first).frame.height
    let spread: number
    if (heightWith(SPREAD.max) <= box.height) spread = SPREAD.max
    else if (heightWith(SPREAD.min) >= box.height) spread = SPREAD.min
    else {
      let low = SPREAD.min
      let high = SPREAD.max
      for (let round = 0; round < 30; round++) {
        const middle = (low + high) / 2
        if (heightWith(middle) <= box.height) low = middle
        else high = middle
      }
      spread = low
    }
    block.pathway = { ...settings, spread }
    this.layOut(block, first)
    for (let round = 0; round < 3 && sequenceBox(block).height > box.height + 0.5; round++) {
      const stepsHeight = steps.reduce((sum, step) => sum + plainBox(step).height, 0)
      const k = Math.max(0.3, (stepsHeight - (sequenceBox(block).height - box.height)) / stepsHeight)
      for (const step of steps) this.resizeStep(step, k)
      this.layOut(block, first)
    }
    const now = sequenceBox(block)
    const dx = box.x + box.width / 2 - (now.x + now.width / 2)
    const dy = box.y + box.height / 2 - (now.y + now.height / 2)
    for (const step of steps) this.moveStep(step, dx, dy)
    this.layOut(block, first)
    this.finishRestyle(block, box, sizes)
  }

  setPathwayStep(index: number, change: { name?: string; role?: string; verb?: string; nameRuns?: ScriptRun[]; roleRuns?: ScriptRun[]; verbRuns?: ScriptRun[] }): void {
    const block = this.onlySelected()
    if (!(block instanceof PathwayBlock) || isLocked(block)) return
    const settings = pathwaySettingsOf(block)
    const sequence = sequenceSettingsOf(block)
    const put = (list: readonly string[], value: string | undefined) => {
      const next = [...list]
      if (value === undefined) return next
      while (next.length < index) next.push('')
      next[index] = value
      return next
    }
    const styled = (list: RunList | undefined, text: string | undefined, runs: ScriptRun[] | undefined) => (text === undefined ? list : setRunsIn(list, index, runs))
    const labelStyles = styled(sequence.labelStyles, change.name, change.nameRuns)
    block.sequence = { ...withoutKey(sequence, 'labelStyles'), labels: put(sequence.labels, change.name), ...(labelStyles ? { labelStyles } : {}) }
    const roleStyles = styled(settings.roleStyles, change.role, change.roleRuns)
    const verbStyles = styled(settings.verbStyles, change.verb, change.verbRuns)
    this.setPathway({ roles: put(settings.roles, change.role), verbs: put(settings.verbs, change.verb), roleStyles, verbStyles }, `pathway-${Object.keys(change).join(',')}-${index}`)
  }

  private comparisonOf(object: FabricObject): ComparisonBlock | undefined {
    if (object instanceof ComparisonBlock) return object
    const holder = this.sequenceOf(object)
    return holder instanceof ComparisonBlock ? holder : undefined
  }

  private sidesOf(comparison: ComparisonBlock): FabricObject[] {
    return orderedSteps(comparison, this.stepsOf(comparison), plainBox)
  }

  private comparisonInfo(comparison: ComparisonBlock): ComparisonSettings & { titles: string[]; titleStyles: (ScriptRun[] | undefined)[] } {
    const sides = this.sidesOf(comparison)
    return {
      ...comparisonSettingsOf(comparison),
      titles: sides.map((side) => (side instanceof PanelBlock ? settingsOf(side).title : objectName(side))),
      titleStyles: sides.map((side) => (side instanceof PanelBlock ? settingsOf(side).titleStyles : undefined)),
    }
  }

  private styleSides(comparison: ComparisonBlock): void {
    const settings = comparisonSettingsOf(comparison)
    const objects = this.canvas.getObjects()
    this.sidesOf(comparison).forEach((side, i) => styleSide(side, settings, i, contentsOf(side, objects)))
  }

  comparisonSelected(): boolean {
    const only = this.onlySelected()
    return only !== undefined && this.comparisonOf(only) !== undefined
  }

  private selectedComparison(): ComparisonBlock | undefined {
    const only = this.onlySelected()
    const comparison = only && this.comparisonOf(only)
    return comparison && !isLocked(comparison) ? comparison : undefined
  }

  setComparison(change: Partial<ComparisonSettings>, mergeKey?: string): void {
    const comparison = this.selectedComparison()
    if (!comparison) return
    const settings = comparisonSettingsOf(comparison)
    const newLook = change.look && change.look !== settings.look ? change.look : undefined
    const between = newLook && change.between === undefined && settings.between !== 'vs' ? LOOK_BETWEEN[newLook] : (change.between ?? settings.between)
    const before = sequenceBox(comparison)
    comparison.comparison = { ...settings, ...change, between }
    if (newLook) this.restyleComparison(comparison, before)
    else this.layOut(comparison, this.sidesOf(comparison)[0])
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  private restyleComparison(comparison: ComparisonBlock, current: PlainBox): void {
    const { box, sizes } = this.startRestyle(comparison, current)
    const sides = this.sidesOf(comparison).filter((side): side is PanelBlock => side instanceof PanelBlock)
    const middleOf = (area: PlainBox) => ({ x: area.x + area.width / 2, y: area.y + area.height / 2 })
    const held = sides.map((side) => {
      const room = middleOf(innerOf(side))
      return contentsOf(side, this.canvas.getObjects()).map((content) => {
        const at = middleOf(plainBox(content))
        return { content, size: sizeOfContent(content), dx: at.x - room.x, dy: at.y - room.y }
      })
    })
    const layOut = () => this.layOut(comparison, sides[0])
    layOut()
    for (let round = 0; round < 4; round++) {
      const now = sequenceBox(comparison)
      const dw = box.width - now.width
      const dh = box.height - now.height
      if (Math.abs(dw) < 0.25 && Math.abs(dh) < 0.25) break
      for (const [i, side] of sides.entries()) {
        const body = bodyOf(side)
        const { padding } = settingsOf(side)
        const contents = held.at(i) ?? []
        const least = {
          width: Math.max(0, ...contents.map((each) => each.size.width)) + 2 * padding,
          height: Math.max(0, ...contents.map((each) => each.size.height)) + (innerOf(side).y - body.y) + padding,
        }
        setPanelBox(side, { x: body.x, y: body.y, width: Math.max(least.width, body.width + dw / sides.length), height: Math.max(least.height, body.height + dh) })
      }
      layOut()
    }
    for (const [i, side] of sides.entries()) {
      const room = middleOf(innerOf(side))
      for (const { content, dx, dy } of held.at(i) ?? []) {
        const at = middleOf(plainBox(content))
        this.moveStep(content, room.x + dx - at.x, room.y + dy - at.y)
      }
    }
    const now = sequenceBox(comparison)
    for (const side of sides) this.moveStep(side, box.x + box.width / 2 - (now.x + now.width / 2), box.y + box.height / 2 - (now.y + now.height / 2))
    layOut()
    this.finishRestyle(comparison, box, sizes)
  }

  setComparisonTitle(index: number, title: string, runs?: ScriptRun[]): void {
    const comparison = this.selectedComparison()
    const side = comparison && this.sidesOf(comparison).at(index)
    if (!comparison || !(side instanceof PanelBlock)) return
    const sides = this.sidesOf(comparison).filter((each): each is PanelBlock => each instanceof PanelBlock)
    const before = Math.max(0, ...sides.map(titleExtra))
    updatePanel(side, { title, titleStyles: runs })
    const grow = Math.max(0, ...sides.map(titleExtra)) - before
    for (const each of sides) this.growForTitle(each, grow)
    this.layOut(comparison, side)
    this.canvas.requestRenderAll()
    this.commit(`comparison-title-${index}`)
  }

  swapSides(): void {
    const comparison = this.selectedComparison()
    if (!comparison || this.isTyping()) return
    const sides = this.sidesOf(comparison)
    if (sides.length < 2) return
    for (const { side, dx } of swapMoves(sides)) this.shiftWithContents(side, dx, 0)
    this.layOut(comparison, this.sidesOf(comparison)[0])
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit()
  }

  private onlyPlate(): WellPlate | undefined {
    const only = this.onlySelected()
    return only instanceof WellPlate && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  setPlateBrush(id: string | null | undefined): void {
    const before = this.plateBrush?.plate
    const plate = id === undefined ? undefined : this.onlyPlate()
    this.plateBrush = plate && id !== undefined ? { plate, id } : undefined
    for (const each of new Set([before, plate])) if (each) each.hoverCursor = this.plateBrush?.plate === each ? 'crosshair' : null
    this.emit()
  }

  setPlate(change: Partial<Omit<PlateSettings, 'wells'>> & { wells?: WellCount }, mergeKey?: string): void {
    const plate = this.onlyPlate()
    if (!plate) return
    const sized = change.wells !== undefined && change.wells !== plate.plate.wells ? resizedPlate(plate.plate, change.wells) : {}
    plate.setPlate({ ...change, ...sized })
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  addPlateCondition(): string | undefined {
    const plate = this.onlyPlate()
    if (!plate) return undefined
    const { conditions } = plate.plate
    const used = new Set(conditions.map((condition) => condition.color.toLowerCase()))
    const color = NEW_CONDITION_COLORS.find((each) => !used.has(each)) ?? '#71717a'
    let n = conditions.length + 1
    while (conditions.some((condition) => condition.name === `Condition ${n}`)) n++
    const condition: PlateCondition = { id: newId(), name: `Condition ${n}`, color, short: String(n) }
    plate.setPlate({ conditions: [...conditions, condition] })
    this.plateBrush = { plate, id: condition.id }
    plate.hoverCursor = 'crosshair'
    this.canvas.requestRenderAll()
    this.commit()
    return condition.id
  }

  updatePlateCondition(id: string, change: Partial<Omit<PlateCondition, 'id'>>, mergeKey?: string): void {
    const plate = this.onlyPlate()
    if (!plate) return
    plate.setPlate({ conditions: plate.plate.conditions.map((condition) => (condition.id === id ? { ...condition, ...change } : condition)) })
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  removePlateCondition(id: string): boolean {
    const plate = this.onlyPlate()
    if (!plate || !plate.plate.conditions.some((condition) => condition.id === id)) return false
    const map = Object.fromEntries(Object.entries(plate.plate.map).filter(([, each]) => each !== id))
    plate.setPlate({ conditions: plate.plate.conditions.filter((condition) => condition.id !== id), map })
    if (this.plateBrush?.plate === plate && this.plateBrush.id === id) this.setPlateBrush(undefined)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  private startPlatePaint(point: XY, target: FabricObject | undefined): boolean {
    const brush = this.plateBrush
    if (!brush || target !== brush.plate || this.activeBeforeClick !== target || this.canvas._currentTransform?.corner) return false
    const part = brush.plate.partAt(point)
    if (!part) return false
    this.canvas._currentTransform = null
    const { rows, cols } = brush.plate.plateGeometry
    if ('row' in part || 'col' in part) {
      const wells = 'row' in part ? Array.from({ length: cols }, (_, c) => wellName(part.row, c)) : Array.from({ length: rows }, (_, r) => wellName(r, part.col))
      this.paintWells(brush.plate, wells, brush.id)
      return true
    }
    this.plateDrag = { plate: brush.plate, from: part.well, to: part.well }
    this.showPlatePaint()
    return true
  }

  private dragPlatePaint(point: XY): void {
    const drag = this.plateDrag
    if (!drag) return
    const to = drag.plate.nearestWell(point)
    if (to.r === drag.to.r && to.c === drag.to.c) return
    drag.to = to
    this.showPlatePaint()
  }

  private showPlatePaint(): void {
    const drag = this.plateDrag
    const brush = this.plateBrush
    if (!drag || !brush) return
    const color = brush.id === null ? null : (drag.plate.plate.conditions.find((condition) => condition.id === brush.id)?.color ?? null)
    drag.plate.preview = { wells: new Set(this.boxWells(drag)), color, box: { r0: drag.from.r, c0: drag.from.c, r1: drag.to.r, c1: drag.to.c } }
    drag.plate.set({ dirty: true })
    this.canvas.requestRenderAll()
  }

  private endPlatePaint(): void {
    const drag = this.plateDrag
    this.plateDrag = undefined
    if (!drag) return
    drag.plate.preview = undefined
    this.paintWells(drag.plate, this.boxWells(drag), this.plateBrush?.id ?? null)
  }

  private cancelPlatePaint(): void {
    const drag = this.plateDrag
    this.plateDrag = undefined
    if (!drag) return
    drag.plate.preview = undefined
    drag.plate.set({ dirty: true })
    this.canvas.requestRenderAll()
  }

  private boxWells({ from, to }: { from: { r: number; c: number }; to: { r: number; c: number } }): string[] {
    const wells: string[] = []
    for (let r = Math.min(from.r, to.r); r <= Math.max(from.r, to.r); r++) for (let c = Math.min(from.c, to.c); c <= Math.max(from.c, to.c); c++) wells.push(wellName(r, c))
    return wells
  }

  private paintWells(plate: WellPlate, wells: readonly string[], id: string | null): void {
    const map = { ...plate.plate.map }
    let changed = false
    for (const well of wells) {
      if ((map[well] ?? null) === id) continue
      changed = true
      if (id === null) delete map[well]
      else map[well] = id
    }
    plate.set({ dirty: true })
    if (changed) {
      plate.setPlate({ map })
      this.followConnectors()
    }
    this.canvas.requestRenderAll()
    if (changed) this.commit()
    else this.emit()
  }

  detachPlate(): boolean {
    const plate = this.onlyPlate()
    if (!plate) return false
    const index = this.canvas.getObjects().indexOf(plate)
    const outer = panelIdOf(plate)
    this.setPlateBrush(undefined)
    this.canvas.discardActiveObject()
    const parts = detachedPlateParts(plate)
    this.canvas.remove(plate)
    for (const part of parts) {
      ;(part as Own).figureId = newId()
      setPanelId(part, outer)
    }
    this.canvas.insertAt(Math.max(0, index), ...parts)
    this.select(parts)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  private legendRules(legend: LegendBlock): void {
    const across = legend.legend.layout === 'across'
    const { tl, tr, bl, br } = legend.controls
    legend.controls = {
      ...(tl && { tl }),
      ...(tr && { tr }),
      ...(bl && { bl }),
      ...(br && { br }),
      addRow: new FabricControl({
        x: across ? 0.5 : 0,
        y: across ? 0 : 0.5,
        offsetX: across ? 22 : 0,
        offsetY: across ? 0 : 22,
        sizeX: 24,
        sizeY: 24,
        cursorStyle: 'pointer',
        actionName: 'addRow',
        mouseUpHandler: (_event, transform) => {
          if (transform.target === legend) this.addLegendRow()
          return true
        },
        render: (ctx, left, top) => drawPlus(ctx, left, top),
      }),
    }
    legend.setCoords()
  }

  private onlyLegend(): LegendBlock | undefined {
    const only = this.onlySelected()
    return only instanceof LegendBlock && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  setLegend(change: Partial<Omit<LegendSettings, 'rows'>>, mergeKey?: string): void {
    const legend = this.onlyLegend()
    if (!legend) return
    const middle = legend.getCenterPoint()
    const own = legend.legend.ownSize ?? legend.legend.size
    if (change.size !== undefined) change = { ...change, ownSize: undefined }
    else if (change.layout !== undefined && change.layout !== legend.legend.layout) change = { ...change, size: own, ownSize: undefined }
    if (change.look !== undefined && change.look !== legend.legend.look && change.size === undefined) {
      const kept = legend.styleBox
      const same = kept && Math.abs(kept.after.width - legend.width) < 0.5 && Math.abs(kept.after.height - legend.height) < 0.5
      const box = same ? kept.box : { width: legend.width, height: legend.height }
      change = { ...change, size: sizeToFit({ ...legend.legend, ...change }, box), ownSize: own }
      legend.setLegend(change)
      legend.styleBox = { box, after: { width: legend.width, height: legend.height } }
    }
    legend.setLegend(change)
    if (change.look !== undefined || change.layout !== undefined) {
      legend.setPositionByOrigin(middle, 'center', 'center')
      legend.setCoords()
    }
    if (change.layout !== undefined) this.legendRules(legend)
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  addLegendRow(kind?: LegendRow['kind']): string | undefined {
    const legend = this.onlyLegend()
    if (!legend) return undefined
    const row = nextLegendRow(legend.legend, kind)
    legend.setLegend({ rows: [...legend.legend.rows, row] })
    this.canvas.requestRenderAll()
    this.commit()
    return row.id
  }

  updateLegendRow(id: string, change: Partial<Omit<LegendRow, 'id'>>, mergeKey?: string): void {
    const legend = this.onlyLegend()
    if (!legend) return
    legend.setLegend({ rows: legend.legend.rows.map((row) => (row.id === id ? { ...row, ...change } : row)) })
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  removeLegendRow(id: string): boolean {
    const legend = this.onlyLegend()
    if (!legend || legend.legend.rows.length <= 1 || !legend.legend.rows.some((row) => row.id === id)) return false
    legend.setLegend({ rows: legend.legend.rows.filter((row) => row.id !== id) })
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  private onlyScaleBar(): ScaleBar | undefined {
    const only = this.onlySelected()
    return only instanceof ScaleBar && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  setScaleBar(change: Partial<ScaleBarSettings>, mergeKey?: string): void {
    const bar = this.onlyScaleBar()
    if (!bar) return
    bar.setScaleBar(fitScaleBar(bar.scaleBar, change, this.page.width), change.length !== undefined || change.scale !== undefined ? 'left' : 'center')
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  detachScaleBar(): boolean {
    const bar = this.onlyScaleBar()
    if (!bar) return false
    const parts = detachedScaleBarParts(bar)
    const index = this.canvas.getObjects().indexOf(bar)
    const outer = panelIdOf(bar)
    this.canvas.discardActiveObject()
    this.canvas.remove(bar)
    for (const part of parts) {
      ;(part as Own).figureId = newId()
      setPanelId(part, outer)
    }
    this.canvas.insertAt(Math.max(0, index), ...parts)
    this.select(parts)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  async detachLegend(): Promise<boolean> {
    const legend = this.onlyLegend()
    if (!legend) return false
    const parts: FabricObject[] = []
    for (const piece of detachedLegendParts(legend)) {
      if ('object' in piece) {
        parts.push(piece.object)
        continue
      }
      const { row, left, top, size } = piece.icon
      if (!row.svg) continue
      const { objects, options } = await loadSVGFromString(row.svg)
      const icon = util.groupSVGElements(
        objects.filter((object): object is FabricObject => object !== null),
        options,
      ) as Group
      noteIconOrigin(icon, row.iconId)
      Object.assign(icon, { name: row.label, ...(row.iconId && { iconId: row.iconId }) })
      const scale = size / Math.max(icon.width, icon.height, 1)
      icon.set({ scaleX: scale, scaleY: scale })
      icon.setPositionByOrigin(new Point(left + size / 2, top + size / 2), 'center', 'center')
      icon.setCoords()
      parts.push(icon)
    }
    if (this.onlySelected() !== legend) return false
    const index = this.canvas.getObjects().indexOf(legend)
    const outer = panelIdOf(legend)
    this.canvas.discardActiveObject()
    this.canvas.remove(legend)
    for (const part of parts) {
      ;(part as Own).figureId = newId()
      setPanelId(part, outer)
    }
    this.canvas.insertAt(Math.max(0, index), ...parts)
    this.select(parts)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  detachSequence(): boolean {
    const picked = this.onlySelected()
    const only = (picked && this.comparisonOf(picked)) ?? picked
    if (!(only instanceof SequenceBlock) || isLocked(only) || this.isTyping()) return false
    const objects = this.canvas.getObjects()
    const index = objects.indexOf(only)
    const steps = this.stepsOf(only)
    const outer = panelIdOf(only)
    this.canvas.discardActiveObject()
    if (only instanceof ComparisonBlock) for (const side of steps) if (side instanceof ComparisonSide && side.bare) {
      side.bare = false
      updatePanel(side, {})
    }
    const parts = detachedSequenceParts(only)
    this.canvas.remove(only)
    for (const part of parts) {
      ;(part as Own).figureId = newId()
      setPanelId(part, outer)
    }
    this.canvas.insertAt(Math.max(0, index), ...parts)
    for (const step of steps) setPanelId(step, outer)
    this.select([...parts, ...steps])
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  setPanel(change: Partial<PanelSettings>, mergeKey?: string): void {
    const panel = this.onlySelected()
    if (!(panel instanceof PanelBlock) || isLocked(panel)) return
    const before = titleExtra(panel)
    updatePanel(panel, change)
    if (change.title !== undefined) this.growForTitle(panel, titleExtra(panel) - before)
    if (change.color !== undefined) for (const arrow of contentsOf(panel, this.canvas.getObjects())) tintArrow(arrow, change.color)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  detachPanel(): boolean {
    const panel = this.onlySelected()
    if (!(panel instanceof PanelBlock) || isLocked(panel) || this.isTyping()) return false
    const objects = this.canvas.getObjects()
    const index = objects.indexOf(panel)
    const contents = contentsOf(panel, objects)
    const shapes = panel instanceof GridBlock ? detachedGridShapes(panel) : detachedShapes(panel)
    const outer = panelIdOf(panel)
    this.canvas.discardActiveObject()
    this.canvas.remove(panel)
    for (const shape of shapes) {
      ;(shape as Own).figureId = newId()
      setPanelId(shape, outer)
    }
    this.canvas.insertAt(Math.max(0, index), ...shapes)
    for (const object of contents) setPanelId(object, outer)
    this.select([...shapes, ...contents])
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  setFigureGrid(change: Partial<GridSettings>, mergeKey?: string): void {
    const grid = this.onlySelected()
    if (!(grid instanceof GridBlock) || isLocked(grid)) return
    updateGrid(grid, change, this.canvas.getObjects())
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  setGridLayout(layout: GridLayoutId): void {
    const grid = this.onlySelected()
    if (!(grid instanceof GridBlock) || isLocked(grid)) return
    const change = changeLayout(grid, layout, this.canvas.getObjects())
    if (!change) return
    for (const object of change.remove) this.canvas.remove(object)
    for (const space of change.add) {
      setPanelId(space, idOf(grid))
      this.add(space, false)
      this.canvas.moveObjectTo(space, this.canvas.getObjects().indexOf(grid) + 1)
    }
    this.canvas.setActiveObject(grid)
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit()
  }

  waitingChartSpace(): ContentSpace | undefined {
    const only = this.onlySelected()
    return only instanceof ContentSpace && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  fillChartSpace(kind: ChartKind, data?: (start: ChartData) => ChartData): ChartObject | undefined {
    const space = this.waitingChartSpace()
    if (!space) return undefined
    this.chartChoice = { ...this.chartChoice, kind }
    const box = contentBox(space)
    const number = this.canvas.getObjects().filter((object) => object instanceof ChartObject).length + 1
    const start = createChart(kind, this.chartChoice.errorBars, { width: box.width, height: box.height }, `Chart ${number}`)
    const chart = new ChartObject({ chart: data ? data(start) : start, left: box.x, top: box.y })
    setPanelId(chart, panelIdOf(space))
    const index = this.canvas.getObjects().indexOf(space)
    this.canvas.discardActiveObject()
    this.canvas.remove(space)
    this.add(chart, false)
    chart.setPositionByOrigin(new Point(box.x, box.y), 'left', 'top')
    chart.setCoords()
    this.canvas.moveObjectTo(chart, index)
    this.setTool('select')
    this.canvas.setActiveObject(chart)
    this.canvas.requestRenderAll()
    this.commit()
    return chart
  }

  private insetOf(object: FabricObject | undefined): CalloutInset | undefined {
    if (!object) return undefined
    if (object instanceof CalloutInset) return object
    if (object instanceof CalloutMarker) return insetOfMarker(object, this.canvas.getObjects())
    const holder = this.holdersById().get(panelIdOf(object) ?? '')
    return holder instanceof CalloutInset ? holder : undefined
  }

  private labelBlockOf(object: FabricObject | undefined): CalloutLabels | undefined {
    if (!object) return undefined
    if (object instanceof CalloutLabels) return object
    const holder = this.holdersById().get(panelIdOf(object) ?? '')
    return holder instanceof CalloutLabels ? holder : undefined
  }

  private calloutInfo(object: FabricObject): CalloutInfo | undefined {
    const objects = this.canvas.getObjects()
    const inset = this.insetOf(object)
    if (inset) {
      const marker = markerOf(inset, objects)
      return { kind: 'inset', settings: insetSettingsOf(inset), insetSize: insetSizeOf(inset), markerSize: marker ? markerSizeOf(marker) : NEW_MARKER_SIZE }
    }
    const block = this.labelBlockOf(object)
    return block && { kind: 'labels', settings: labelSettingsOf(block), labels: labelParts(block, objects).labels.map((label) => ({ text: label.text, runs: runsOfBox(label) })) }
  }

  private layOutLabelBlock(block: CalloutLabels, dragged?: FabricObject): void {
    const { subject, labels } = labelParts(block, this.canvas.getObjects())
    layOutLabels(block, subject, labels, plainBox, dragged)
    const objects = this.canvas.getObjects()
    if (subject && !block.group && !subject.group && objects.indexOf(block) < objects.indexOf(subject)) this.canvas.moveObjectTo(block, objects.indexOf(subject))
    this.labelRules(block)
  }

  private calloutsFollow(target: FabricObject | undefined): void {
    if (!target || target instanceof ActiveSelection || target instanceof CalloutLabels || target instanceof CalloutInset || target instanceof CalloutMarker) return
    const inset = this.insetOf(target)
    if (inset) {
      const room = insetRoom(inset)
      const center = target.getCenterPoint()
      inset.set({ left: inset.left + center.x - (room.x + room.width / 2), top: inset.top + center.y - (room.y + room.height / 2) })
      inset.setCoords()
      return
    }
    const block = this.labelBlockOf(target)
    if (block && !block.group) this.layOutLabelBlock(block, target)
  }

  private movesFreely(target: FabricObject): boolean {
    return target instanceof CalloutInset || target instanceof CalloutMarker || this.insetOf(target) !== undefined
  }

  private zoomFor(inset: CalloutInset, size = insetSizeOf(inset)): number {
    const marker = markerOf(inset, this.canvas.getObjects())
    return marker ? size / markerSizeOf(marker) : 1
  }

  private fitInset(inset: CalloutInset): void {
    for (const object of contentsOf(inset, this.canvas.getObjects())) if (!(object instanceof CalloutMarker) && !object.group) fitInsetContent(inset, object)
  }

  private calloutScaling(target: FabricObject, originX: 'left' | 'center' | 'right', originY: 'top' | 'center' | 'bottom'): void {
    if (target instanceof CalloutInset) {
      bakeInsetScale(target, (size) => this.zoomFor(target, size), originX, originY)
      this.fitInset(target)
    } else if (target instanceof CalloutMarker) {
      bakeMarkerScale(target, originX, originY)
      const inset = this.insetOf(target)
      if (inset && insetSettingsOf(inset).look === 'frame') redrawInset(inset, this.zoomFor(inset))
    } else this.calloutsFollow(target)
  }

  private calloutRules(object: FabricObject): void {
    if (object instanceof CalloutInset || object instanceof CalloutMarker) {
      object.set({ lockRotation: true, lockSkewingX: true, lockSkewingY: true })
      object.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false, mtr: false })
      if (object instanceof CalloutMarker) object.hasControls = object.markerLook !== 'pin'
      return
    }
    if (object instanceof CalloutLabels) return this.labelRules(object)
    const id = panelIdOf(object)
    const holder = id && this.canvas.getObjects().find((other) => other instanceof CalloutInset && idOf(other) === id)
    if (holder) object.set({ hasControls: false })
  }

  private labelRules(block: CalloutLabels): void {
    block.set({ lockRotation: true, lockScalingX: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
    const { labels } = labelParts(block, this.canvas.getObjects())
    const subjectBox = () => {
      const subject = labelParts(block, this.canvas.getObjects()).subject
      return subject && plainBox(subject)
    }
    const controls: Record<string, FabricControl> = {}
    labels.forEach((label, i) => {
      controls[`spot${i}`] = new FabricControl({
        sizeX: 14,
        sizeY: 14,
        cursorStyle: 'move',
        actionName: 'moveLabelSpot',
        positionHandler: () => {
          const box = subjectBox()
          const point = box ? partPoint(label, box) : label.getCenterPoint()
          return util.transformPoint(new Point(point.x, point.y), this.canvas.viewportTransform)
        },
        actionHandler: (eventData) => {
          const box = subjectBox()
          if (!box) return false
          const point = this.canvas.getScenePoint(eventData)
          const share = (value: number) => Math.min(1, Math.max(0, value))
          label.calloutPart = { x: share((point.x - box.x) / Math.max(1, box.width)), y: share((point.y - box.y) / Math.max(1, box.height)) }
          const { subject } = labelParts(block, this.canvas.getObjects())
          layOutLabels(block, subject, labels, plainBox)
          return true
        },
        render: (ctx, left, top) => {
          ctx.save()
          ctx.fillStyle = '#ffffff'
          ctx.strokeStyle = DROP_RING.color
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(left, top, 4.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        },
      })
    })
    controls.addLabel = new FabricControl({
      x: 0,
      y: 0.5,
      offsetY: 22,
      sizeX: 24,
      sizeY: 24,
      cursorStyle: 'pointer',
      actionName: 'addLabel',
      mouseUpHandler: (_event, transform) => {
        if (transform.target === block) this.addCalloutLabel()
        return true
      },
      render: (ctx, left, top) => {
        ctx.save()
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = DROP_RING.color
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(left, top, 11, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.lineWidth = 1.75
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(left - 5, top)
        ctx.lineTo(left + 5, top)
        ctx.moveTo(left, top - 5)
        ctx.lineTo(left, top + 5)
        ctx.stroke()
        ctx.restore()
      },
    })
    block.controls = controls
    block.setCoords()
  }

  private syncCallouts(): boolean {
    const objects = this.canvas.getObjects()
    let changed = false
    for (const inset of objects.filter((object): object is CalloutInset => object instanceof CalloutInset)) {
      const markers = allObjects(objects).filter((object): object is CalloutMarker => object instanceof CalloutMarker && panelIdOf(object) === idOf(inset))
      const [marker, ...extra] = markers
      if (!marker) {
        this.canvas.remove(...withDescendants([inset], objects))
        changed = true
        continue
      }
      const loose = extra.filter((object) => !object.group)
      if (loose.length > 0) {
        this.canvas.remove(...loose)
        changed = true
      }
      if (inset.group) continue
      if (!marker.group && (marker.scaleX !== 1 || marker.scaleY !== 1)) {
        bakeMarkerScale(marker)
        changed = true
      }
      const settings = insetSettingsOf(inset)
      if (inset.scaleX !== 1 || inset.scaleY !== 1) {
        bakeInsetScale(inset, (size) => this.zoomFor(inset, size))
        changed = true
      } else if (settings.look === 'frame' && settings.tag) {
        redrawInset(inset, this.zoomFor(inset))
        changed = true
      }
      this.fitInset(inset)
    }
    for (const block of objects.filter((object): object is CalloutLabels => object instanceof CalloutLabels)) {
      if (contentsOf(block, objects).length === 0) {
        this.canvas.remove(block)
        changed = true
        continue
      }
      if (block.group) continue
      this.layOutLabelBlock(block)
      changed = true
    }
    return changed
  }

  setInset(change: Partial<InsetSettings>, mergeKey?: string): void {
    const inset = this.insetOf(this.onlySelected())
    if (!inset || isLocked(inset) || this.isTyping()) return
    const objects = this.canvas.getObjects()
    const settings = { ...insetSettingsOf(inset), ...change }
    inset.inset = settings
    const marker = markerOf(inset, objects)
    if (marker && (change.look !== undefined || change.color !== undefined)) {
      redrawMarker(marker, { look: settings.look, color: settings.color })
      this.calloutRules(marker)
    }
    redrawInset(inset, this.zoomFor(inset))
    const held = contentsOf(inset, objects).filter((object) => !(object instanceof CalloutMarker))
    if (settings.shows === 'copy' && held.length > 0) {
      if (held.some((object) => this.canvas.getActiveObjects().includes(object))) this.canvas.setActiveObject(inset)
      this.canvas.remove(...withDescendants(held, objects))
    }
    if (settings.shows === 'icon' && held.length === 0) {
      const space = insetSpace(inset)
      setPanelId(space, idOf(inset))
      this.add(space, false)
      this.canvas.moveObjectTo(space, this.canvas.getObjects().indexOf(inset) + 1)
      this.calloutRules(space)
    }
    if (change.color !== undefined) for (const object of held) if (object instanceof IconSpace) tintIconSpace(object, settings.color)
    this.fitInset(inset)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  setInsetSizes(size: { inset?: number; marker?: number }, mergeKey?: string): void {
    const inset = this.insetOf(this.onlySelected())
    if (!inset || isLocked(inset)) return
    const marker = markerOf(inset, this.canvas.getObjects())
    if (size.inset !== undefined) inset.insetSize = Math.min(INSET_SIZE_RANGE.max, Math.max(INSET_SIZE_RANGE.min, size.inset))
    if (size.marker !== undefined && marker) redrawMarker(marker, { size: size.marker })
    redrawInset(inset, this.zoomFor(inset))
    this.fitInset(inset)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  setLabels(change: Partial<LabelSettings>, mergeKey?: string): void {
    const block = this.labelBlockOf(this.onlySelected())
    if (!block || isLocked(block) || this.isTyping()) return
    const settings = { ...labelSettingsOf(block), ...change }
    block.labelBlock = settings
    if (change.look !== undefined || change.color !== undefined) for (const label of labelParts(block, this.canvas.getObjects()).labels) label.set(labelTextLook(settings.look, settings.color))
    this.layOutLabelBlock(block)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
  }

  addCalloutLabel(): void {
    const block = this.labelBlockOf(this.onlySelected())
    if (!block || isLocked(block) || this.isTyping()) return
    const objects = this.canvas.getObjects()
    const { subject, labels } = labelParts(block, objects)
    if (!subject) return
    const place = nextLabelPlace(plainBox(subject), labels)
    const label = makeLabel(`Label ${labels.length + 1}`, place.part, place.at, labelSettingsOf(block))
    if (!place.right) label.set({ left: place.at.x - label.width })
    label.setCoords()
    setPanelId(label, idOf(block))
    const index = Math.max(...[block, subject, ...labels].map((object) => objects.indexOf(object))) + 1
    this.add(label, false)
    this.canvas.moveObjectTo(label, index)
    this.layOutLabelBlock(block)
    this.canvas.discardActiveObject()
    this.canvas.setActiveObject(block)
    this.canvas.requestRenderAll()
    this.commit()
  }

  removeCalloutLabel(index: number): boolean {
    const block = this.labelBlockOf(this.onlySelected())
    if (!block || isLocked(block) || this.isTyping()) return false
    const { labels } = labelParts(block, this.canvas.getObjects())
    const label = labels.at(index)
    if (!label || labels.length < 2) return false
    this.canvas.discardActiveObject()
    this.canvas.remove(label)
    this.layOutLabelBlock(block)
    this.canvas.setActiveObject(block)
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  setCalloutLabel(index: number, text: string, runs?: ScriptRun[]): void {
    const block = this.labelBlockOf(this.onlySelected())
    if (!block || isLocked(block)) return
    const label = labelParts(block, this.canvas.getObjects()).labels.at(index)
    if (!label) return
    label.set({ text, name: text })
    applyRuns(label, runs)
    label.setCoords()
    this.layOutLabelBlock(block)
    this.canvas.requestRenderAll()
    this.commit(`callout-label-${index}`)
  }

  async detachCallout(): Promise<boolean> {
    const only = this.onlySelected()
    if (!only || isLocked(only) || this.isTyping()) return false
    const inset = this.insetOf(only)
    const block = inset ? undefined : this.labelBlockOf(only)
    const holder = inset ?? block
    if (!holder) return false
    const objects = this.canvas.getObjects()
    const outer = panelIdOf(holder)
    let made: FabricObject[] = []
    let loose: FabricObject[] = []
    if (inset) {
      const marker = markerOf(inset, objects)
      loose = contentsOf(inset, objects).filter((object) => !(object instanceof CalloutMarker))
      const copy = insetSettingsOf(inset).shows === 'copy' && marker ? await frozenCopy(inset, marker, (parts) => new FigureGroup(parts), OWN_PROPERTIES) : undefined
      this.canvas.discardActiveObject()
      made = detachedInsetParts(inset, marker)
      const frame = made.find((part) => (part as Own & { name?: string }).name === 'Inset circle' || (part as Own & { name?: string }).name === 'Inset frame')
      if (copy && frame) {
        frame.set({ fill: '#ffffff' })
        made.splice(made.indexOf(frame) + 1, 0, copy)
      }
      const index = this.canvas.getObjects().indexOf(inset)
      this.canvas.remove(inset, ...(marker ? [marker] : []))
      this.canvas.insertAt(Math.max(0, index), ...made)
    } else if (block) {
      loose = contentsOf(block, objects)
      this.canvas.discardActiveObject()
      const index = objects.indexOf(block)
      made = detachedLabelParts(block)
      this.canvas.remove(block)
      this.canvas.insertAt(Math.max(0, index), ...made)
      for (const label of loose) if (isCalloutLabel(label)) delete (label as FabricObject & { calloutPart?: unknown }).calloutPart
    }
    for (const part of made) {
      ;(part as Own).figureId = newId()
      setPanelId(part, outer)
    }
    for (const object of loose) {
      setPanelId(object, outer)
      object.set({ hasControls: true })
    }
    this.select([...made, ...loose])
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  private startCarry(moved: readonly FabricObject[], target?: FabricObject): Carry | undefined {
    const objects = this.canvas.getObjects()
    const all = withDescendants(moved, objects)
    const movedSet = new Set(moved)
    const skipped = new Set(all)
    const panels = new Map<Holder, XY>()
    for (const object of moved) {
      if (!isHolder(object)) continue
      const body = holderBox(object)
      panels.set(object, { x: body.x, y: body.y })
    }
    const press = this.pressPoint
    const onInset = (inset: CalloutInset) => {
      if (target !== inset || !press) return true
      const box = inset.getBoundingRect()
      return press.x >= box.left && press.x <= box.left + box.width && press.y >= box.top && press.y <= box.top + box.height
    }
    const stays = (object: FabricObject) => object instanceof CalloutMarker && [...movedSet].some((moved) => moved instanceof CalloutInset && idOf(moved) === panelIdOf(object) && onInset(moved))
    const followers = new Map(all.filter((object) => !movedSet.has(object) && !stays(object)).map((object) => [object, { x: object.left, y: object.top }] as const))
    const holders = this.holdersById()
    const locked = new Map(
      moved.flatMap((object) => {
        const id = panelIdOf(object)
        const holder = id === undefined ? undefined : holders.get(id)
        return id !== undefined && holder && !skipped.has(holder) && !freeInBlock(object, holder) && isSlot(object, holder) ? [[object, id] as const] : []
      }),
    )
    const arrows = new Map(
      allObjects(all)
        .filter((object) => object instanceof Connector)
        .map((arrow) => [arrow, { attachStart: arrow.attachStart, attachStartSide: arrow.attachStartSide, attachEnd: arrow.attachEnd, attachEndSide: arrow.attachEndSide }] as const),
    )
    const start = target && { target, left: target.left, top: target.top, arrows }
    return { moved: movedSet, panels, followers, skipped, locked, start }
  }

  private slotsOf(holder: Holder): FabricObject[] {
    if (holder instanceof SequenceBlock) return this.stepsOf(holder)
    const objects = this.canvas.getObjects()
    if (holder instanceof GridBlock) return cellsOf(holder, objects)
    return contentsOf(holder, objects).filter((object) => object.visible && isSlot(object, holder))
  }

  private swapTargetAt(carry: Carry, point: XY): FabricObject | undefined {
    const only = carry.start?.target
    const id = only && carry.moved.size === 1 ? carry.locked.get(only) : undefined
    const holder = id === undefined ? undefined : this.holdersById().get(id)
    if (!only || !holder) return undefined
    const slots = this.slotsOf(holder)
    if (!slots.includes(only)) return undefined
    return slots.toReversed().find((slot) => {
      if (slot === only) return false
      const box = cellBox(slot)
      return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height
    })
  }

  private tradePlaces(carry: Carry, other: FabricObject | undefined): void {
    this.putBack(carry)
    const only = carry.start?.target
    const holder = only && this.holdersById().get(carry.locked.get(only) ?? '')
    if (!only || !other || !holder) return
    if (holder instanceof GridBlock) {
      const [a, b] = [cellBox(only), cellBox(other)]
      setCellBox(only, b)
      setCellBox(other, a)
    } else {
      if (holder instanceof PathwayBlock) {
        const [sizeA, sizeB] = [stepSize(only), stepSize(other)]
        this.sizeStepTo(only, sizeB)
        this.sizeStepTo(other, sizeA)
      }
      const [a, b] = [only.getCenterPoint(), other.getCenterPoint()]
      this.shiftWithContents(only, b.x - a.x, b.y - a.y)
      this.shiftWithContents(other, a.x - b.x, a.y - b.y)
      if (holder instanceof SequenceBlock) this.relayOut([idOf(holder)])
    }
    this.followConnectors()
    this.canvas.requestRenderAll()
  }

  private shiftWithContents(object: FabricObject, dx: number, dy: number): void {
    for (const each of withDescendants([object], this.canvas.getObjects())) {
      each.set({ left: each.left + dx, top: each.top + dy })
      each.setCoords()
    }
  }

  private putBack(carry: Carry): void {
    const start = carry.start
    if (!start) return
    start.target.set({ left: start.left, top: start.top })
    start.target.setCoords()
    if (start.target instanceof ActiveSelection) for (const object of start.target.getObjects()) object.setCoords()
    this.applyCarry(carry)
    for (const [arrow, ends] of start.arrows) arrow.set(ends)
    this.followConnectors()
    this.canvas.requestRenderAll()
  }

  private holdersById(): Map<string, Holder> {
    return new Map(this.canvas.getObjects().flatMap((object) => (isHolder(object) && idOf(object) ? [[idOf(object)!, object] as const] : [])))
  }

  private applyCarry(carry: Carry): void {
    if (carry.followers.size === 0) return
    const byId = this.holdersById()
    for (const [object, start] of carry.followers) {
      let holder = byId.get(panelIdOf(object) ?? '')
      while (holder && !carry.panels.has(holder)) holder = byId.get(panelIdOf(holder) ?? '')
      const from = holder && carry.panels.get(holder)
      if (!holder || !from) continue
      const body = holderBox(holder)
      object.set({ left: start.x + body.x - from.x, top: start.y + body.y - from.y })
      object.setCoords()
    }
  }

  private movingContents(move: () => void): void {
    const carry = this.startCarry(this.canvas.getActiveObjects())
    move()
    if (carry) this.applyCarry(carry)
  }

  private findDropPanel(e: TPointerEvent): void {
    const carry = this.carry
    const point = carry && this.canvas.getScenePoint(e)
    const locked = carry !== undefined && carry.locked.size > 0
    const holders = carry && this.holdersById()
    const free = carry !== undefined && holders !== undefined && [...carry.moved].every((object) => freeInBlock(object, holders.get(panelIdOf(object) ?? '')))
    const next = carry && point && !locked && !free ? (this.sequenceAt(point, carry) ?? panelAt(point, this.canvas.getObjects(), carry.skipped)) : undefined
    const swap = carry && point && locked ? this.swapTargetAt(carry, point) : undefined
    if (next === this.dropPanel && swap === this.swapTarget) return
    this.dropPanel = next
    this.swapTarget = swap
    this.canvas.requestRenderAll()
  }

  private sequenceAt(point: XY, carry: Carry): SequenceBlock | undefined {
    if ([...carry.moved].some((object) => object instanceof SequenceBlock || object instanceof Connector || object instanceof Arrow || object instanceof Line)) return undefined
    const slack = 6
    return this.canvas
      .getObjects()
      .toReversed()
      .find((object): object is SequenceBlock => {
        if (!(object instanceof SequenceBlock) || object instanceof ComparisonBlock || object instanceof AbstractBlock || carry.skipped.has(object) || !object.visible) return false
        const box = sequenceBox(object)
        return point.x >= box.x - slack && point.x <= box.x + box.width + slack && point.y >= box.y - slack && point.y <= box.y + box.height + slack
      })
  }

  private dropInto(carry: Carry, panel: Holder | undefined): void {
    const objects = this.canvas.getObjects()
    const id = panel && idOf(panel)
    const holders = this.holdersById()
    const landed = [...carry.moved].filter((object) => {
      const holder = holders.get(panelIdOf(object) ?? '')
      return !(holder && carry.moved.has(holder)) && panelIdOf(object) !== id && !freeInBlock(object, holder)
    })
    const touched = new Set([...carry.moved].map(panelIdOf))
    for (const object of landed) {
      setPanelId(object, id)
      if (panel instanceof PanelBlock && !(panel instanceof GridBlock)) tintArrow(object, settingsOf(panel).color)
      else if (object instanceof IconSpace && !panel) tintIconSpace(object, undefined)
    }
    if (panel && landed.length > 0) {
      const lifted = withDescendants(landed, objects).filter((object) => objects.indexOf(object) < objects.indexOf(panel))
      for (const object of lifted) this.canvas.moveObjectTo(object, this.canvas.getObjects().indexOf(panel))
    }
    touched.add(id)
    this.relayOut(touched, (step) => !carry.moved.has(step))
  }

  private startSpacesInSelection(selection: ActiveSelection): SpacesInSelection | undefined {
    const sizes = new Map<FabricObject, { width: number; height: number }>()
    for (const object of selection.getObjects()) {
      const size = object instanceof IconSpace ? spaceSize(object) : isHeldIcon(object) ? cardFrameOf(object).holder : undefined
      if (size) sizes.set(object, { width: size.width * Math.abs(object.scaleX), height: size.height * Math.abs(object.scaleY) })
    }
    if (sizes.size === 0) return undefined
    const stretch = { x: Math.abs(selection.scaleX) || 1, y: Math.abs(selection.scaleY) || 1 }
    const boxes = new Map([...sizes.keys()].map((object) => [object, drawnBox(object)] as const))
    const onlySpaces = sizes.size === selection.getObjects().length
    const objects = this.canvas.getObjects()
    const picked = new Set(selection.getObjects())
    const ids = new Set([...sizes.keys()].map(panelIdOf).filter((id): id is string => id !== undefined))
    const panels = objects
      .filter((object): object is PanelBlock => object instanceof PanelBlock && ids.has(idOf(object) ?? '') && !picked.has(object))
      .map((panel) => {
        const contents = contentsOf(panel, objects).filter((object) => object.visible)
        const others = new Map(
          (onlySpaces ? contents.filter((object) => !picked.has(object)) : []).map((object) => {
            const moved = object instanceof PanelBlock ? [object, ...descendantsOf(object, objects)] : [object]
            return [object, { box: drawnBox(object), moves: new Map(moved.map((each) => [each, { x: each.left, y: each.top }] as const)) }] as const
          }),
        )
        return { panel, body: bodyOf(panel), around: unionOf(contents.map(drawnBox)), contents, others }
      })
    return { selection, sizes, stretch, boxes, onlySpaces, panels }
  }

  private sizeSpacesInSelection(resize: SpacesInSelection, originX: string, originY: string): void {
    const { selection, sizes, boxes, panels } = resize
    const stretch = { x: Math.abs(selection.scaleX) || 1, y: Math.abs(selection.scaleY) || 1 }
    const grew = new Map<FabricObject, { x: number; y: number }>()
    for (const [object, size] of sizes) {
      const next = { width: size.width * stretch.x, height: size.height * stretch.y }
      if (object instanceof IconSpace) sizeSpaceInSelection(object, next, stretch)
      else if (object instanceof IconCard) sizeHolderInSelection(object, next, stretch)
      grew.set(object, { x: size.width * (stretch.x - resize.stretch.x), y: size.height * (stretch.y - resize.stretch.y) })
    }
    if (resize.onlySpaces) {
      const start = [...boxes.values()]
      const was = unionOf(start)
      const placed = new Map<FabricObject, PlainBox>()
      for (const [object, box] of boxes) {
        let dx = 0
        let dy = 0
        for (const [other, from] of boxes) {
          if (other === object) continue
          if (from.x + from.width <= box.x + 0.5) dx += grew.get(other)?.x ?? 0
          if (from.y + from.height <= box.y + 0.5) dy += grew.get(other)?.y ?? 0
        }
        const now = drawnBox(object)
        placed.set(object, { x: box.x + dx, y: box.y + dy, width: now.width, height: now.height })
      }
      const laid = unionOf([...placed.values()])
      const align = (from: number, size: number, to: number, toSize: number, origin: string) => (origin === 'left' || origin === 'top' ? from - to : origin === 'right' || origin === 'bottom' ? from + size - (to + toSize) : from + size / 2 - (to + toSize / 2))
      const shift = { x: align(was.x, was.width, laid.x, laid.width, originX), y: align(was.y, was.height, laid.y, laid.height, originY) }
      for (const [object, box] of placed) {
        object.setXY(new Point(box.x + shift.x + box.width / 2, box.y + shift.y + box.height / 2), 'center', 'center')
        object.setCoords()
      }
      const now = { x: laid.x + shift.x, width: laid.width }
      for (const { others } of panels) {
        for (const { box, moves } of others.values()) {
          const dx = box.x >= was.x + was.width - 0.5 ? now.x + now.width - (was.x + was.width) : box.x + box.width <= was.x + 0.5 ? now.x - was.x : 0
          for (const [object, from] of moves) {
            object.set({ left: from.x + dx, top: from.y })
            object.setCoords()
          }
        }
      }
    }
    for (const { panel, body, around: was, contents } of panels) {
      const around = unionOf(contents.map(drawnBox))
      setPanelBox(panel, { x: body.x + around.x - was.x, y: body.y + around.y - was.y, width: body.width + around.width - was.width, height: body.height + around.height - was.height })
    }
    this.followConnectors()
    this.canvas.requestRenderAll()
  }

  private reselectSpaces(selection: ActiveSelection): void {
    const objects = selection.getObjects()
    this.canvas.discardActiveObject()
    this.canvas.setActiveObject(new ActiveSelection(objects, { canvas: this.canvas }))
  }

  private startRow(target: FabricObject): RowResize | undefined {
    if (!(target instanceof IconSpace || isHeldIcon(target))) return undefined
    const id = panelIdOf(target)
    const objects = this.canvas.getObjects()
    const panel = objects.find((object): object is PanelBlock => object instanceof PanelBlock && idOf(object) === id)
    if (!id || !panel) return undefined
    const contents = contentsOf(panel, objects).filter((object) => object !== target && object.visible)
    const others = new Map(
      contents.map((object) => {
        const moved = object instanceof PanelBlock ? [object, ...descendantsOf(object, objects)] : [object]
        return [object, { box: plainBox(object), moves: new Map(moved.map((each) => [each, { x: each.left, y: each.top }] as const)) }] as const
      }),
    )
    const start = plainBox(target)
    return { target, panel, start, body: bodyOf(panel), around: unionOf([start, ...[...others.values()].map((other) => other.box)]), others }
  }

  private applyRow(row: RowResize): void {
    const now = plainBox(row.target)
    const { start } = row
    const shiftRight = now.x + now.width - (start.x + start.width)
    const shiftLeft = now.x - start.x
    const boxes = [now]
    for (const { box, moves } of row.others.values()) {
      const dx = box.x >= start.x + start.width - 0.5 ? shiftRight : box.x + box.width <= start.x + 0.5 ? shiftLeft : 0
      for (const [object, from] of moves) {
        object.set({ left: from.x + dx, top: from.y })
        object.setCoords()
      }
      boxes.push({ ...box, x: box.x + dx })
    }
    const around = unionOf(boxes)
    const was = row.around
    setPanelBox(row.panel, {
      x: row.body.x + around.x - was.x,
      y: row.body.y + around.y - was.y,
      width: row.body.width + around.width - was.width,
      height: row.body.height + around.height - was.height,
    })
    this.followConnectors()
  }

  waitingSpace(): IconSpace | undefined {
    const only = this.onlySelected()
    return only instanceof IconSpace && !isLocked(only) && !this.isTyping() ? only : undefined
  }

  showIconDropAt(point: { x: number; y: number } | undefined): void {
    const next = point ? iconSpaceAt(point, this.canvas.getObjects()) : undefined
    if (next === this.hoverSpace) return
    this.hoverSpace = next
    this.canvas.requestRenderAll()
  }

  private fillSpace(space: IconSpace, group: FabricObject, name: string, iconId: string | undefined): FabricObject {
    const box = spaceBox(space)
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    Object.assign(group, { name, iconId })
    startSlotText(group, iconId)
    const card = holdIcon(group as Group, { width: box.width, height: box.height }, middle)
    setPanelId(card, panelIdOf(space))
    const index = this.canvas.getObjects().indexOf(space)
    this.canvas.discardActiveObject()
    this.canvas.remove(space)
    this.add(card, false)
    card.setPositionByOrigin(new Point(middle.x, middle.y), 'center', 'center')
    card.setCoords()
    this.canvas.moveObjectTo(card, index)
    this.canvas.setActiveObject(card)
    this.canvas.requestRenderAll()
    this.commit()
    return card
  }

  async replaceHeldIcon(svg: string, name: string, iconId?: string, library: IconLookup = libraryEntry): Promise<boolean> {
    const card = this.onlySelected()
    const picked = this.pickedIn(card)
    if (!(card instanceof IconCard) || !(isHeldIcon(card) || picked) || isLocked(card) || this.isTyping()) return false
    const old = picked ?? cardIcon(card)
    const oldId = old && iconIdOf(old)
    const style = oldId ? styleOf(oldId) : 'clean'
    const styledId = iconId && style !== 'clean' && styleOf(iconId) === 'clean' ? styleVersion(iconId, style) : undefined
    const styled = styledId ? await library(styledId) : undefined
    if (styled) {
      svg = styled.svg
      name = styled.name
      iconId = styledId
    }
    const { objects, options } = await loadSVGFromString(svg)
    const group = util.groupSVGElements(
      objects.filter((object): object is FabricObject => object !== null),
      options,
    ) as Group
    noteIconOrigin(group, iconId)
    Object.assign(group, { name, iconId })
    startSlotText(group, iconId)
    if (old && oldId) await carryColors(old, oldId, (await library(oldId))?.svg, group)
    if (old) group.set({ opacity: old.opacity })
    if (picked) {
      group.set({ scaleX: picked.scaleX, scaleY: picked.scaleY, angle: picked.angle, flipX: picked.flipX, flipY: picked.flipY })
      const swapped = replaceCardIcon(card, group, picked)
      this.replaceObject(card, swapped)
      this.picked = { card: swapped, icon: group }
      this.commit()
      return true
    }
    const holder = panelIdOf(card)
    const next = swapHeldIcon(card, group)
    Object.assign(next, { name })
    setPanelId(next, holder)
    this.replaceObject(card, next)
    this.commit()
    return true
  }

  private drawWaitingSpace(ctx: CanvasRenderingContext2D): void {
    if (ctx !== this.canvas.getContext()) return
    const spaces = new Set([this.waitingSpace(), this.hoverSpace].filter((space): space is IconSpace => space !== undefined && this.canvas.getObjects().includes(space)))
    if (spaces.size === 0) return
    const zoom = this.zoom
    ctx.save()
    for (const space of spaces) {
      const box = spaceBox(space)
      ctx.fillStyle = 'rgba(37, 99, 235, 0.08)'
      ctx.strokeStyle = DROP_RING.color
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(box.x * zoom, box.y * zoom, box.width * zoom, box.height * zoom, 8 * zoom)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  private lightGrid(grid: GridBlock | undefined): void {
    if (grid === this.hoverGrid) return
    this.hoverGrid = grid
    this.canvas.requestRenderAll()
  }

  private drawDropRing(ctx: CanvasRenderingContext2D): void {
    const panel = this.dropPanel
    const body = panel ? holderBox(panel) : this.swapTarget && cellBox(this.swapTarget)
    if (!body || ctx !== this.canvas.getContext()) return
    const zoom = this.zoom
    const gap = DROP_RING.width / 2 + 1
    ctx.save()
    ctx.strokeStyle = DROP_RING.color
    ctx.lineWidth = DROP_RING.width
    ctx.beginPath()
    ctx.roundRect(body.x * zoom - gap, body.y * zoom - gap, body.width * zoom + 2 * gap, body.height * zoom + 2 * gap, 8 * zoom + gap)
    ctx.stroke()
    ctx.restore()
  }

  private drawLifted(ctx: CanvasRenderingContext2D): void {
    const start = this.carry && this.carry.locked.size > 0 ? this.carry.start : undefined
    if (!start || ctx !== this.canvas.getContext()) return
    const { target } = start
    if (Math.abs(target.left - start.left) < 0.5 && Math.abs(target.top - start.top) < 0.5) return
    const box = cellBox(target)
    const { padding, radius } = LIFT_CARD
    const holder = this.holdersById().get(this.carry?.locked.get(target) ?? '')
    const fill = holder instanceof PanelBlock && !(holder instanceof GridBlock) ? panelFill(settingsOf(holder)) : '#ffffff'
    ctx.save()
    ctx.transform(...this.canvas.viewportTransform)
    ctx.save()
    ctx.shadowColor = LIFT_CARD.shadow
    ctx.shadowBlur = LIFT_CARD.blur
    ctx.shadowOffsetY = LIFT_CARD.offsetY
    ctx.fillStyle = fill === 'transparent' ? '#ffffff' : fill
    ctx.beginPath()
    ctx.roundRect(box.x - padding, box.y - padding, box.width + 2 * padding, box.height + 2 * padding, radius)
    ctx.fill()
    ctx.restore()
    target.render(ctx)
    ctx.restore()
  }

  private readonly styleBoxes = new WeakMap<SequenceBlock, { width: number; height: number; sizes: ContentSizes; signature: string }>()

  private onlySelected(): FabricObject | undefined {
    const { targets } = this.selected()
    return targets.length === 1 ? targets[0] : undefined
  }

  private stopCaptionTyping(): void {
    const card = this.captionText.card
    if (!card) return
    this.captionText.finish()
    this.canvas.setActiveObject(card)
  }

  private bakeInSelection(): void {
    const selection = this.canvas.getActiveObject()
    if (!(selection instanceof ActiveSelection)) return
    const objects = selection.getObjects()
    const cards = objects.filter((object): object is IconCard => object instanceof IconCard && cardFrameOf(object).holder === undefined)
    const tables = objects.filter((object) => object instanceof TableObject)
    if (cards.length === 0 && tables.length === 0) return
    this.canvas.discardActiveObject()
    for (const card of cards) bakeCardScale(card, 'center', 'center')
    for (const table of tables) table.bakeScale()
    this.canvas.setActiveObject(new ActiveSelection(objects, { canvas: this.canvas }))
    this.followConnectors()
  }

  private rebuildCard(card: IconCard, change: Parameters<typeof rebuildCard>[1] = {}): IconCard | undefined {
    const next = rebuildCard(card, change)
    if (next) this.replaceObject(card, next)
    return next
  }

  private picked: { card: IconCard; icon: Group } | undefined

  private pickedIn(object: FabricObject | undefined): Group | undefined {
    const picked = this.picked
    return picked && object === picked.card && cardIcons(picked.card).includes(picked.icon) ? picked.icon : undefined
  }

  private iconsIn(object: FabricObject): Group[] {
    const picked = this.pickedIn(object)
    return picked ? [picked] : iconsOf(object)
  }

  private letGoOfPick(): void {
    if (this.picked && this.canvas.getActiveObject() !== this.picked.card) this.picked = undefined
    if (this.chartPart && this.canvas.getActiveObject() !== this.chartPart.chart) this.chartPart = undefined
  }

  private chartPartNow(): TextRole | undefined {
    const pick = this.chartPart
    if (!pick) return undefined
    const live = this.canvas.getActiveObject() === pick.chart && !isLocked(pick.chart) && pick.chart.drawing().texts.some((t) => sameRole(t.role, pick.role))
    if (!live) this.chartPart = undefined
    return live ? pick.role : undefined
  }

  private pickChartPart(role: TextRole | undefined): void {
    const chart = this.activeChart()
    const before = this.chartPartNow()
    if (!chart || (before === undefined ? role === undefined : role !== undefined && sameRole(before, role))) return
    this.chartPart = role && { chart, role }
    this.canvas.requestRenderAll()
    this.emit()
  }

  letGoOfChartPart(): void {
    this.pickChartPart(undefined)
  }

  private drawPickedChartPart(ctx: CanvasRenderingContext2D): void {
    const role = this.chartPartNow()
    const corners = role && this.activeChart()?.partCorners(role)
    if (!corners || ctx !== this.canvas.getContext()) return
    ctx.save()
    ctx.strokeStyle = DROP_RING.color
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    corners.forEach((corner, i) => (i === 0 ? ctx.moveTo(corner.x, corner.y) : ctx.lineTo(corner.x, corner.y)))
    ctx.closePath()
    ctx.stroke()
    ctx.restore()
  }

  private drawPickedIcon(ctx: CanvasRenderingContext2D): void {
    const icon = this.pickedIn(this.canvas.getActiveObject())
    if (!icon || ctx !== this.canvas.getContext()) return
    const matrix = icon.calcTransformMatrix()
    const corners = [new Point(-icon.width / 2, -icon.height / 2), new Point(icon.width / 2, -icon.height / 2), new Point(icon.width / 2, icon.height / 2), new Point(-icon.width / 2, icon.height / 2)].map((corner) => util.transformPoint(corner, matrix))
    const zoom = this.zoom
    ctx.save()
    ctx.fillStyle = 'rgba(37, 99, 235, 0.08)'
    ctx.strokeStyle = DROP_RING.color
    ctx.lineWidth = 2
    ctx.beginPath()
    corners.forEach((corner, i) => (i === 0 ? ctx.moveTo(corner.x * zoom, corner.y * zoom) : ctx.lineTo(corner.x * zoom, corner.y * zoom)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private replaceObject(old: FabricObject, next: FabricObject): void {
    const index = this.canvas.getObjects().indexOf(old)
    const wasActive = this.canvas.getActiveObject() === old
    const picked = this.picked?.card === old && next instanceof IconCard ? this.picked : undefined
    if (wasActive) this.canvas.discardActiveObject()
    this.canvas.remove(old)
    this.canvas.insertAt(Math.max(0, index), next)
    if (wasActive) this.canvas.setActiveObject(next)
    if (picked) this.picked = { card: next as IconCard, icon: picked.icon }
    if (old === this.captionText.card && next instanceof IconCard) this.captionText.follow(next)
    this.followConnectors()
    this.canvas.requestRenderAll()
  }

  setIconColorMode(mode: ColorMode): void {
    const icons = this.selected().targets.flatMap((target) => this.iconsIn(target)).filter((icon) => colorModeOf(icon) !== mode)
    if (icons.length === 0) return
    for (const icon of icons) {
      setColorMode(icon, mode)
      icon.set({ dirty: true })
    }
    this.canvas.requestRenderAll()
    this.commit()
  }

  change(patch: StyleChange): void {
    const { active, targets } = this.selected()
    if (!active) return
    const { left, top, ...style } = patch
    if (left !== undefined || top !== undefined)
      this.movingContents(() => {
        active.set({ ...(left !== undefined && { left }), ...(top !== undefined && { top }) })
        active.setCoords()
      })
    const { opacity, ...paint } = style
    if (opacity !== undefined) for (const target of targets) target.set({ opacity })
    const tables = targets.filter((target) => target instanceof TableObject)
    for (const table of tables) paintTable(table, paint)
    if (Object.keys(paint).length > 0) {
      for (const part of paintableParts(targets.filter((target) => !(target instanceof TableObject)))) {
        // Fabric counts the line width in the object's size and grows it from the
        const middle = paint.strokeWidth === undefined ? undefined : part.getRelativeCenterPoint()
        part.set(paintFor(part, paint, this.iconsIn(part)))
        if (isLineLike(part) && part.strokeWidth < MIN_ARROW_WIDTH) part.set({ strokeWidth: MIN_ARROW_WIDTH })
        if (!middle) continue
        part.setPositionByOrigin(middle, 'center', 'center')
        part.setCoords()
      }
      if (paint.strokeWidth !== undefined) for (const arrow of targets) if (arrow instanceof Connector && !arrow.group) arrow.setPagePoints(...arrow.pagePoints())
      for (const group of targets.filter((target) => target instanceof FigureGroup)) {
        if (paint.strokeWidth !== undefined) group.triggerLayout()
        group.set('dirty', true)
      }
    }
    this.shapeText.resized()
    this.canvas.requestRenderAll()
    this.commit(Object.keys(patch).join(','))
  }

  private selected(): { active: FabricObject | undefined; targets: FabricObject[] } {
    const active = this.canvas.getActiveObject()
    const typedIn = active && isShapeTextBox(active) ? (this.shapeText.shape ?? this.iconText.icon ?? this.captionText.card ?? this.chartLabel.chart ?? this.blockText.owner) : undefined
    return typedIn ? { active: typedIn, targets: [typedIn] } : { active, targets: this.canvas.getActiveObjects() }
  }

  resize(typed: SizeChange, keepProportions: boolean): void {
    const { active } = this.selected()
    if (!active) return
    const change = capSize(typed, { width: active.getScaledWidth(), height: active.getScaledHeight() }, keepProportions || active instanceof IconCard, maxSide(this.page))
    if (active instanceof PanelBlock) {
      const body = bodyOf(active)
      const ratio = body.height / body.width
      const size = keepProportions ? { width: change.width ?? (change.height ?? body.height) / ratio, height: change.height ?? (change.width ?? body.width) * ratio } : change
      if (active instanceof GridBlock) fitGridToBox(active, { ...body, ...size }, this.canvas.getObjects())
      else resizePanel(active, size)
      this.layOutAround(active)
      this.canvas.requestRenderAll()
      this.commit()
      return
    }
    const cell = startCellResize(active, this.canvas.getObjects())
    if (active instanceof ContentSpace || cell) {
      active.set(resizedScale(active, change, keepProportions))
      if (active instanceof ContentSpace) bakeContentScale(active, 'left', 'top')
      if (active instanceof ChartObject || active instanceof TableObject) active.bakeScale()
      if (cell) applyCellResize(cell, this.canvas.getObjects())
      this.canvas.requestRenderAll()
      this.commit()
      return
    }
    if (active instanceof IconSpace || isHeldIcon(active)) {
      const row = this.startRow(active)
      if (active instanceof IconSpace) {
        const box = spaceBox(active)
        const ratio = box.height / box.width
        resizeIconSpace(active, keepProportions ? { width: change.width ?? (change.height ?? box.height) / ratio, height: change.height ?? (change.width ?? box.width) * ratio } : change)
      } else {
        active.set(resizedScale(active, change, keepProportions))
        bakeCardScale(active, 'left', 'top')
      }
      if (row) this.applyRow(row)
      this.layOutAround(active)
      this.canvas.requestRenderAll()
      this.commit()
      return
    }
    if (active instanceof IconCard) {
      const next = sizeCard(active, change)
      if (!next) return
      this.replaceObject(active, next)
      this.layOutAround(next)
      this.commit()
      return
    }
    const spaces = active instanceof ActiveSelection ? this.startSpacesInSelection(active) : undefined
    const held = holdTables(active)
    if (active instanceof ActiveSelection && !spaces) {
      this.resizeSelection(active, change, keepProportions)
      if (held) keepTablesUnstretched(held)
      settleCharts(active)
      this.canvas.requestRenderAll()
      this.commit()
      return
    }
    active.set(resizedScale(active, change, keepProportions))
    settleCharts(active)
    if (held) {
      keepTablesUnstretched(held)
      if (active instanceof FigureGroup) active.triggerLayout()
    }
    if (spaces && active instanceof ActiveSelection) {
      this.sizeSpacesInSelection(spaces, 'left', 'top')
      this.reselectSpaces(active)
      this.bakeInSelection()
      this.canvas.requestRenderAll()
      this.commit()
      return
    }
    if (active instanceof ChartObject || active instanceof TableObject) active.bakeScale()
    if (active instanceof WellPlate) bakePlateScale(active, 'left', 'top')
    if (active instanceof LegendBlock) bakeLegendScale(active, 'left', 'top')
    if (active instanceof ScaleBar) bakeScaleBarScale(active, 'left')
    if (active instanceof ActiveSelection) this.bakeInSelection()
    active.setCoords()
    if (growToFit(active, change.width === undefined && !keepProportions ? 'height' : undefined)) this.followConnectors()
    this.layOutAround(active)
    this.shapeText.resized()
    this.canvas.requestRenderAll()
    this.commit()
  }

  private resizeSelection(selection: ActiveSelection, change: SizeChange, keepProportions: boolean): void {
    const sizeOfBox = (box: FabricObject) => ({ width: box.width * box.scaleX, height: box.height * box.scaleY })
    const start = sizeOfBox(selection)
    const scale = resizedScale(selection, change, keepProportions)
    const wanted = { width: selection.width * scale.scaleX, height: selection.height * scale.scaleY }
    const corner = selection.getPointByOrigin('left', 'top')
    let box = selection
    let before = Math.abs(wanted.width - start.width) + Math.abs(wanted.height - start.height)
    for (let pass = 0; pass < 12 && before > 0.005; pass++) {
      box.set(resizedScale(box, wanted, false))
      box = this.settleSelection(box)
      const size = sizeOfBox(box)
      const off = Math.abs(wanted.width - size.width) + Math.abs(wanted.height - size.height)
      if (off > before * 0.9) break
      before = off
    }
    const now = box.getPointByOrigin('left', 'top')
    box.set({ left: box.left + corner.x - now.x, top: box.top + corner.y - now.y })
    this.settleSelection(box)
    this.followConnectors()
  }

  private settleSelection(selection: ActiveSelection): ActiveSelection {
    const objects = [...selection.getObjects()]
    this.canvas.discardActiveObject()
    for (const object of allObjects(objects)) redrawOutline(object)
    for (const object of objects) if (object instanceof IconCard && cardFrameOf(object).holder === undefined) bakeCardScale(object, 'center', 'center')
    for (const object of objects) object.setCoords()
    const next = new ActiveSelection(objects, { canvas: this.canvas })
    this.canvas.setActiveObject(next)
    return next
  }

  selectedObjects(): FabricObject[] {
    return this.canvas.getActiveObjects()
  }

  startPinch(objects: readonly FabricObject[]): boolean {
    const onCanvas = allObjects(this.canvas.getObjects())
    const kept = objects.filter((object) => onCanvas.includes(object))
    if (kept.length === 0 || this.isTyping()) return false
    const current = this.canvas.getActiveObjects()
    if (current.length !== kept.length || kept.some((object) => !current.includes(object))) {
      this.canvas.discardActiveObject()
      this.select(kept)
    }
    const active = this.canvas.getActiveObject()
    this.pinch = active && !(active instanceof Connector) && !active.lockScalingX && !active.lockScalingY ? { object: active, scaleX: active.scaleX, scaleY: active.scaleY, center: active.getCenterPoint() } : undefined
    if (this.pinch) for (const part of pinchedParts(this.pinch.object)) keepCachedPicture(part, true)
    this.heldTables = this.pinch && holdTables(this.pinch.object)
    this.transforming = true
    this.canvas.requestRenderAll()
    this.emit()
    return true
  }

  pinchTo(factor: number): void {
    const pinch = this.pinch
    if (!pinch) return
    const { object } = pinch
    const smallest = Math.min(object.width * pinch.scaleX, object.height * pinch.scaleY)
    const scale = Math.max(factor, smallest > 0 ? MIN_PINCH_SIZE / smallest : factor)
    object.set({ scaleX: pinch.scaleX * scale, scaleY: pinch.scaleY * scale })
    object.setPositionByOrigin(pinch.center, 'center', 'center')
    object.setCoords()
    if (this.heldTables?.holder === object) keepTablesUnstretched(this.heldTables)
    keepBracketArms(object)
    this.followConnectors()
    this.canvas.requestRenderAll()
  }

  setZooming(zooming: boolean): void {
    if (this.transforming === zooming) return
    this.transforming = zooming
    this.emit()
  }

  endPinch(): void {
    const pinch = this.pinch
    this.pinch = undefined
    this.transforming = false
    if (!pinch) return this.emit()
    const { object } = pinch
    for (const part of pinchedParts(object)) keepCachedPicture(part, false)
    this.canvas.requestRenderAll()
    if (object.scaleX === pinch.scaleX && object.scaleY === pinch.scaleY) return this.emit()
    if (object instanceof ChartObject || object instanceof TableObject) object.bakeScale()
    if (object instanceof FigureGroup && this.heldTables?.holder === object) object.triggerLayout()
    this.heldTables = undefined
    settleCharts(object)
    object.setCoords()
    if (growToFit(object)) this.followConnectors()
    this.shapeText.resized()
    if (object instanceof ActiveSelection) this.bakeInSelection()
    this.canvas.requestRenderAll()
    this.commit()
  }

  arrange(where: 'front' | 'back' | 'forward' | 'backward'): void {
    const targets = this.canvas.getActiveObjects()
    if (targets.length === 0) return
    const ordered = this.canvas.getObjects().filter((object) => targets.includes(object))
    if (where === 'front') for (const object of ordered) this.canvas.bringObjectToFront(object)
    else if (where === 'back') for (const object of ordered.reverse()) this.canvas.sendObjectToBack(object)
    else if (where === 'forward') {
      if (ordered.at(-1) === this.canvas.getObjects().at(-1)) return
      for (const object of ordered.reverse()) this.canvas.bringObjectForward(object)
    } else {
      if (ordered[0] === this.canvas.getObjects()[0]) return
      for (const object of ordered) this.canvas.sendObjectBackwards(object)
    }
    this.canvas.requestRenderAll()
    this.commit()
  }

  toggleLock(): void {
    const targets = this.canvas.getActiveObjects()
    if (targets.length === 0 || this.isTyping()) return
    const locked = !targets.every(isLocked)
    for (const object of targets) setLocked(object, locked)
    this.canvas.discardActiveObject()
    this.select(targets)
    this.canvas.requestRenderAll()
    this.commit()
  }

  selectAll(): void {
    if (this.isTyping() || this.tool !== 'select') return
    this.canvas.discardActiveObject()
    this.select(this.canvas.getObjects().filter((object) => object.visible))
    this.canvas.requestRenderAll()
    this.emit()
  }

  hideControls(hidden: boolean): void {
    // Fabric keeps this switch protected and offers no public way to skip drawing the controls for a while.
    const canvas = this.canvas as unknown as { skipControlsDrawing: boolean }
    if (canvas.skipControlsDrawing === hidden) return
    canvas.skipControlsDrawing = hidden
    this.canvas.requestRenderAll()
  }

  private isFreshPlaceholder(text: IText): boolean {
    return text === this.freshText && text.selectionStart === 0 && text.selectionEnd === text.text.length
  }

  clearSelection(): void {
    if (this.isTyping()) return
    this.canvas.discardActiveObject()
    this.canvas.requestRenderAll()
    this.emit()
  }

  selectForMenu(screen: XY): void {
    if (this.isTyping()) return
    const point = { x: screen.x / this.zoom, y: screen.y / this.zoom }
    const target = this.canvas.objectAt(point)
    if (!target || !this.canvas.getActiveObjects().includes(target)) {
      this.canvas.discardActiveObject()
      if (target) this.canvas.setActiveObject(target)
      if (target instanceof TableObject) target.cellRange = undefined
    }
    this.cellDrag = undefined
    if (target instanceof TableObject && this.canvas.getActiveObject() === target) pickCellForMenu(target, point)
    this.canvas.requestRenderAll()
    this.emit()
  }

  get canPaste(): boolean {
    return clipboard !== undefined
  }

  async copy(): Promise<void> {
    if (!this.canvas.getActiveObject() || this.isTyping()) return
    clipboard = await this.withContentsSelected((active) => active.clone(OWN_PROPERTIES))
    clipboardHome = { left: clipboard.left, top: clipboard.top }
    emptySystemClipboard()
  }

  private async withContentsSelected<T>(use: (active: FabricObject) => Promise<T>): Promise<T> {
    const picked = this.selectedInStackOrder()
    const all = withDescendants(picked, this.canvas.getObjects())
    if (all.length === picked.length) return use(this.canvas.getActiveObject()!)
    this.canvas.discardActiveObject()
    this.select(all)
    try {
      return await use(this.canvas.getActiveObject()!)
    } finally {
      this.canvas.discardActiveObject()
      this.select(picked)
    }
  }

  async cut(): Promise<void> {
    if (this.isTyping()) return
    const targets = this.canvas.getActiveObjects()
    const free = targets.filter((object) => !isLocked(object))
    if (targets.length > 0 && free.length === 0) return this.tellLocked()
    const kept = free.length < targets.length
    if (kept) {
      this.canvas.discardActiveObject()
      this.select(free)
    }
    await this.copy()
    this.removeSelection()
    if (kept) this.tellLocked('kept')
  }

  async paste(): Promise<void> {
    const source = clipboard
    if (!source) return
    await this.placeCopyOf(source)
    this.emit()
    source.set({ left: source.left + PASTE_OFFSET_PX, top: source.top + PASTE_OFFSET_PX })
  }

  async pasteInPlace(): Promise<void> {
    const source = clipboard
    if (!source || !clipboardHome) return
    const copy = await source.clone(OWN_PROPERTIES)
    copy.set({ left: clipboardHome.left, top: clipboardHome.top })
    this.placeClone(copy, true, false)
    this.emit()
  }

  async duplicate(): Promise<void> {
    if (!this.canvas.getActiveObject() || this.isTyping()) return
    const copy = await this.withContentsSelected((active) => active.clone(OWN_PROPERTIES))
    await this.placeCopyOf(copy)
  }

  async savedBlockOfSelection(): Promise<{ objects: object[]; svg: string } | undefined> {
    if (!this.canvas.getActiveObject() || this.isTyping()) return undefined
    const copy = await this.withContentsSelected((active) => active.clone(OWN_PROPERTIES))
    const parts = copy instanceof ActiveSelection ? copy.removeAll() : [copy]
    return { objects: parts.map((part) => part.toObject(OWN_PROPERTIES) as object), svg: partsSvg(parts) }
  }

  async placeSavedBlock(saved: readonly object[]): Promise<void> {
    if (this.isTyping() || saved.length === 0) return
    this.setTool('select')
    const objects = await util.enlivenObjects<FabricObject>(parseAmerican(JSON.stringify(saved)) as object[], { signal: this.abort.signal })
    if (this.abort.signal.aborted) return
    giveNewIds(objects)
    for (const object of objects) {
      if (isLocked(object)) setLocked(object, true)
      applyShapeRules(object)
    }
    this.canvas.discardActiveObject()
    this.canvas.add(...objects)
    const rects = objects.map((object) => object.getBoundingRect())
    const left = Math.min(...rects.map((rect) => rect.left))
    const top = Math.min(...rects.map((rect) => rect.top))
    const right = Math.max(...rects.map((rect) => rect.left + rect.width))
    const bottom = Math.max(...rects.map((rect) => rect.top + rect.height))
    const center = this.pageCenter()
    const dx = center.x - (left + right) / 2
    const dy = center.y - (top + bottom) / 2
    for (const object of objects) {
      object.set({ left: object.left + dx, top: object.top + dy })
      object.setCoords()
    }
    this.stepOffTaken(objects)
    for (const object of objects) this.calloutRules(object)
    for (const object of objects) if (object instanceof PathwayBlock) this.placePathwayPlus(object)
    const held = new Set(objects.map(idOf))
    const roots = objects.filter((object) => !held.has(panelIdOf(object)))
    this.select(roots.length === 1 ? roots : objects)
    this.canvas.requestRenderAll()
    this.commit()
  }

  editingOnCanvas(): boolean {
    return this.isTyping()
  }

  flip(axis: 'horizontal' | 'vertical'): void {
    const picked = this.selectedInStackOrder()
    const chosen = picked.filter((object) => !isLocked(object))
    if (picked.length === 0 || this.isTyping()) return
    if (chosen.length === 0) return this.tellLocked()
    if (chosen.length < picked.length) this.tellLocked('kept')
    const all = withDescendants(chosen, this.canvas.getObjects()).filter((object) => !isLocked(object))
    this.canvas.discardActiveObject()
    const boxes = all.map((object) => object.getBoundingRect())
    const [left, top] = [Math.min(...boxes.map((box) => box.left)), Math.min(...boxes.map((box) => box.top))]
    const [right, bottom] = [Math.max(...boxes.map((box) => box.left + box.width)), Math.max(...boxes.map((box) => box.top + box.height))]
    const mirror = (point: XY): XY => (axis === 'horizontal' ? { x: left + right - point.x, y: point.y } : { x: point.x, y: top + bottom - point.y })
    const ids = new Set(all.map(idOf))
    const sides: Record<AnchorSide, AnchorSide> = axis === 'horizontal' ? { left: 'right', right: 'left', top: 'top', bottom: 'bottom' } : { top: 'bottom', bottom: 'top', left: 'left', right: 'right' }
    const dirs: Record<Dir, Dir> = axis === 'horizontal' ? { left: 'right', right: 'left', up: 'up', down: 'down' } : { up: 'down', down: 'up', left: 'left', right: 'right' }
    for (const object of all) {
      if (object instanceof Connector) {
        object.squareUp()
        const [a, b] = object.pagePoints()
        const start = object.attachStart !== undefined && ids.has(object.attachStart)
        const end = object.attachEnd !== undefined && ids.has(object.attachEnd)
        object.set({
          attachStart: start ? object.attachStart : undefined,
          attachStartSide: start && object.attachStartSide ? sides[object.attachStartSide] : undefined,
          attachEnd: end ? object.attachEnd : undefined,
          attachEndSide: end && object.attachEndSide ? sides[object.attachEndSide] : undefined,
          startDir: object.startDir && dirs[object.startDir],
          endDir: object.endDir && dirs[object.endDir],
          ...(object.bend !== undefined && { bend: -object.bend }),
        })
        object.setPagePoints(mirror(a), mirror(b))
        continue
      }
      const center = mirror(object.getCenterPoint())
      if (object instanceof IconCard) {
        const icons = cardIcons(object)
        for (const icon of icons) icon.set(axis === 'horizontal' ? { flipX: !icon.flipX } : { flipY: !icon.flipY })
        if (directionOf(cardFrameOf(object)) === (axis === 'horizontal' ? 'across' : 'down')) {
          const places = icons.map((icon) => object.getObjects().indexOf(icon))
          icons.reverse().forEach((icon, i) => object.moveObjectTo(icon, places[i] ?? i))
        }
        object.set({ angle: (360 - object.angle) % 360 })
        relayoutCard(object)
      } else if (isMirrorable(object)) {
        object.set(axis === 'horizontal' ? { flipX: !object.flipX } : { flipY: !object.flipY })
        object.set({ angle: (360 - object.angle) % 360 })
      }
      object.setPositionByOrigin(new Point(center.x, center.y), 'center', 'center')
      object.setCoords()
    }
    this.select(chosen)
    this.canvas.requestRenderAll()
    this.commit()
  }

  zoomToSelection(view: { width: number; height: number }, margin = 48): XY | undefined {
    const active = this.canvas.getActiveObject()
    if (!active) return undefined
    const box = active.getBoundingRect()
    const fit = Math.min((view.width - margin * 2) / Math.max(box.width, 1), (view.height - margin * 2) / Math.max(box.height, 1))
    this.setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, fit)))
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  group(): void {
    const targets = withDescendants(this.selectedInStackOrder(), this.canvas.getObjects())
    const topmost = targets.at(-1)
    if (targets.length < 2 || !topmost || this.isTyping()) return
    const index = this.canvas.getObjects().indexOf(topmost) - targets.length + 1
    this.canvas.discardActiveObject()
    this.canvas.remove(...targets)
    const group = new FigureGroup(targets)
    const locked = targets.some(isLocked)
    if (locked) setLocked(group, true)
    this.canvas.insertAt(index, group)
    this.canvas.setActiveObject(group)
    this.canvas.requestRenderAll()
    this.commit()
    if (locked) this.tellLocked('grouped')
  }

  ungroup(): void {
    const selected = this.canvas.getActiveObjects()
    const picked = selected.filter((object) => object instanceof FigureGroup)
    if (picked.length === 0 || this.isTyping()) return
    const groups = picked.filter((object) => !isLocked(object))
    if (groups.length === 0) return this.tellLocked()
    this.canvas.discardActiveObject()
    const parts = groups.flatMap((group) => {
      const index = this.canvas.getObjects().indexOf(group)
      const objects = group.removeAll()
      this.canvas.remove(group)
      this.canvas.insertAt(index, ...objects)
      objects.forEach(settleCharts)
      for (const object of objects) {
        const text = asText(object)
        if (text && !isShapeTextBox(text)) foldTextScale(text)
      }
      return objects
    })
    for (const part of parts) if (isLocked(part)) setLocked(part, true)
    for (const part of parts) if (part instanceof TableObject) part.bakeScale()
    this.select([...selected.filter((object) => !groups.some((group) => group === object)), ...parts])
    this.canvas.requestRenderAll()
    this.commit()
    if (groups.length < picked.length) this.tellLocked('kept')
  }

  align(edge: AlignEdge): void {
    this.moveEach((boxes) => align(boxes, edge, this.pageBox), { skip: this.blockSteps(this.canvas.getActiveObjects()) })
  }

  nudge(dx: -1 | 0 | 1, dy: -1 | 0 | 1, large: boolean): boolean {
    if (this.isTyping()) return false
    const targets = this.canvas.getActiveObjects()
    if (targets.length === 0) return false
    if (targets.every(isLocked)) {
      this.tellLocked()
      return false
    }
    const step = nudgeStep({ large, grid: this.canvas.grid })
    const mergeKey = `nudge:${targets.map((target) => layerProps(target).layerId).join()}`
    this.moveEach((boxes) => boxes.map(() => ({ dx: dx * step, dy: dy * step })), { mergeKey })
    return true
  }

  distribute(axis: Axis): void {
    this.moveEach((boxes, objects) => distribute(boxes, axis, objects.map(isLocked)), { skip: this.blockSteps(this.canvas.getActiveObjects()) })
  }

  setGrid(spacing: number | undefined): void {
    this.canvas.grid = spacing
    this.canvas.requestRenderAll()
  }

  deleteSelection(): void {
    const count = this.removeSelection()
    if (count > 0) for (const listener of this.deleteListeners) listener(count)
  }

  private removeSelection(): number {
    const targets = this.canvas.getActiveObjects()
    if (targets.length === 0) return 0
    if (targets.some((target) => target instanceof IText && target.isEditing)) return 0
    const going = targets.filter((object) => !isLocked(object))
    if (going.length === 0) {
      this.tellLocked()
      return 0
    }
    const staying = targets.filter(isLocked)
    this.canvas.discardActiveObject()
    this.forgetLabels(going)
    const all = withDescendants(going, this.canvas.getObjects())
    const removed = all.filter((object) => !isLocked(object))
    const kept = new Set([...staying, ...all.filter(isLocked)])
    const gone = new Set(removed.map(idOf))
    this.canvas.remove(...removed)
    for (const object of kept) if (gone.has(panelIdOf(object))) setPanelId(object, undefined)
    this.relayOut(going.map(panelIdOf))
    this.select(staying)
    this.commit()
    if (kept.size > 0) this.tellLocked('kept')
    return going.length
  }

  selectLayer(id: string, add = false): void {
    const found = this.findLayer(id)
    if (!found || this.isTyping()) return
    const object = found.topLevel
    const current = add ? this.selectedInStackOrder() : []
    const next = current.includes(object) ? current.filter((other) => other !== object) : [...current, object]
    this.canvas.discardActiveObject()
    this.select(this.canvas.getObjects().filter((other) => next.includes(other)))
    this.canvas.requestRenderAll()
    this.emit()
  }

  renameLayer(id: string, name: string): void {
    const found = this.findLayer(id)
    if (!found) return
    found.object.set({ name } as Partial<FabricObject>)
    this.commit()
  }

  moveLayer(id: string, index: number): void {
    const found = this.findLayer(id)
    if (!found) return
    const { object, parent } = found
    const count = parent ? parent.size() : this.canvas.size()
    const target = count - 1 - index
    if (parent) {
      parent.moveObjectTo(object, target)
      parent.set({ dirty: true })
    } else this.canvas.moveObjectTo(object, target)
    this.canvas.requestRenderAll()
    this.commit()
  }

  toggleLayerHidden(id: string): void {
    const found = this.findLayer(id)
    if (!found) return
    const { object, parent } = found
    object.set({ visible: !object.visible })
    parent?.set({ dirty: true })
    if (!object.visible && this.canvas.getActiveObjects().includes(object)) this.canvas.discardActiveObject()
    this.canvas.requestRenderAll()
    this.commit()
  }

  toggleLayerLocked(id: string): void {
    const found = this.findLayer(id)
    if (!found) return
    setLocked(found.object, !isLocked(found.object))
    this.canvas.requestRenderAll()
    this.commit()
  }

  async changeText(change: Partial<TextStyle>): Promise<void> {
    this.endPreview()
    const text = this.selectedText()
    const shape = text ? undefined : this.selectedTextShape()
    const held = shape && textOfLabel(labelOf(shape) ?? this.shapeTextLook())
    const look = { ...(text ? readTextStyle(text) : held ? readTextStyle(held) : this.newTextStyle()), ...change }
    const font = fontByName(look.font) ?? DEFAULT_FONT
    if (change.font !== undefined || change.weight !== undefined || change.bold !== undefined || change.italic !== undefined) await loadFontFace(font, drawnWeight(look), look.italic)
    if (shape) {
      restyleLabel(shape, (box) => applyTextStyle(box, change), this.shapeTextLook())
      this.choice = { ...this.choice, style: { ...this.choice.style, text: look } }
      this.followConnectors()
      this.canvas.requestRenderAll()
      this.commit(`text:${Object.keys(change).join(',')}`)
      return
    }
    if (!text) {
      this.newText = { ...this.newText, ...change }
      this.emit()
      return
    }
    if (isShapeTextBox(text) && change.size !== undefined) this.shapeText.keepDrawnSize()
    applyTextStyle(text, change)
    if (isShapeTextBox(text)) this.shapeText.refit()
    this.canvas.requestRenderAll()
    this.commit(`text:${Object.keys(change).join(',')}`)
  }

  async previewText(change: Partial<TextStyle> | null): Promise<void> {
    if (!change) return this.endPreview()
    const text = this.selectedText()
    if (!text) return
    if (this.preview?.text !== text) {
      this.endPreview()
      this.preview = { text, before: snapshotText(text) }
    }
    this.preview.change = change
    const look = { ...readTextStyle(text), ...change }
    await loadFontFace(fontByName(look.font) ?? DEFAULT_FONT, drawnWeight(look), look.italic)
    if (this.preview?.change !== change) return
    restoreText(text, this.preview.before)
    applyTextStyle(text, change)
    this.canvas.requestRenderAll()
  }

  private endPreview(): void {
    const preview = this.preview
    if (!preview) return
    this.preview = undefined
    restoreText(preview.text, preview.before)
    this.canvas.requestRenderAll()
  }

  insertSymbol(symbol: string): void {
    let text = this.selectedText()
    const placed = !text
    if (!text) {
      text = new IText('', toFabricText({ left: this.page.width / 2, top: this.page.height / 2 }))
      this.styledText(text)
      this.add(text, false)
      this.canvas.setActiveObject(text)
      text.enterEditing()
    }
    insertSymbol(text, symbol)
    this.canvas.requestRenderAll()
    this.commit()
    if (placed) this.placingText = text
  }

  selectInText(event: KeyboardEvent): boolean {
    const text = this.selectedText()
    if (!text || text.isEditing || !event.shiftKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return false
    if (isLocked(text)) {
      this.tellLocked()
      return true
    }
    text.enterEditing()
    const at = event.key === 'ArrowLeft' ? text.text.length : 0
    text.selectionStart = at
    text.selectionEnd = at
    if (event.key === 'ArrowLeft') text.moveCursorLeft(event)
    else text.moveCursorRight(event)
    this.canvas.requestRenderAll()
    this.emit()
    return true
  }

  async changeShapeText(change: Partial<TextStyle>): Promise<void> {
    if (this.selectedText() || this.selectedTextShape()) return this.changeText(change)
    const look = { ...this.nextShapeText(), ...change }
    if (change.font !== undefined || change.weight !== undefined || change.bold !== undefined || change.italic !== undefined) await loadFontFace(fontByName(look.font) ?? DEFAULT_FONT, drawnWeight(look), look.italic)
    this.choice = { ...this.choice, style: { ...this.choice.style, text: look } }
    this.emit()
  }

  typeInSelectedShape(): void {
    const shape = this.selectedTextShape()
    if (!shape || isLocked(shape) || this.shapeText.shape === shape) return
    this.setTool('select')
    this.canvas.setActiveObject(shape)
    const box = this.shapeText.start(shape, this.shapeTextLook())
    box.selectionStart = box.selectionEnd = box.text.length
    box._updateTextarea()
    this.emit()
  }

  editSelectedText(): void {
    const active = this.canvas.getActiveObject()
    const text = active && asText(active)
    if (!text || isShapeTextBox(text) || text.isEditing || !text.editable) return
    if (isLocked(text)) return this.tellLocked()
    this.setTool('select')
    text.enterEditing()
    text.selectionStart = text.selectionEnd = text.text.length
    text._updateTextarea()
    this.canvas.requestRenderAll()
    this.emit()
  }

  private typeInShape(shape: FabricObject, e?: TPointerEventInfo['e']): void {
    this.shapeText.start(shape, this.shapeTextLook(), e)
    this.emit()
  }

  private shapeTextLook(): ShapeLabel {
    const chosen = this.choice.style.text
    if (!chosen) return startingLabel(this.styledText(new IText('', toFabricText({}))))
    const text = new IText('', toFabricText({}))
    applyTextStyle(text, chosen)
    return labelFromText(text)
  }

  private nextShapeText(): TextStyle {
    return this.choice.style.text ?? readTextStyle(textOfLabel(this.shapeTextLook()))
  }

  private placeShape(spec: ShapeSpec, commit = true): FabricObject {
    const object = toFabric(spec)
    if (this.choice.style.text && textShapeOf(object)) Object.assign(object, { label: lookFor(object, this.shapeTextLook()) })
    this.add(object, commit)
    return object
  }

  setTextFit(fit: TextFit): void {
    const shapes = this.selected().targets.filter((object) => textShapeOf(object))
    if (shapes.length === 0) return
    for (const shape of shapes) {
      if (shape === this.shapeText.shape) {
        this.shapeText.setFit(fit)
        continue
      }
      changeTextFit(shape, fit)
      growToFit(shape)
    }
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.commit()
  }

  setTextSide(side: TextSide): void {
    const pies = this.selected().targets.filter((object) => kindOf(object) === 'pie')
    if (pies.length === 0) return
    for (const pie of pies) {
      if (pie === this.shapeText.shape) this.shapeText.setSide(side)
      else changeTextSide(pie, side)
    }
    this.canvas.requestRenderAll()
    this.commit()
  }

  private startTyping(text: IText, e: TPointerEventInfo['e']): void {
    this.canvas.setActiveObject(text)
    text.enterEditing(e)
    this.canvas.requestRenderAll()
    this.emit()
  }

  textStyle(): TextStyle | undefined {
    const text = this.selectedText()
    return text && this.drawnTextStyle(text)
  }

  private drawnTextStyle(text: IText): TextStyle {
    const style = readTextStyle(text)
    return isShapeTextBox(text) ? { ...style, size: Math.round(style.size * this.shapeText.drawnScale * 100) / 100 } : style
  }

  private selectedText(): IText | undefined {
    const objects = this.canvas.getActiveObjects()
    const [only] = objects
    return only && objects.length === 1 ? asText(only) : undefined
  }

  private selectedTextShape(): FabricObject | undefined {
    const objects = this.canvas.getActiveObjects()
    const [only] = objects
    return only && objects.length === 1 && textShapeOf(only) ? only : undefined
  }

  private emptyLabelStyle(object: FabricObject): TextStyle | undefined {
    return textShapeOf(object) ? readTextStyle(textOfLabel(labelOf(object) ?? this.shapeTextLook())) : undefined
  }

  private newTextStyle(): TextStyle {
    return readTextStyle(this.styledText(new IText('', toFabricText({}))))
  }

  private styledText(text: IText): IText {
    if (Object.keys(this.newText).length > 0) applyTextStyle(text, this.newText)
    return text
  }

  private async loadTextFonts(): Promise<void> {
    const objects = allObjects(this.canvas.getObjects())
    const texts = objects.filter((object) => object instanceof IText)
    const labels = objects.flatMap((object) => { const box = labelBox(object); return (box && asText(box)) ?? [] })
    const slotted = objects.filter(hasSlotText)
    const cards = objects.filter((object) => object instanceof IconCard)
    const captions = cards.flatMap((card) => cardCaptionText(card) ?? [])
    const faces = [...texts, ...labels, ...captions].flatMap(textFaces)
    if (slotted.length > 0) faces.push({ font: DEFAULT_FONT.name, weight: 400, italic: false })
    if (faces.length === 0) return
    await Promise.all(faces.map((face) => loadFontFace(fontByName(face.font) ?? DEFAULT_FONT, face.weight, face.italic)))
    if (this.abort.signal.aborted) return
    cache.clearFontCache()
    for (const text of texts) {
      text.initDimensions()
      text.setCoords()
      text.set('dirty', true)
    }
    for (const box of labels) box.initDimensions()
    for (const card of cards) {
      cardCaptionText(card)?.initDimensions()
      if (!card.group) relayoutCard(card)
    }
    for (const object of objects) if (labelBox(object)) object.set('dirty', true)
    for (const icon of slotted) refreshSlotText(icon)
    this.canvas.requestRenderAll()
  }

  async replaceWith(saved: string): Promise<void> {
    this.canvas.discardActiveObject()
    await this.restore(saved)
    if (!this.abort.signal.aborted) this.commit()
  }

  onPageStep: ((step: PageStep, direction: 'undo' | 'redo') => void) | undefined

  undo(): void {
    this.endCrop('cancel')
    const resize = this.history.undoResize
    const state = this.history.undo()
    if (state) this.step(state, resize, 'undo')
  }

  redo(): void {
    this.endCrop('cancel')
    const resize = this.history.redoResize
    const state = this.history.redo()
    if (state) this.step(state, resize, 'redo')
  }

  private step(state: string, resize: PageStep | undefined, direction: 'undo' | 'redo'): void {
    this.restored = this.restore(state)
    if (!resize) return
    this.page = direction === 'undo' ? resize.from : resize.to
    this.setZoom(this.zoom)
    this.onPageStep?.(resize, direction)
  }

  whenRestored(): Promise<void> {
    return this.restored
  }

  get undoAt(): number {
    return this.history.undoAt
  }

  get redoAt(): number {
    return this.history.redoAt
  }

  get zoom(): number {
    return this.canvas.getZoom()
  }

  setZoom(zoom: number): void {
    this.canvas.setZoom(zoom)
    this.canvas.setDimensions({ width: this.page.width * zoom, height: this.page.height * zoom })
    this.emit()
  }

  toSVG({ background = true } = {}): string {
    const zoom = this.zoom
    const active = this.canvas.getActiveObject()
    const backgroundColor = this.canvas.backgroundColor
    const picked = this.activeTable()?.cellRange
    this.canvas.discardActiveObject()
    this.setZoom(1)
    if (!background) this.canvas.backgroundColor = ''
    const spaces = this.canvas.getObjects().filter((object) => (object instanceof IconSpace || object instanceof ContentSpace) && !object.excludeFromExport)
    for (const space of spaces) space.excludeFromExport = true
    const svg = this.canvas.toSVG()
    for (const space of spaces) space.excludeFromExport = false
    this.canvas.backgroundColor = backgroundColor
    this.setZoom(zoom)
    if (active) this.canvas.setActiveObject(active)
    if (picked) (active as TableObject).cellRange = picked
    return svg
  }

  async whenPointerFree(atMost = 10_000): Promise<void> {
    const until = Date.now() + atMost
    while ((this.canvas._currentTransform || this.altCopy) && Date.now() < until && !this.abort.signal.aborted) {
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }

  get loading(): boolean {
    return this.restoring
  }

  thumbnail(width = 480): string {
    return this.canvas.toDataURL({ format: 'png', multiplier: width / (this.page.width * this.zoom) })
  }

  async showSlide(saved: string | undefined, history?: History, letters?: LetterContext): Promise<History> {
    const previous = this.history
    this.canvas.discardActiveObject()
    if (letters) this.letterContext = letters
    if (saved) {
      await this.restore(saved, true)
    } else {
      this.canvas.remove(...this.canvas.getObjects())
      this.lettersSet = undefined
      this.lettersFallback = DEFAULT_LETTERS
      this.canvas.requestRenderAll()
    }
    this.history = history ?? new History(this.serialize())
    this.emit()
    return previous
  }

  async resizePage(page: PageDims): Promise<void> {
    this.endCrop('cancel')
    this.cells.finish()
    this.shapeText.finish()
    this.iconText.finish()
    this.captionText.finish()
    this.chartLabel.finish(false)
    this.blockText.finish(false)
    this.canvas.discardActiveObject()
    const resize = { from: this.page, to: page }
    if (samePage(resize.from, page)) return
    const sized = this.history.sizedStates()
    const known = sized.find((each) => samePage(each.page, page))
    const [origin] = sized
    if (known) {
      this.page = page
      await this.restore(known.state)
    } else {
      if (origin) {
        this.page = origin.page
        await this.restore(origin.state)
      }
      fitObjects(this.canvas.getObjects(), this.page, page)
      for (const object of allObjects(this.canvas.getObjects())) redrawOutline(object)
      this.followConnectors()
      this.page = page
    }
    if (this.abort.signal.aborted) return
    this.history.pushResize(known?.state ?? this.serialize(), resize)
    this.setZoom(this.zoom)
  }

  get undoResize(): PageStep | undefined {
    return this.history.undoResize
  }

  static async resizeSaved(saved: string | undefined, history: History | undefined, from: PageDims, to: PageDims, letters?: LetterContext): Promise<{ canvas: string; thumbnail: string; history: History }> {
    const scratch = new FigureCanvas(document.createElement('canvas'), from)
    try {
      await scratch.showSlide(saved, history, letters)
      await scratch.resizePage(to)
      return { canvas: scratch.serialize(), thumbnail: scratch.thumbnail(), history: scratch.history }
    } finally {
      void scratch.dispose()
    }
  }

  static async pictureOf(saved: string, page: PageDims, letters?: LetterContext): Promise<string> {
    const scratch = new FigureCanvas(document.createElement('canvas'), page)
    try {
      await scratch.showSlide(saved, undefined, letters)
      return scratch.thumbnail()
    } finally {
      void scratch.dispose()
    }
  }

  dispose(): Promise<boolean> {
    this.endCrop('cancel')
    this.stopPictureUpdates()
    this.angleTip.dispose()
    this.cells.finish()
    this.shapeText.finish()
    this.iconText.finish()
    this.captionText.finish()
    this.chartLabel.finish(false)
    this.blockText.finish(false)
    this.abort.abort()
    if (this.emitFrame !== undefined) cancelAnimationFrame(this.emitFrame)
    this.listeners.clear()
    this.deleteListeners.clear()
    return this.canvas.dispose()
  }

  private get pageBox(): Box {
    return { left: 0, top: 0, width: this.page.width, height: this.page.height }
  }

  private isTyping(): boolean {
    const active = this.canvas.getActiveObject()
    return (active instanceof IText && active.isEditing) || this.cells.editing !== undefined
  }

  private selectedInStackOrder(): FabricObject[] {
    const selected = this.canvas.getActiveObjects()
    return this.canvas.getObjects().filter((object) => selected.includes(object))
  }

  private prepareLayer(object: FabricObject): void {
    const ids = new Set<string>()
    const others = (objects: FabricObject[]): void => {
      for (const other of objects) {
        if (other === object) continue
        const id = layerProps(other).layerId
        if (id) ids.add(id)
        if (other instanceof FigureGroup) others(other.getObjects())
      }
    }
    others(this.canvas.getObjects())
    const visit = (part: FabricObject) => {
      const props = layerProps(part)
      if (!props.layerId || ids.has(props.layerId)) props.layerId = newLayerId()
      ids.add(props.layerId)
      if (isLocked(part)) setLocked(part, true)
      if (part instanceof FigureGroup) part.getObjects().forEach(visit)
    }
    visit(object)
  }

  private findLayer(id: string): { object: FabricObject; parent?: FigureGroup; topLevel: FabricObject } | undefined {
    const search = (objects: FabricObject[], parent: FigureGroup | undefined, topLevel: FabricObject | undefined): ReturnType<FigureCanvas['findLayer']> => {
      for (const object of objects) {
        const top = topLevel ?? object
        if (layerProps(object).layerId === id) return { object, parent, topLevel: top }
        const inside = object instanceof FigureGroup ? search(object.getObjects(), object, top) : undefined
        if (inside) return inside
      }
      return undefined
    }
    return search(this.canvas.getObjects(), undefined, undefined)
  }

  private layers(objects: readonly FabricObject[] = this.canvas.getObjects()): LayerItem[] {
    return [...objects].filter((object) => !isShapeTextBox(object)).reverse().map((object) => ({
      id: layerProps(object).layerId ?? '',
      name: objectName(object),
      kind: layerKind(object),
      hidden: !object.visible,
      locked: isLocked(object),
      ...(object instanceof FigureGroup && { children: this.layers(object.getObjects()) }),
    }))
  }

  private select(objects: FabricObject[]): void {
    const [only] = objects
    if (objects.length === 1 && only) this.canvas.setActiveObject(only)
    else if (objects.length > 1) this.canvas.setActiveObject(new ActiveSelection(objects, { canvas: this.canvas }))
  }

  private startAltCopy(e: TPointerEvent, transform: Transform): boolean {
    if (transform.action !== 'drag' || !e.altKey || this.tool !== 'select' || this.isTyping()) return false
    const originals = this.canvas.getActiveObjects()
    if (originals.length === 0 || originals.some((object) => isLocked(object))) return false
    this.canvas._currentTransform = null
    this.dragGate = undefined
    const state: NonNullable<FigureCanvas['altCopy']> = { phase: 'pending', e, originals, copies: [], canceled: false }
    this.altCopy = state
    void this.copyForDrag(state)
    return true
  }

  private async copyForDrag(state: NonNullable<FigureCanvas['altCopy']>): Promise<void> {
    try {
      await Promise.resolve()
      if (state.canceled) return
      const source = await this.withContentsSelected((active) => active.clone(OWN_PROPERTIES))
      if (state.canceled || this.abort.signal.aborted) return
      state.copies = this.placeClone(source, false)
      state.phase = 'swapping'
      this.canvas._setupCurrentTransform(state.e, this.canvas.getActiveObject()!, true)
      state.transform = this.canvas._currentTransform ?? undefined
      state.phase = 'dragging'
    } finally {
      if (this.altCopy === state && state.phase !== 'dragging') this.altCopy = undefined
    }
  }

  private cancelDrag(): boolean {
    const transform = this.canvas._currentTransform
    const copying = this.altCopy
    if (copying === undefined && (!transform || (transform.target instanceof IText && transform.target.isEditing))) return false
    const selected = (copying?.originals ?? this.canvas.getActiveObjects()).flatMap((object) => layerProps(object).layerId ?? [])
    if (copying) copying.canceled = true
    this.altCopy = undefined
    this.canvas._currentTransform = null
    this.ignoreRelease = true
    this.dragGate = undefined
    this.comparisonClick = undefined
    this.labelPress = undefined
    this.piePress = undefined
    this.lastEndSnap = undefined
    this.carry = undefined
    this.dropPanel = undefined
    this.swapTarget = undefined
    this.rowResize = undefined
    this.spacesInSelection = undefined
    this.gridResize = undefined
    this.spacesStretch = undefined
    this.transforming = false
    this.angleTip.hide()
    this.endSnapping()
    void this.restore(this.history.current, false, selected)
    return true
  }

  private endAltCopy(): void {
    const state = this.altCopy
    if (!state) return
    this.altCopy = undefined
    if (state.phase === 'pending') {
      state.canceled = true
      return
    }
    if (state.transform?.actionPerformed) return
    this.canvas.discardActiveObject()
    this.canvas.remove(...state.copies)
    this.select(state.originals)
    this.canvas.requestRenderAll()
    this.emit()
  }

  private async placeCopyOf(source: FabricObject): Promise<void> {
    const copy = await source.clone(OWN_PROPERTIES)
    this.placeClone(copy, true)
  }

  private placeClone(copy: FabricObject, stepped: boolean, offset = stepped): FabricObject[] {
    if (offset) copy.set({ left: copy.left + PASTE_OFFSET_PX, top: copy.top + PASTE_OFFSET_PX })
    this.canvas.discardActiveObject()
    const objects = copy instanceof ActiveSelection ? copy.removeAll() : [copy]
    giveNewIds(objects)
    for (const object of objects) {
      if (isLocked(object)) setLocked(object, true)
      applyShapeRules(object)
    }
    this.canvas.add(...objects)
    const pasted = new Set(objects)
    this.relayOut(objects.map(panelIdOf), (step) => !pasted.has(step))
    this.select(objects)
    this.canvas.requestRenderAll()
    if (stepped) this.commit()
    return objects
  }

  private blockSteps(objects: readonly FabricObject[]): Set<FabricObject> {
    const holders = this.holdersById()
    return new Set(
      objects.filter((object) => {
        const holder = holders.get(panelIdOf(object) ?? '')
        return holder !== undefined && !freeInBlock(object, holder) && isSlot(object, holder)
      }),
    )
  }

  private moveEach(plan: (boxes: Box[], objects: FabricObject[]) => Move[], { mergeKey, skip }: { mergeKey?: string; skip?: ReadonlySet<FabricObject> } = {}): void {
    const selected = this.canvas.getActiveObjects()
    const targets = selected.filter((object) => !skip?.has(object))
    if (targets.length === 0 || this.isTyping()) return
    if (targets.every(isLocked)) return this.tellLocked()
    this.canvas.discardActiveObject()
    const moves = plan(
      targets.map((object) => object.getBoundingRect()),
      targets,
    )
    const carry = this.startCarry(targets)
    targets.forEach((object, index) => {
      const { dx, dy } = (!isLocked(object) && moves[index]) || { dx: 0, dy: 0 }
      object.set({ left: object.left + dx, top: object.top + dy })
      object.setCoords()
    })
    if (carry) this.applyCarry(carry)
    this.select(selected)
    this.canvas.requestRenderAll()
    this.commit(mergeKey)
    if (targets.some(isLocked)) this.tellLocked('kept')
  }

  private snapWhileMoving({ e, target, transform }: BasicTransformEvent & { target: FabricObject }): void {
    let straight: 'x' | 'y' | undefined
    if (e.shiftKey && transform.action === 'drag') {
      straight = Math.abs(target.left - transform.original.left) >= Math.abs(target.top - transform.original.top) ? 'x' : 'y'
      target.set(straight === 'x' ? { top: transform.original.top } : { left: transform.original.left })
    }
    target.setCoords()
    if (e.ctrlKey || e.metaKey || this.movesFreely(target)) {
      this.guides = []
      return
    }
    const result = snap(target.getBoundingRect(), this.snapTargetsFor(target), this.pageBox, SNAP_DISTANCE_PX / this.zoom, this.canvas.grid)
    const [dx, dy] = [straight === 'y' ? 0 : result.dx, straight === 'x' ? 0 : result.dy]
    if (dx !== 0 || dy !== 0) {
      target.set({ left: target.left + dx, top: target.top + dy })
      target.setCoords()
    }
    this.guides = straight ? result.guides.filter((guide) => guide.axis === straight) : result.guides
  }

  private snapTargetsFor(target: FabricObject): Box[] {
    const moving = this.canvas.getActiveObjects()
    const margin = marginBox(this.pageBox, snapMarginPx())
    this.snapTargets ??= [
      ...(margin ? [margin] : []),
      ...this.canvas
        .getObjects()
        .filter((object) => object !== target && !moving.includes(object) && object.visible)
        .map((object) => object.getBoundingRect()),
      ...this.canvas
        .getObjects()
        .filter((object): object is PanelBlock => object instanceof PanelBlock && object !== target && !moving.includes(object) && object.visible)
        .map((panel) => {
          const inner = innerOf(panel)
          return { left: inner.x, top: inner.y, width: inner.width, height: inner.height }
        }),
    ]
    return this.snapTargets
  }

  private snapWhileResizing(e: TPointerEvent, target: FabricObject, transform: Transform): void {
    this.guides = []
    if (!snapsOnResize(layerKind(target))) return
    const corner = transform.corner
    if (!(e as TPointerEvent | undefined) || !corner || e.ctrlKey || e.metaKey || this.movesFreely(target) || target.getTotalAngle() % 360 !== 0 || transform.originX === 'center' || transform.originY === 'center') return
    const flippedX = target.flipX !== Boolean(transform.original.flipX)
    const flippedY = target.flipY !== Boolean(transform.original.flipY)
    const sideOf = (has: boolean, start: boolean, flipped: boolean): Side | undefined => (has ? (start !== flipped ? 'start' : 'end') : undefined)
    const sides = {
      x: sideOf(/[lr]/.test(corner), corner.includes('l'), flippedX),
      y: sideOf(/[tb]/.test(corner), corner.includes('t'), flippedY),
    }
    if (!sides.x && !sides.y) return
    const original = transform.original
    const keepRatio = Boolean(sides.x && sides.y) && Math.abs(target.scaleX / target.scaleY - original.scaleX / original.scaleY) < 1e-6
    target.setCoords()
    const before = target.getBoundingRect()
    const result = snapResize(before, sides, this.snapTargetsFor(target), this.pageBox, SNAP_DISTANCE_PX / this.zoom, this.canvas.grid, keepRatio)
    this.guides = result.guides
    if (result.box.width === before.width && result.box.height === before.height) return
    const anchor = target.translateToOriginPoint(target.getCenterPoint(), transform.originX, transform.originY)
    for (let round = 0; round < 3; round++) {
      const now = target.getBoundingRect()
      if (Math.abs(now.width - result.box.width) < 0.05 && Math.abs(now.height - result.box.height) < 0.05) break
      target.set({
        scaleX: now.width > 0 ? (target.scaleX * result.box.width) / now.width : target.scaleX,
        scaleY: now.height > 0 ? (target.scaleY * result.box.height) / now.height : target.scaleY,
      })
      target.setPositionByOrigin(anchor, transform.originX, transform.originY)
      target.setCoords()
    }
  }

  private snapArrowEnd(point: XY, arrow: FabricObject, e: TPointerEvent, end: 0 | 1): XY {
    this.endDragFarId = arrow instanceof Connector ? (end === 0 ? arrow.attachEnd : arrow.attachStart) : undefined
    if (e.ctrlKey || e.metaKey) {
      this.guides = []
      return this.snapToAnchor(point, point)
    }
    const result = snapPoint(point, this.snapTargetsFor(arrow), this.pageBox, SNAP_DISTANCE_PX / this.zoom, this.canvas.grid)
    const other = arrow instanceof Connector ? arrow.pagePoints()[end === 0 ? 1 : 0] : undefined
    const straight = other ? straighten(other, point) : undefined
    if (!straight?.line) {
      this.guides = result.guides
      return this.snapToAnchor(point, result)
    }
    const snapped = straight.line === 'y' ? { x: result.x, y: straight.point.y } : straight.line === 'x' ? { x: straight.point.x, y: result.y } : straight.point
    this.guides = result.guides.filter((guide) => (straight.line === 'y' ? guide.axis === 'x' : straight.line === 'x' ? guide.axis === 'y' : false))
    return this.snapToAnchor(point, snapped)
  }

  private snapToAnchor(pointer: XY, snapped: XY): XY {
    this.endDragging = true
    const hover = this.hoverAnchors(pointer)
    const point = hover?.side ? sidePoint(hover.frame, hover.side, ANCHOR_GAP) : snapped
    this.lastEndSnap = { point, hover }
    return { x: point.x, y: point.y }
  }

  private showAngle(e: TPointerEvent, target: FabricObject): void {
    const pointer = this.canvas.getViewportPoint(e)
    this.angleTip.show(target.angle, pointer.x, pointer.y)
  }

  private endSnapping(): void {
    this.snapTargets = undefined
    if (this.endDragging) {
      this.endDragging = false
      this.endDragFarId = undefined
      this.anchorHover = undefined
      this.canvas.requestRenderAll()
    }
    if (this.guides.length === 0) return
    this.guides = []
    this.canvas.requestRenderAll()
  }

  private drawPickedText(ctx: CanvasRenderingContext2D): void {
    if (ctx !== this.canvas.getContext()) return
    const active = this.canvas.getActiveObject()
    const typing = active && isShapeTextBox(active) ? this.shapeText.shape : undefined
    if (typing) {
      if (asText(active!)?.text !== '') return
      const others = pieTextAreas(typing).filter((each) => each.side !== textSideOf(typing))
      return this.drawDashed(ctx, typing.borderColor, others.map((each) => each.corners))
    }
    if (active && !isLocked(active) && !labelOf(active)?.text) {
      const areas = pieTextAreas(active)
      if (areas.length > 0) return this.drawDashed(ctx, active.borderColor, areas.map((each) => each.corners))
    }
    const area = active && !isLocked(active) ? bracketTextArea(active) : undefined
    const shape = area ? active : this.textPickedIn()
    const corners = area?.corners ?? (shape && labelCorners(shape))
    if (shape && corners) this.drawDashed(ctx, shape.borderColor, [corners])
  }

  private drawDashed(ctx: CanvasRenderingContext2D, color: string, outlines: Point[][]): void {
    const vpt = this.canvas.viewportTransform
    ctx.save()
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5])
    ctx.strokeStyle = color
    ctx.lineWidth = 1 / this.zoom
    ctx.setLineDash([3 / this.zoom, 3 / this.zoom])
    ctx.beginPath()
    for (const corners of outlines) {
      corners.forEach((corner, i) => (i === 0 ? ctx.moveTo(corner.x, corner.y) : ctx.lineTo(corner.x, corner.y)))
      ctx.closePath()
    }
    ctx.stroke()
    ctx.restore()
  }

  private otherPieSideAt(point: Point): { pie: FabricObject; side: TextSide } | undefined {
    const pie = this.shapeText.shape
    if (!pie || this.editingBeforeClick?.text !== '') return undefined
    const side = pieSideAt(pie, point)
    return side && side !== textSideOf(pie) ? { pie, side } : undefined
  }

  private textPickedIn(): FabricObject | undefined {
    const shape = this.pickedText
    return shape && this.canvas.getActiveObject() === shape && this.shapeText.shape !== shape ? shape : undefined
  }

  private showingAnchors(): boolean {
    return this.endDragging || (this.tool === 'arrow' && !this.shapeText.shape)
  }

  anchorLookOf(object: FabricObject): 'arrow' | 'dot' {
    if (this.endDragging) return this.endDragFarId === idOf(object) ? 'arrow' : 'dot'
    const dragging = this.tool === 'arrow' && this.drawing?.object instanceof Connector && this.drawing.object.visible
    return dragging && this.drawingAttach !== idOf(object) ? 'dot' : 'arrow'
  }

  private anchorAt(point: XY, skip?: string): AnchorHover | undefined {
    const objects = this.canvas.getObjects().filter((object) => object.visible && !(object instanceof Connector) && idOf(object) && idOf(object) !== skip)
    const candidates = objects.map((object) => ({ id: idOf(object)!, frame: frameOf(object) }))
    const vpt = this.canvas.viewportTransform
    const pointer = { x: vpt[0] * point.x + vpt[2] * point.y + vpt[4], y: vpt[1] * point.x + vpt[3] * point.y + vpt[5] }
    let best: (AnchorHover & { distance: number }) | undefined
    const middle = this.drawing || this.endDragging ? 0 : ANCHOR_ARROW_LENGTH_PX / 2
    for (const { id, frame } of candidates.toReversed()) {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        const { at, out } = anchorOnScreen(frame, side, vpt)
        const distance = Math.hypot(at.x + out.x * middle - pointer.x, at.y + out.y * middle - pointer.y)
        if (distance <= ANCHOR_REACH_PX && (!best || distance < best.distance)) best = { id, side, frame, distance }
      }
    }
    if (best) return { id: best.id, side: best.side, frame: best.frame }
    const over = attachTargetAt(point, candidates)
    const found = candidates.find((candidate) => candidate.id === over)
    return found && { id: found.id, frame: found.frame }
  }

  private hoverAnchors(point: XY, skip?: string): AnchorHover | undefined {
    const hover = this.showingAnchors() ? this.anchorAt(point, skip) : undefined
    if (hover?.id !== this.anchorHover?.id || hover?.side !== this.anchorHover?.side) {
      this.anchorHover = hover
      this.canvas.requestRenderAll()
    }
    return hover
  }

  private drawAnchors(ctx: CanvasRenderingContext2D): void {
    if (!this.showingAnchors() || ctx !== this.canvas.getContext()) return
    const vpt = this.canvas.viewportTransform
    const hover = this.anchorHover
    ctx.save()
    for (const object of this.canvas.getObjects()) {
      if (!object.visible || object instanceof Connector || !idOf(object)) continue
      const frame = frameOf(object)
      const active = hover?.id === idOf(object) ? hover : undefined
      const dots = this.anchorLookOf(object) === 'dot'
      const marker = (side: AnchorSide, big: boolean) => {
        const { at, out } = anchorOnScreen(frame, side, vpt)
        if (dots) drawAnchorDot(ctx, at, big)
        else drawAnchorMarker(ctx, at, out, big)
      }
      for (const side of ['top', 'right', 'bottom', 'left'] as const) if (active?.side !== side) marker(side, false)
      if (!active) continue
      const screen = util.multiplyTransformMatrices(vpt, object.calcTransformMatrix())
      const grow = (a: number, b: number) => ANCHOR_OUTLINE_GAP_PX / (Math.hypot(a, b) || 1)
      const hw = frame.width / 2 + grow(screen[0], screen[1])
      const hh = frame.height / 2 + grow(screen[2], screen[3])
      const outline: XY[] = frame.round
        ? Array.from({ length: 72 }, (_, i) => ({ x: hw * Math.cos((i / 72) * Math.PI * 2), y: hh * Math.sin((i / 72) * Math.PI * 2) }))
        : [{ x: -hw, y: -hh }, { x: hw, y: -hh }, { x: hw, y: hh }, { x: -hw, y: hh }]
      ctx.strokeStyle = ANCHOR_COLOR
      ctx.lineWidth = 1
      ctx.beginPath()
      outline.forEach((corner, i) => {
        const p = util.transformPoint(new Point(corner.x, corner.y), screen)
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
      ctx.closePath()
      ctx.stroke()
      if (active.side) marker(active.side, true)
    }
    ctx.restore()
  }

  private drawGuides(ctx: CanvasRenderingContext2D): void {
    if (this.guides.length === 0 || ctx !== this.canvas.getContext()) return
    const zoom = this.zoom
    ctx.save()
    ctx.strokeStyle = GUIDE_COLOR
    ctx.lineWidth = 1
    const margin = marginBox(this.pageBox, snapMarginPx())
    if (margin && touchesMargin(this.guides, margin)) {
      ctx.save()
      ctx.globalAlpha = 0.55
      ctx.setLineDash([4, 3])
      const edge = (value: number) => Math.round(value * zoom) + 0.5
      const [width, height] = [this.page.width * zoom, this.page.height * zoom]
      ctx.beginPath()
      for (const x of [margin.left, margin.left + margin.width]) {
        ctx.moveTo(edge(x), 0)
        ctx.lineTo(edge(x), height)
      }
      for (const y of [margin.top, margin.top + margin.height]) {
        ctx.moveTo(0, edge(y))
        ctx.lineTo(width, edge(y))
      }
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath()
    for (const { axis, at, from, to } of this.guides) {
      const line = Math.round(at * zoom) + 0.5
      if (axis === 'x') {
        ctx.moveTo(line, from * zoom)
        ctx.lineTo(line, to * zoom)
      } else {
        ctx.moveTo(from * zoom, line)
        ctx.lineTo(to * zoom, line)
      }
    }
    ctx.stroke()
    ctx.restore()
  }

  private add(object: FabricObject, commit = true): void {
    object.set({ strokeUniform: true })
    applyShapeRules(object)
    for (const part of allObjects([object])) (part as Own).figureId ??= newId()
    this.canvas.add(object)
    if (!commit) return
    this.canvas.setActiveObject(object)
    this.commit()
  }

  private onPointerDown({ e, scenePoint, target }: TPointerEventInfo): void {
    if (this.cells.editing && target !== this.cells.editing) this.cells.finish()
    const under = target instanceof ActiveSelection ? target.getObjects() : target ? [target] : []
    this.lockedPress = this.tool === 'select' && under.some(isLocked) ? this.canvas.getViewportPoint(e) : undefined
    if (this.tool === 'select' && this.startPlatePaint(scenePoint, target)) return
    if (this.tool === 'select') return this.pickCells(e, scenePoint, target)
    if (this.tool === 'chart') {
      if (target) return this.setTool('select')
      this.drawing = { start: { x: scenePoint.x, y: scenePoint.y }, object: this.placeChart(scenePoint, scenePoint, false) }
      return
    }
    if (this.tool === 'table') {
      if (target) return this.setTool('select')
      this.drawing = { start: { x: scenePoint.x, y: scenePoint.y }, object: this.placeTable(scenePoint, scenePoint, false) }
      return
    }
    if (this.tool === 'text') return this.onTextToolDown(e, scenePoint)
    if (target && target === this.canvas.getActiveObject() && target instanceof Connector) return
    if (target && pressOnObject(this.tool) === 'select') return this.setTool('select')
    const hover = this.tool === 'arrow' ? this.hoverAnchors(scenePoint) : undefined
    const existing = this.tool === 'arrow' && !hover?.side ? this.arrowAt(scenePoint) : undefined
    if (existing) {
      this.setTool('select')
      this.canvas.setActiveObject(existing)
      this.canvas.requestRenderAll()
      return this.emit()
    }
    const start = hover?.side ? sidePoint(hover.frame, hover.side, ANCHOR_GAP) : { x: scenePoint.x, y: scenePoint.y }
    const spec = shapeFromDrag(this.tool, start, start, false, this.choice)
    this.drawingAttach = hover?.id
    this.drawingSide = hover?.side
    const object = this.addShape(spec, false)
    if (this.tool === 'arrow') object.set({ visible: false })
    this.drawing = { start, object }
  }

  private onPointerMove({ e, scenePoint }: TPointerEventInfo): void {
    if (this.tool === 'arrow') {
      const hover = this.hoverAnchors(scenePoint, this.drawing ? this.drawingAttach : undefined)
      const overArrow = !this.drawing && !hover?.side && this.arrowAt(scenePoint) !== undefined
      const cursor = overArrow ? 'pointer' : 'crosshair'
      if (this.canvas.defaultCursor !== cursor) {
        this.canvas.defaultCursor = cursor
        this.canvas.setCursor(cursor)
      }
    }
    if (this.plateDrag) return this.dragPlatePaint(scenePoint)
    if (this.cellDrag) return this.dragCells(scenePoint)
    if (this.lockedPress && distance(this.lockedPress, this.canvas.getViewportPoint(e)) >= DRAG_THRESHOLD_PX) {
      this.lockedPress = undefined
      this.tellLocked()
    }
    if (this.textDrag) return this.moveTextDrag(scenePoint)
    if (this.textSelecting) return this.moveTextSelecting(e)
    if (!this.drawing || this.tool === 'select' || this.tool === 'text') return
    if (this.tool === 'chart') {
      this.canvas.remove(this.drawing.object)
      this.drawing.object = this.placeChart(this.drawing.start, scenePoint, false)
      return
    }
    if (this.tool === 'table') {
      this.canvas.remove(this.drawing.object)
      this.drawing.object = this.placeTable(this.drawing.start, scenePoint, false)
      return
    }
    if (this.tool === 'arrow' && !this.drawing.object.visible && distance(this.drawing.start, scenePoint) * this.zoom < DRAG_THRESHOLD_PX) return
    this.canvas.remove(this.drawing.object)
    const hover = this.tool === 'arrow' ? this.anchorHover : undefined
    const free = hover?.side ? sidePoint(hover.frame, hover.side, ANCHOR_GAP) : scenePoint
    const to = (this.tool === 'arrow' || this.tool === 'line') && !hover?.side && !e.shiftKey && !e.ctrlKey && !e.metaKey ? straighten(this.drawing.start, free).point : free
    const preview = this.placeShape(shapeFromDrag(this.tool, this.drawing.start, to, e.shiftKey && !hover?.side, this.choice), false)
    this.drawing.object = preview
    if (preview instanceof Connector) {
      const startFrame = this.drawingAttach && this.drawingSide ? this.frameById(this.drawingAttach) : undefined
      const [from, tip] = preview.pagePoints()
      preview.set({
        attachStart: startFrame && this.drawingSide ? this.drawingAttach : undefined,
        attachStartSide: startFrame ? this.drawingSide : undefined,
        attachEnd: hover?.side ? hover.id : undefined,
        attachEndSide: hover?.side,
      })
      preview.setPagePoints(from, tip, {
        ...(startFrame && this.drawingSide && { start: sideNormal(startFrame, this.drawingSide) }),
        ...(hover?.side && { end: sideNormal(hover.frame, hover.side) }),
      })
    }
  }

  private onPointerUp({ scenePoint, target, isClick, e }: TPointerEventInfo & { isClick?: boolean }): void {
    this.lockedPress = undefined
    if (this.textDrag) return this.endTextDrag(scenePoint)
    if (this.textSelecting) return this.endTextSelecting()
    if (this.plateDrag) return this.endPlatePaint()
    if (this.tool === 'select' && isClick && target instanceof TableObject && isTouch(e) && this.tapCell(target, scenePoint, e.timeStamp)) return
    if (this.cellDrag) {
      if (this.cellDrag.again && isClick) {
        this.cellDrag.table.cellRange = undefined
        this.canvas.requestRenderAll()
      }
      this.cellDrag = undefined
      return this.emit()
    }
    // Browsers don't send a double click for taps reliably.
    if (this.tool === 'select' && isClick && target && !(target instanceof TableObject) && isTouch(e)) {
      const last = this.lastTap
      this.lastTap = { target, at: e.timeStamp }
      const text = asText(target)
      if (last?.target === target && e.timeStamp - last.at < DOUBLE_TAP_MS && isLocked(target)) this.tellLocked()
      if (last?.target === target && e.timeStamp - last.at < DOUBLE_TAP_MS && !isLocked(target)) {
        if (text && !text.isEditing && text.editable && !isShapeTextBox(text)) {
          this.lastTap = undefined
          return this.startTyping(text, e)
        }
        if (textShapeOf(target)) {
          this.lastTap = undefined
          this.pickedText = undefined
          return this.typeInShape(target, e)
        }
      }
    }
    // Fabric ended the typing on the press, so it starts again on the side that was clicked.
    const piePress = this.piePress
    this.piePress = undefined
    if (piePress && isClick) {
      changeTextSide(piePress.pie, piePress.side)
      return this.typeInShape(piePress.pie, e)
    }
    if (this.tool === 'select' && isClick && target && target === this.activeBeforeClick && !isLocked(target) && hitsBracketTextArea(target, scenePoint)) {
      this.pickedText = undefined
      const side = labelOf(target)?.text ? undefined : pieSideAt(target, scenePoint)
      if (side) changeTextSide(target, side)
      return this.typeInShape(target, e)
    }
    if (this.tool === 'select' && isClick) {
      const picked = target && target === this.activeBeforeClick && hitsLabel(target, scenePoint) ? target : undefined
      if (picked !== this.pickedText) {
        this.pickedText = picked
        this.canvas.requestRenderAll()
        this.emit()
      }
    }
    if (this.tool === 'select' && isClick && target instanceof TableObject && target === this.activeBeforeClick && !target.cellRange) {
      const cell = target.cellAtPoint(scenePoint)
      if (!cell) return
      target.cellRange = { r0: cell.r, c0: cell.c, r1: cell.r, c1: cell.c }
      this.canvas.requestRenderAll()
      return this.emit()
    }
    if (!this.drawing || this.tool === 'select' || this.tool === 'text') return
    const { start, object } = this.drawing
    this.drawing = undefined
    this.anchorHover = undefined
    if (this.tool === 'chart') {
      this.canvas.remove(object)
      const chart = this.placeChart(start, distance(start, scenePoint) * this.zoom < DRAG_THRESHOLD_PX ? start : scenePoint, true)
      this.setTool('select')
      this.canvas.setActiveObject(chart)
      this.emit()
      return
    }
    if (this.tool === 'table') {
      this.canvas.remove(object)
      const table = this.placeTable(start, distance(start, scenePoint) * this.zoom < DRAG_THRESHOLD_PX ? start : scenePoint, true)
      this.setTool('select')
      this.canvas.setActiveObject(table)
      this.emit()
      return
    }
    if (distance(start, scenePoint) * this.zoom < DRAG_THRESHOLD_PX) {
      this.canvas.remove(object)
      if (this.tool === 'arrow') {
        const id = this.drawingAttach ?? this.attachTargetAt(start)
        const picked = id ? this.canvas.getObjects().find((candidate) => idOf(candidate) === id) : undefined
        if (picked && !isLocked(picked)) {
          this.setTool('select')
          this.canvas.setActiveObject(picked)
          this.canvas.requestRenderAll()
          return this.emit()
        }
      }
      this.placeShape(shapeAt(this.tool, start.x, start.y, this.choice))
    } else {
      if (object instanceof Connector) {
        const end = this.anchorAt(scenePoint, this.drawingAttach)
        object.set({
          attachStart: this.drawingAttach,
          attachStartSide: this.drawingAttach ? this.drawingSide : undefined,
          attachEnd: end?.id,
          attachEndSide: end?.side,
        })
      }
      this.canvas.setActiveObject(object)
      this.commit()
    }
    this.setTool('select')
  }

  private onTextToolDown(e: TPointerEventInfo['e'], point: XY): void {
    const wasEditing = this.editingBeforeClick
    const existing = this.canvas.objectAt(point)
    if (wasEditing && existing !== wasEditing) {
      if (wasEditing.isEditing) wasEditing.exitEditing()
      if (existing && asText(existing)) {
        this.editingBeforeClick = undefined
        return this.onTextToolDown(e, point)
      }
      return this.finishTyping(true)
    }
    const pressed = existing && asText(existing)
    if (pressed && isLocked(existing)) return this.tellLocked()
    if (pressed) {
      this.canvas.setActiveObject(pressed)
      if (!pressed.isEditing) pressed.enterEditing()
      const anchor = pressed.getSelectionStartFromPointer(e)
      pressed.selectionStart = anchor
      pressed.selectionEnd = anchor
      this.textSelecting = { text: pressed, anchor }
      this.canvas.requestRenderAll()
      this.emit()
      return
    }
    const box = new Rect({ left: point.x, top: point.y, width: 0, height: 0, fill: 'rgba(37, 99, 235, 0.06)', stroke: '#2563eb', strokeWidth: 1, strokeDashArray: [4, 3], strokeUniform: true, selectable: false, evented: false, excludeFromExport: true })
    this.canvas.add(box)
    this.textDrag = { start: { x: point.x, y: point.y }, box }
  }

  private moveTextSelecting(e: TPointerEventInfo['e']): void {
    const { text, anchor } = this.textSelecting!
    const at = text.getSelectionStartFromPointer(e)
    if (Math.min(anchor, at) === text.selectionStart && Math.max(anchor, at) === text.selectionEnd) return
    text.selectionStart = Math.min(anchor, at)
    text.selectionEnd = Math.max(anchor, at)
    text._updateTextarea()
    this.canvas.requestRenderAll()
    this.emit()
  }

  private endTextSelecting(): void {
    const { text } = this.textSelecting!
    this.textSelecting = undefined
    setTimeout(() => {
      if (!text.isEditing) return
      text.hiddenTextarea?.focus()
      text._updateTextarea()
      this.emit()
    })
  }

  private moveTextDrag(point: XY): void {
    const { start, box } = this.textDrag!
    box.set({ left: Math.min(start.x, point.x), top: Math.min(start.y, point.y), width: Math.abs(point.x - start.x), height: Math.abs(point.y - start.y) })
    this.canvas.requestRenderAll()
  }

  private endTextDrag(point: XY): void {
    const { start, box } = this.textDrag!
    this.textDrag = undefined
    this.canvas.remove(box)
    const dragged = distance(start, point) * this.zoom >= DRAG_THRESHOLD_PX
    const spec = shapeAt('text', start.x, start.y)
    const text = asText(
      toFabric(dragged && spec.kind === 'text' ? { ...spec, left: Math.min(start.x, point.x), top: Math.min(start.y, point.y), text: 'Text', width: Math.max(Math.abs(point.x - start.x), 20) } : spec),
    )
    if (!text) return
    this.setTool('select')
    this.styledText(text)
    this.add(text)
    this.placingText = text
    // Start typing once Fabric has finished with the mouse release, or it takes the keyboard away again.
    setTimeout(() => {
      if (this.canvas.getActiveObject() !== text) return
      text.enterEditing()
      text.selectAll()
      this.freshText = text
      this.emit()
    })
  }

  private lightChartHandle(viewportPoint: Point, scenePoint: Point): void {
    const chart = this.activeChart()
    if (!chart) return
    const key = chart.findControl(viewportPoint)?.key
    const overChart = !key && chart.containsPoint(scenePoint)
    const handle = key?.startsWith(CHART_HANDLE) ? key : overChart ? ALL_HANDLES : undefined
    if (handle === chart.hoverHandle) return
    chart.hoverHandle = handle
    this.canvas.requestRenderAll()
  }

  private activeChart(): ChartObject | undefined {
    const active = this.canvas.getActiveObject()
    return active instanceof ChartObject ? active : undefined
  }

  private placeChart(start: XY, end: XY, commit: boolean): ChartObject {
    const dragged = distance(start, end) > 0
    const number = this.canvas.getObjects().filter((object) => object instanceof ChartObject).length + 1
    const emptyPage = !this.canvas.getObjects().some((object) => !object.excludeFromExport)
    const size = dragged ? { width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) } : chartSizeForPage(this.page, emptyPage)
    const data = createChart(this.chartChoice.kind, this.chartChoice.errorBars, size, `Chart ${number}`)
    const left = dragged ? Math.min(start.x, end.x) : (this.page.width - data.width) / 2
    const top = dragged ? Math.min(start.y, end.y) : (this.page.height - data.height) / 2
    const chart = new ChartObject({ chart: data, left, top })
    this.add(chart, false)
    if (!dragged) this.stepOffTaken([chart])
    if (commit) {
      this.canvas.setActiveObject(chart)
      this.commit()
    }
    return chart
  }

  hasPickedCells(): boolean {
    return this.pickedCells() !== undefined
  }

  copyCells(): string | undefined {
    const picked = this.pickedCells()
    return picked && cellsText(picked.table.table, picked.range)
  }

  cutCells(): string | undefined {
    const picked = this.pickedCells()
    if (!picked) return undefined
    const text = cellsText(picked.table.table, picked.range)
    picked.table.setTable(clearCells(picked.table.table, picked.range))
    this.canvas.requestRenderAll()
    this.commit()
    return text
  }

  pasteIntoCells(text: string): boolean {
    const picked = this.pickedCells()
    if (!picked || !text) return false
    const { table, range } = picked
    const block = parseCells(text) ?? [[text]]
    table.setTable(pasteCells(table.table, range.r0, range.c0, block))
    table.cellRange = fullRange(table.table, { r0: range.r0, c0: range.c0, r1: range.r0 + block.length - 1, c1: range.c0 + Math.max(...block.map((row) => row.length)) - 1 })
    this.canvas.requestRenderAll()
    this.commit()
    return true
  }

  private pickedCells(): { table: TableObject; range: CellRange } | undefined {
    const table = this.activeTable()
    return table?.cellRange && !this.cells.editing ? { table, range: table.cellRange } : undefined
  }

  private activeTable(): TableObject | undefined {
    const active = this.canvas.getActiveObject()
    return active instanceof TableObject ? active : undefined
  }

  private placeTable(start: XY, end: XY, commit: boolean): TableObject {
    const { rows, cols, layout, look } = this.tableChoice
    const dragged = start.x !== end.x || start.y !== end.y
    const asked = dragged ? { width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) } : { width: colWidthForPage(this.page.width, cols) * cols, height: 0 }
    const data = createTable(rows, cols, layout, look, asked)
    const size = tableSize(data)
    let left = dragged ? Math.min(start.x, end.x) : start.x - size.width / 2
    let top = dragged ? Math.min(start.y, end.y) : start.y - size.height / 2
    const taken = (x: number, y: number) => this.canvas.getObjects().some((object) => object instanceof TableObject && Math.abs(object.left - x) < 1 && Math.abs(object.top - y) < 1)
    while (!dragged && taken(left, top)) {
      left += PASTE_OFFSET_PX
      top += PASTE_OFFSET_PX
    }
    const table = new TableObject({ table: data, left, top })
    this.add(table, commit)
    return table
  }

  private pickCells(e: TPointerEventInfo['e'], point: XY, target: FabricObject | undefined): void {
    if (!(target instanceof TableObject)) return
    if ('button' in e && e.button > 0) return
    if (this.activeBeforeClick !== target) {
      target.cellRange = undefined
      return
    }
    const range = target.cellRange
    const cell = target.cellAtPoint(point)
    if (!range || !cell || this.canvas._currentTransform?.corner) return
    this.canvas._currentTransform = null
    const anchor = e.shiftKey ? { r: range.r0, c: range.c0 } : cell
    const picked = fullRange(target.table, { r0: anchor.r, c0: anchor.c, r1: cell.r, c1: cell.c })
    const again = !e.shiftKey && picked.r0 === range.r0 && picked.c0 === range.c0 && picked.r1 === range.r1 && picked.c1 === range.c1
    this.cellDrag = { table: target, anchor, again }
    target.cellRange = picked
    this.canvas.requestRenderAll()
    this.emit()
  }

  private dragCells(point: XY): void {
    const drag = this.cellDrag
    const cell = drag?.table.cellAtPoint(point)
    if (!drag || !cell) return
    drag.table.cellRange = fullRange(drag.table.table, { r0: drag.anchor.r, c0: drag.anchor.c, r1: cell.r, c1: cell.c })
    this.canvas.requestRenderAll()
  }

  tableKey(event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean | 'typing' {
    if (event.key === 'Escape' && this.chartPartNow()) {
      this.letGoOfChartPart()
      return true
    }
    if (event.key === 'Escape' && this.picked) {
      this.picked = undefined
      this.canvas.requestRenderAll()
      this.emit()
      return true
    }
    if (event.key === 'Escape' && this.plateDrag) {
      this.cancelPlatePaint()
      return true
    }
    if (event.key === 'Escape' && this.plateBrush) {
      this.setPlateBrush(undefined)
      return true
    }
    const table = this.activeTable()
    const range = table?.cellRange
    if (!table || !range || this.cells.editing || event.ctrlKey || event.metaKey || event.altKey) return false
    if (isLocked(table) && (event.key.length === 1 || ['Enter', 'F2', 'Delete', 'Backspace'].includes(event.key))) {
      this.tellLocked()
      return true
    }
    const t = table.table
    const first = { r: range.r0, c: range.c0 }
    const repaint = () => {
      this.canvas.requestRenderAll()
      this.emit()
    }
    if (event.key === 'Enter' || event.key === 'F2') {
      this.cells.start(table, first)
      repaint()
      return true
    }
    if (event.key.length === 1) {
      this.cells.start(table, first, true)
      repaint()
      return 'typing'
    }
    if (event.key === 'Escape') {
      table.cellRange = undefined
      repaint()
      return true
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      table.setTable(clearCells(t, range))
      this.canvas.requestRenderAll()
      this.commit()
      return true
    }
    const moves: Partial<Record<string, CellMove>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Tab: event.shiftKey ? 'previous' : 'next' }
    const move = moves[event.key]
    if (!move) return false
    if (event.shiftKey && move !== 'previous') {
      const to = moveCell(t, range.r1, range.c1, move)
      if (to) table.cellRange = fullRange(t, { ...range, r1: to.r, c1: to.c })
    } else {
      const to = moveCell(t, first.r, first.c, move)
      if (to) table.cellRange = fullRange(t, { r0: to.r, c0: to.c, r1: to.r, c1: to.c })
    }
    repaint()
    return true
  }

  private tapCell(table: TableObject, point: XY, at: number): boolean {
    const cell = table.cellAtPoint(point)
    const key = cell && `${cell.r},${cell.c}`
    const last = this.lastTap
    this.lastTap = { target: table, at, cell: key }
    if (!cell || last?.target !== table || last.cell !== key || at - last.at >= DOUBLE_TAP_MS) return false
    this.lastTap = undefined
    this.cellDrag = undefined
    if (isLocked(table)) this.tellLocked()
    else this.cells.start(table, cell)
    this.emit()
    return true
  }

  editCell(): void {
    const table = this.activeTable()
    const range = table?.cellRange
    if (!table || !range) return
    if (isLocked(table)) return this.tellLocked()
    this.cells.start(table, { r: range.r0, c: range.c0 })
    this.cells.holdFocus()
    this.emit()
  }

  private tableColors(table: TableObject): Pick<SelectionInfo, 'fill' | 'stroke' | 'strokeWidth'> {
    const range = table.cellRange ?? wholeTable(table.table)
    const fill = table.table.cells[range.r0]?.[range.c0]?.fill ?? table.table.cellFill ?? DEFAULT_CELL_FILL
    return { fill, stroke: table.table.lineColor, strokeWidth: table.table.lineWidth }
  }

  private arrowAt(point: XY): Connector | undefined {
    return this.canvas
      .getObjects()
      .toReversed()
      .find((object): object is Connector => object instanceof Connector && object.visible && !object.group && arrowHit(object, point, this.zoom))
  }

  private attachTargetAt(point: XY): string | undefined {
    const candidates = this.canvas
      .getObjects()
      .filter((object) => object.visible && !(object instanceof Connector) && idOf(object))
      .map((object) => ({ id: idOf(object)!, frame: frameOf(object) }))
    return attachTargetAt(point, candidates)
  }

  /** Fabric only uses a handle on an object that was already selected, and would otherwise move the whole arrow. */
  private selectArrowAtEnd(e: TPointerEvent): void {
    if (this.tool !== 'select' || e.shiftKey) return
    const point = this.canvas.getScenePoint(e)
    const arrow = this.canvas.objectAt(point)
    if (!(arrow instanceof Connector) || arrow === this.canvas.getActiveObject() || !arrow.hasControls) return
    if (arrow.endNear(point, END_HANDLE_SIZE_PX / 2 / this.zoom) === undefined) return
    this.canvas.setActiveObject(arrow)
  }

  private stickEnds(arrow: Connector): void {
    const [a, b] = arrow.pagePoints()
    if (!arrow.attachStart) {
      const at = this.attachmentAt(a)
      arrow.set({ attachStart: at?.id, attachStartSide: at?.side })
    }
    if (!arrow.attachEnd) {
      const at = this.attachmentAt(b)
      arrow.set({ attachEnd: at?.id, attachEndSide: at?.side })
    }
    if (arrow.attachStart && arrow.attachStart === arrow.attachEnd) arrow.set({ attachEnd: undefined, attachEndSide: undefined })
    this.lastEndSnap = undefined
  }

  private frameById(id: string): Frame | undefined {
    const object = this.canvas.getObjects().find((candidate) => idOf(candidate) === id)
    return object && frameOf(object)
  }

  private attachmentAt(point: XY): { id: string; side?: AnchorSide } | undefined {
    const snap = this.lastEndSnap
    if (snap?.hover?.side && Math.hypot(snap.point.x - point.x, snap.point.y - point.y) < 0.5) return snap.hover
    const id = this.attachTargetAt(point)
    return id ? { id } : undefined
  }

  private unstickDraggedArrows(): void {
    const moving = allObjects(this.canvas.getActiveObjects())
    const movingIds = new Set(moving.map(idOf))
    for (const arrow of moving.filter((object) => object instanceof Connector)) {
      if (arrow.attachStart && !movingIds.has(arrow.attachStart)) arrow.set({ attachStart: undefined, attachStartSide: undefined })
      if (arrow.attachEnd && !movingIds.has(arrow.attachEnd)) arrow.set({ attachEnd: undefined, attachEndSide: undefined })
    }
  }

  private followConnectors(): void {
    const gap = ANCHOR_GAP
    const byId = new Map(allObjects(this.canvas.getObjects()).flatMap((object) => (idOf(object) ? [[idOf(object)!, object] as const] : [])))
    for (const arrow of this.canvas.getObjects()) {
      if (!(arrow instanceof Connector) || arrow.group || (!arrow.attachStart && !arrow.attachEnd && !arrow.startDir && !arrow.endDir)) continue
      const frameFor = (id: string) => {
        const target = byId.get(id)
        return target?.visible ? frameOf(target) : undefined
      }
      const ends = arrow.ends()
      const normal = (end: ConnectorEnd): XY | null | undefined => {
        const frame = end.attach ? frameFor(end.attach) : undefined
        return frame ? (end.side ? sideNormal(frame, end.side) : null) : undefined
      }
      const [first, last] = [normal(ends[0]), normal(ends[1])]
      const turn = (arrow.angle * Math.PI) / 180
      const down = arrow.route === 'u-shape' ? (first ?? last ?? { x: -Math.sin(turn), y: Math.cos(turn) }) : undefined
      const [a, b] = followEnds(ends, frameFor, down, gap)
      arrow.setPagePoints(a, b, { ...(first !== undefined && { start: first }), ...(last !== undefined && { end: last }) })
    }
  }

  private commit(mergeKey?: string, placing = this.placingText?.isEditing === true): void {
    if (this.restoring) return
    let redrawn = false
    for (const object of allObjects(this.canvas.getObjects())) if (object !== this.shapeText.shape && redrawOutline(object)) redrawn = true
    if (redrawn) this.canvas.requestRenderAll()
    if (this.relabel()) this.canvas.requestRenderAll()
    if (this.syncCallouts()) this.canvas.requestRenderAll()
    if (this.syncAbstracts()) this.canvas.requestRenderAll()
    this.followConnectors()
    if (placing) this.history.amend(this.serialize())
    else this.history.push(this.serialize(), mergeKey)
    this.emit()
  }

  private async restore(state: string, asStart = false, select?: string[]): Promise<void> {
    this.picked = undefined
    this.chartPart = undefined
    this.cells.finish()
    this.shapeText.finish()
    this.iconText.finish()
    this.captionText.finish()
    this.chartLabel.finish(false)
    this.blockText.finish(false)
    const selected = select ?? this.canvas.getActiveObjects().flatMap((object) => layerProps(object).layerId ?? [])
    const table = this.activeTable()
    const pick = table?.cellRange && { id: layerProps(table).layerId, range: table.cellRange, data: table.table }
    if (this.plateBrush) this.brushToKeep = { plate: idOf(this.plateBrush.plate), id: this.plateBrush.id }
    this.cancelPlatePaint()
    this.restoring = true
    this.canvas.discardActiveObject()
    const { letters, ...saved } = parseAmerican(state) as { letters?: unknown } & Record<string, unknown>
    try {
      await this.canvas.loadFromJSON(saved, undefined, { signal: this.abort.signal })
    } catch (error) {
      if (this.abort.signal.aborted) return
      throw error
    }
    if (this.abort.signal.aborted) return
    this.lettersSet = readLetters(letters)
    this.lettersFallback = legacyLetters(saved)
    for (const object of allObjects(this.canvas.getObjects())) {
      ;(object as Own).figureId ??= newId()
      if ((object as IconWithMode).colorMode === LEGACY_CMYK) showBaseColors(object)
    }
    for (const object of this.canvas.getObjects()) {
      if (isLocked(object)) setLocked(object, true)
      applyShapeRules(object)
    }
    for (const object of this.canvas.getObjects()) this.calloutRules(object)
    for (const object of this.canvas.getObjects()) if (object instanceof PathwayBlock) this.placePathwayPlus(object)
    this.canvas.backgroundColor = '#ffffff'
    void this.refreshPictures()
    this.relabel()
    this.followConnectors()
    this.canvas.requestRenderAll()
    this.restoring = false
    if (asStart) this.history = new History(this.serialize())
    else this.reselect(selected)
    const again = this.activeTable()
    if (pick && again && layerProps(again).layerId === pick.id) {
      again.cellRange = pickAfterChange(pick.data, again.table, pick.range)
      this.canvas.requestRenderAll()
    }
    this.takeUpBrush()
    this.emit()
    void this.loadTextFonts()
  }

  private takeUpBrush(): void {
    const kept = this.brushToKeep
    this.brushToKeep = undefined
    const plate = this.onlyPlate()
    if (!kept || !plate || idOf(plate) !== kept.plate) return
    if (kept.id !== null && !plate.plate.conditions.some((condition) => condition.id === kept.id)) return
    this.setPlateBrush(kept.id)
  }

  private reselect(layerIds: string[]): void {
    const objects = this.canvas.getObjects().filter((object) => layerIds.includes(layerProps(object).layerId ?? ''))
    if (objects.length === 1 && objects[0]) this.canvas.setActiveObject(objects[0])
    else if (objects.length > 1) this.canvas.setActiveObject(new ActiveSelection(objects, { canvas: this.canvas }))
  }

  private state(): CanvasState {
    const layers = this.layers()
    const selectedLayerIds = this.canvas.getActiveObjects().flatMap((object) => layerProps(object).layerId ?? [])
    const last = this.lastState
    this.lastState = {
      selection: this.selectionInfo(),
      layers: last && sameLayers(last.layers, layers) ? last.layers : layers,
      selectedLayerIds: last && sameIds(last.selectedLayerIds, selectedLayerIds) ? last.selectedLayerIds : selectedLayerIds,
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      undoAt: this.history.undoAt,
      redoAt: this.history.redoAt,
      zoom: this.zoom,
      tool: this.tool,
      transforming: this.transforming,
      newText: this.newTextStyle(),
      nextShapeText: this.nextShapeText(),
      drawChoice: this.choice,
    }
    return this.lastState
  }

  private partBoxOf(chart: ChartObject): Box | undefined {
    const role = this.chartPartNow()
    return role && chart.partBox(role)
  }

  private selectionInfo(): SelectionInfo | null {
    const { active, targets: objects } = this.selected()
    if (!active) return null
    const typing = this.shapeText.shape === active ? this.selectedText() : undefined
    const first = objects[0] ?? active
    const typed = typing ?? asText(first)
    const comparison = objects.length === 1 ? this.comparisonOf(first) : undefined
    const kind: SelectionInfo['kind'] =
      objects.length > 1
        ? 'multiple'
        : first instanceof FigureGroup
          ? 'group'
          : first instanceof Line || first instanceof Connector
            ? 'line'
            : first instanceof IText
              ? 'text'
              : first instanceof TableObject
                ? 'table'
              : first instanceof ChartObject
                ? 'chart'
              : first instanceof PanelBlock
                ? 'panel'
              : first instanceof IconSpace
                ? 'space'
              : first instanceof ContentSpace
                ? 'chart-space'
              : first instanceof SequenceBlock
                ? 'sequence'
              : first instanceof TimelineBlock
                ? 'timeline'
              : first instanceof WellPlate
                ? 'plate'
              : first instanceof LegendBlock
                ? 'legend'
              : first instanceof ScaleBar
                ? 'scalebar'
              : first instanceof Picture
                ? 'picture'
              : isCallout(first)
                ? 'callout'
              : isIcon(first) || first instanceof IconCard
                ? 'icon'
                : 'shape'
    const several = kind === 'group' || kind === 'multiple'
    const paintable = several ? paintableParts(objects) : []
    const painted = paintable[0] ?? paintedParts(objects)[0] ?? first
    const fills = several ? new Set(paintable.flatMap((part) => this.fillOf(part) ?? [])) : undefined
    const outlines = fills ? paintable.flatMap((part) => this.outlineOf(part) ?? []) : []
    const outline = outlines.at(0)
    const strokeMixed = new Set(outlines.map((each) => each.stroke)).size > 1
    const strokeWidthMixed = new Set(outlines.map((each) => each.width)).size > 1
    const held = new Set(objects.map(idOf))
    const roots = objects.filter((object) => !held.has(panelIdOf(object)))
    const loneBlock = kind === 'multiple' && roots.length === 1 && roots.every(isBlock)
    const pickedIcon = this.pickedIn(first)
    const severalIcons = first instanceof IconCard && cardIcons(first).length > 1
    const icon = pickedIcon ?? iconOf(first) ?? first
    const oneIcon = objects.length === 1 && (!severalIcons || pickedIcon !== undefined)
    return {
      kind,
      name: objects.length > 1 ? tc('names.objects', { count: objects.length }) : objectName(first),
      count: objects.length,
      blockSteps: this.blockSteps(objects).size,
      hasGroup: objects.some((object) => object instanceof FigureGroup),
      locked: objects.every(isLocked),
      bounds: active.getBoundingRect(),
      fill: kind === 'icon' ? iconMainColor(baseIconColors(icon), iconIdOf(icon)) : fills ? (fills.size === 1 ? [...fills][0] : undefined) : color(painted.fill),
      ...(fills && { fillMixed: fills.size > 1 }),
      ...(several && paintable.length === 0 && { noPaint: true }),
      ...(loneBlock && { loneBlock: true }),
      ...(kind === 'icon' && { colorMode: colorModeOf(icon) }),
      ...(kind === 'icon' && oneIcon && { slot: slotInfo(icon) ?? null }),
      ...(kind === 'icon' && oneIcon && typeof (icon as FabricObject & { iconId?: unknown }).iconId === 'string' && { iconId: (icon as FabricObject & { iconId: string }).iconId }),
      ...(kind === 'icon' && objects.length === 1 && isHeldIcon(first) && { heldIcon: true }),
      ...(kind === 'icon' && objects.length === 1 && severalIcons && { framedIcons: cardIcons(first).length, ...(pickedIcon && { iconPicked: true }) }),
      ...(kind === 'icon' && objects.length === 1 && { frame: first instanceof IconCard && !isBareHolder(cardFrameOf(first), first.cardCaption ?? '') ? { ...cardFrameOf(first), captionText: first.cardCaption ?? '', captionStyle: captionStyle(first) } : null }),
      stroke: strokeMixed ? undefined : outline ? outline.stroke : color(painted.stroke),
      strokeWidth: outline ? outline.width : painted.strokeWidth,
      ...(fills && { strokeMixed, strokeWidthMixed }),
      ...(kind === 'multiple' && { opacityMixed: new Set(objects.map((object) => object.opacity)).size > 1 }),
      text: typing ? this.drawnTextStyle(typing) : kind === 'text' ? textStyleOf(first) : kind === 'shape' ? (labelStyleOf(first) ?? this.emptyLabelStyle(first)) : undefined,
      textRange: typed !== undefined && typed.isEditing && typed.selectionStart !== typed.selectionEnd && !this.isFreshPlaceholder(typed),
      ...(typing && { typingInShape: true }),
      ...(this.textPickedIn() === first && { textPicked: true }),
      opacity: first.opacity,
      left: active.left,
      top: active.top,
      width: active instanceof PanelBlock || active instanceof IconSpace || active instanceof SequenceBlock ? plainBox(active).width : active.width * active.scaleX,
      height: active instanceof PanelBlock || active instanceof IconSpace || active instanceof SequenceBlock ? plainBox(active).height : active.height * active.scaleY,
      ...(kind === 'chart' && first instanceof ChartObject && { chart: first.chart }),
      ...(kind === 'chart' && objects.length === 1 && this.chartPartNow() && { chartPart: this.chartPartNow() }),
      ...(kind === 'chart' && objects.length === 1 && first instanceof ChartObject && this.chartPartNow() && this.partBoxOf(first) && { chartPartBounds: this.partBoxOf(first) }),
      ...(kind === 'shape' && textShapeOf(first) && !OUTSIDE_TEXT.has(kindOf(first) ?? 'rectangle') && { textFit: textFitOf(first) }),
      ...(kind === 'shape' && kindOf(first) !== undefined && { shapeKind: kindOf(first) }),
      ...(kind === 'shape' && kindOf(first) === 'pie' && { textSide: textSideOf(first) }),
      ...(kind === 'shape' && cornerRadiusOf(first) !== undefined && { cornerRadius: cornerRadiusOf(first) }),
      ...(kind === 'table' && first instanceof TableObject && { ...this.tableColors(first), table: tableInfo(first) }),
      ...(kind === 'line' && first instanceof Line && { plainLine: lineLook(first) }),
      ...(kind === 'line' && first instanceof Connector && { arrowLook: first.look, arrowBend: first.effectiveBend, arrowStyle: { outline: first.outline, outlineWidth: first.outlineWidth ?? 0 } }),
      ...(kind === 'panel' && first instanceof PanelBlock && { panel: { ...settingsOf(first), contents: this.panelContents(first) } }),
      ...(first instanceof PanelBlock && objects.length === 1 && { letters: this.lettersState() }),
      ...(first instanceof GridBlock && objects.length === 1 && { grid: { ...gridSettingsOf(first), cells: this.panelContents(first).length, filled: filledCells(first, this.canvas.getObjects()) } }),
      ...(kind === 'sequence' && first instanceof SequenceBlock && { sequence: { ...sequenceSettingsOf(first), steps: this.stepsOf(first).length } }),
      ...(kind === 'sequence' && first instanceof PathwayBlock && { pathway: pathwaySettingsOf(first) }),
      ...(kind === 'callout' && { callout: this.calloutInfo(first) }),
      ...(kind === 'timeline' && first instanceof TimelineBlock && { timeline: timelineSettingsOf(first) }),
      ...(comparison && { comparison: this.comparisonInfo(comparison) }),
      ...(objects.length === 1 && first instanceof AbstractBlock && { abstract: abstractSettingsOf(first) }),
      ...(kind === 'plate' && first instanceof WellPlate && { plate: { ...first.plate, map: wellsOnPlate(first.plate), brush: this.plateBrush?.plate === first ? this.plateBrush.id : undefined } }),
      ...(kind === 'legend' && first instanceof LegendBlock && { legend: first.legend }),
      ...(kind === 'scalebar' && first instanceof ScaleBar && { scaleBar: first.scaleBar }),
      ...(kind === 'picture' && first instanceof Picture && { cornerRadius: first.roundness(), picture: pictureInfo(first), ...(this.crop?.picture === first && { cropping: true as const }) }),
      ...(kind === 'multiple' && { canMakeRow: this.rowCandidates().length >= 2 }),
      ...(kind === 'multiple' && objects.every(isLooseIcon) && { canFrameTogether: true }),
      ...(kind === 'multiple' && this.framesInfo(objects)),
    }
  }

  private framesInfo(objects: readonly FabricObject[]): { frames: FramesInfo } | undefined {
    const cards = objects.filter((object): object is IconCard => object instanceof IconCard && cardFrameOf(object).holder === undefined)
    if (cards.length !== objects.length || cards.length < 2) return undefined
    const shared = <T>(read: (card: IconCard) => T): T | undefined => {
      const values = cards.map(read)
      const first = values.at(0)
      return values.every((value) => value === first) ? first : undefined
    }
    const look = (card: IconCard) => captionStyle(card)
    return {
      frames: {
        count: cards.length,
        style: shared((card) => cardFrameOf(card).style),
        fill: shared((card) => cardFrameOf(card).fill),
        outline: shared((card) => cardFrameOf(card).outline),
        corners: shared((card) => (cardFrameOf(card).shape === 'square' ? 0 : cardFrameOf(card).corners)),
        padding: shared((card) => cardFrameOf(card).padding),
        font: shared((card) => look(card).font),
        size: shared((card) => look(card).size),
      },
    }
  }

  private fillOf(object: FabricObject): string | undefined {
    const icon = iconOf(object)
    if (icon) {
      const main = iconMainColor(baseIconColors(icon), iconIdOf(icon))
      return main === undefined ? undefined : (toHex(main) ?? main)
    }
    if (object instanceof TableObject) {
      const fill = this.tableColors(object).fill
      return fill ? (toHex(fill) ?? fill) : ''
    }
    if (object instanceof Group || object instanceof ChartObject || object instanceof WellPlate || object instanceof LegendBlock || object instanceof ScaleBar || isOpen(object)) return undefined
    return typeof object.fill === 'string' ? (toHex(object.fill) ?? '') : undefined
  }

  private outlineOf(object: FabricObject): { stroke: string; width: number } | undefined {
    if (iconsOf(object).length > 0 || object instanceof IText) return undefined
    if (object instanceof TableObject) {
      const { stroke, strokeWidth } = this.tableColors(object)
      return { stroke: color(stroke) ?? '', width: strokeWidth ?? 0 }
    }
    if ((object instanceof Group && !(object instanceof Connector)) || object instanceof ChartObject || object instanceof WellPlate || object instanceof LegendBlock || object instanceof ScaleBar) return undefined
    const stroke = color(object.stroke) ?? ''
    return { stroke: toHex(stroke) ?? stroke, width: object.strokeWidth }
  }

  private panelContents(panel: PanelBlock): PanelContent[] {
    return contentsOf(panel, this.canvas.getObjects())
      .filter((object) => !isShapeTextBox(object))
      .reverse()
      .map((object) => ({ id: layerProps(object).layerId ?? '', name: objectName(object), kind: layerKind(object) }))
  }

  private emitSoon(): void {
    this.emitFrame ??= requestAnimationFrame(() => {
      this.emitFrame = undefined
      this.emit()
    })
  }

  private emit(): void {
    if (this.restoring) return
    if (this.emitFrame !== undefined) cancelAnimationFrame(this.emitFrame)
    this.emitFrame = undefined
    const state = this.state()
    for (const listener of this.listeners) listener(state)
  }
}

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, index) => id === b[index])

function pictureInfo(picture: Picture): PictureInfo {
  const scale = picture.getObjectScaling()
  return {
    uploadId: picture.uploadId,
    uploadType: picture.uploadType,
    naturalWidth: picture.naturalWidth,
    naturalHeight: picture.naturalHeight,
    cropped: picture.hasCrop(),
    missing: !picture.hasPicture,
    maxCorner: maxCorner({ width: picture.width * scale.x, height: picture.height * scale.y }),
  }
}

function sameLayers(a: readonly LayerItem[], b: readonly LayerItem[]): boolean {
  return (
    a.length === b.length &&
    a.every((row, index) => {
      const other = b[index]
      return (
        other !== undefined &&
        row.id === other.id &&
        row.name === other.name &&
        row.kind === other.kind &&
        row.hidden === other.hidden &&
        row.locked === other.locked &&
        (row.children === undefined ? other.children === undefined : other.children !== undefined && sameLayers(row.children, other.children))
      )
    })
  )
}

function pickCellForMenu(table: TableObject, point: XY): void {
  const cell = table.cellAtPoint(point)
  if (!cell) return
  const range = table.cellRange
  if (range && cell.r >= range.r0 && cell.r <= range.r1 && cell.c >= range.c0 && cell.c <= range.c1) return
  table.cellRange = { r0: cell.r, c0: cell.c, r1: cell.r, c1: cell.c }
}

function tableInfo(object: TableObject): TableInfo {
  const t = object.table
  const range = object.cellRange
  const first = shownCell(t, range)
  const picked = range && cellTextStyle(t, range.r0, range.c0)
  return {
    look: t.look,
    layout: layoutOf(t),
    borders: t.borders,
    header: t.header,
    fontSize: picked?.size ?? t.fontSize,
    textColor: picked?.color ?? t.textColor,
    fontFamily: t.fontFamily ?? DEFAULT_FONT.name,
    align: first?.align ?? 'left',
    bold: first?.bold ?? false,
    colWidth: t.colWidths.at(range?.c0 ?? 0) ?? 0,
    rowHeight: rowHeightsOf(t).at(range?.r0 ?? 0) ?? 0,
    picked: range !== undefined,
    canMerge: range !== undefined && (range.r0 !== range.r1 || range.c0 !== range.c1),
    canUnmerge: hasMerge(t, range ?? wholeTable(t)),
  }
}

function paintTable(object: TableObject, paint: Pick<StyleChange, 'fill' | 'stroke' | 'strokeWidth'>): void {
  let t = object.table
  const range: CellRange = object.cellRange ?? wholeTable(t)
  if (paint.fill !== undefined) t = styleCells(t, range, { fill: paint.fill })
  if (paint.stroke !== undefined) t = { ...t, lineColor: paint.stroke }
  if (paint.strokeWidth !== undefined) t = { ...t, lineWidth: paint.strokeWidth }
  if (t !== object.table) object.setTable(t)
}

/** The object as a text box, if it is one (Fabric's `instanceof` loses the text's types). */
const asText = (object: FabricObject): IText | undefined => (object instanceof IText ? (object as IText) : undefined)

const labelStyleOf = (object: FabricObject): TextStyle | undefined => {
  const text = labelText(object)
  if (!text) return undefined
  const style = readTextStyle(text)
  return { ...style, size: Math.round(style.size * labelScale(object) * 100) / 100 }
}

const textStyleOf = (object: FabricObject): TextStyle | undefined => {
  const text = asText(object)
  return text && readTextStyle(text)
}

const toFabricText = ({ left, top, fontSize, fill }: { left?: number; top?: number; fontSize?: number; fill?: string }) => ({
  left,
  top,
  fontSize: fontSize ?? 16,
  fill: fill ?? '#1f2937',
  fontFamily: fontStack(DEFAULT_FONT),
})

function withExtras(object: FabricObject, { opacity, textFit, textSide }: { opacity?: number; textFit?: TextFit; textSide?: TextSide }): FabricObject {
  if (textSide && kindOf(object) === 'pie') Object.assign(object, { textSide })
  if (opacity !== undefined && opacity !== 1) object.set({ opacity })
  if (textFit && textFit !== DEFAULT_TEXT_FIT && textShapeOf(object)) Object.assign(object, { textFit })
  return object
}

function toFabric(spec: ShapeSpec): FabricObject {
  switch (spec.kind) {
    case 'rectangle': {
      const { left, top, width, height, fill, stroke, strokeWidth } = spec
      if (spec.cornerRadius) return toFabric({ ...spec, kind: 'path', shape: 'rectangle' })
      return withExtras(new Rect({ left, top, width, height, fill, stroke, strokeWidth }), spec)
    }
    case 'ellipse': {
      const { left, top, rx, ry, fill, stroke, strokeWidth } = spec
      return withExtras(new Ellipse({ left, top, rx, ry, fill, stroke, strokeWidth }), spec)
    }
    case 'line': {
      const { points, stroke, strokeWidth } = spec
      return new Line(points, { stroke, strokeWidth, strokeLineCap: 'round' })
    }
    case 'arrow': {
      const [x1, y1, x2, y2] = spec.points
      return Connector.between({ x: x1, y: y1 }, { x: x2, y: y2 }, spec.look, { stroke: spec.stroke, strokeWidth: spec.strokeWidth })
    }
    case 'path': {
      const { shape, left, top, fill, stroke, strokeWidth } = spec
      const [width, height] = shape === 'circle' ? [Math.max(spec.width, spec.height), Math.max(spec.width, spec.height)] : [spec.width, spec.height]
      const open = OPEN_SHAPES.has(shape)
      const cornerRadius = CORNER_SHAPES.has(shape) ? (spec.cornerRadius ?? defaultCornerRadius(shape, width, height)) : undefined
      const drawn = open ? { d: shapePath(shape, width, height), scaleX: 1, scaleY: 1 } : outline(shape, width, height, cornerRadius)
      const path = new Path(drawn.d, { left, top, scaleX: drawn.scaleX, scaleY: drawn.scaleY, fill: open ? null : fill, stroke, strokeWidth, strokeLineCap: 'round', strokeLineJoin: 'round' })
      return withExtras(Object.assign(path, { shapeKind: shape }, cornerRadius !== undefined && { cornerRadius }), spec)
    }
    case 'text': {
      const { text, ...props } = spec
      return props.width === undefined ? new IText(text, toFabricText(props)) : new Textbox(text, { ...toFabricText(props), width: props.width })
    }
  }
}

function giveNewIds(objects: readonly FabricObject[]): void {
  const all = allObjects(objects)
  const renamed = new Map<string, string>()
  for (const object of all) {
    const id = newId()
    const old = idOf(object)
    if (old) renamed.set(old, id)
    ;(object as Own).figureId = id
  }
  for (const object of all) {
    const panel = panelIdOf(object)
    if (panel && renamed.has(panel)) setPanelId(object, renamed.get(panel))
  }
  for (const arrow of all.filter((object) => object instanceof Connector)) {
    const [start, end] = [arrow.attachStart && renamed.get(arrow.attachStart), arrow.attachEnd && renamed.get(arrow.attachEnd)]
    arrow.set({
      attachStart: start,
      attachEnd: end,
      attachStartSide: start ? arrow.attachStartSide : undefined,
      attachEndSide: end ? arrow.attachEndSide : undefined,
    })
  }
}

const isLocked = (object: FabricObject) => (object as FabricObject & { locked?: boolean }).locked === true

function setLocked(object: FabricObject, locked: boolean): void {
  object.set({
    locked,
    lockMovementX: locked,
    lockMovementY: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    lockRotation: locked,
    hasControls: !locked,
  })
}
