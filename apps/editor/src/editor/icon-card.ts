import { tFor } from '@biofigure-lab/i18n'
import { Group, IText, Path, Point, Rect, classRegistry, type FabricObject } from 'fabric'

import { toHex } from './color'
import { DEFAULT_FONT, fontStack } from './fonts'
import { iconById } from './icon-library'
import { applyRuns, clipRuns, type ScriptRun } from './script-text'
import { applyTextStyle, readTextStyle, type TextStyle } from './text-style'

const tc = tFor('canvas')

export type FrameStyle = 'tile' | 'outlined' | 'circle' | 'chip' | 'header'
export type FrameShape = 'rounded' | 'square' | 'circle' | 'pill'
export type CaptionPlace = 'none' | 'below' | 'inside' | 'beside'

export type FrameSettings = {
  style: FrameStyle
  shape: FrameShape
  fill: string | null
  outline: string | null
  padding: number
  corners: number
  caption: CaptionPlace
  header: boolean
  text?: string
  holder?: { width: number; height: number }
  gap?: number
  direction?: 'across' | 'down'
}

export const DEFAULT_ICON_GAP = 12

export const gapOf = (settings: FrameSettings): number => Math.max(0, settings.gap ?? DEFAULT_ICON_GAP)
export const directionOf = (settings: FrameSettings): 'across' | 'down' => settings.direction ?? 'across'

export function holderSettings(holder: { width: number; height: number }): FrameSettings {
  return { style: DEFAULT_FRAME_STYLE, shape: 'rounded', fill: null, outline: null, padding: 0, corners: 8, caption: 'none', header: false, holder }
}

export function isBareHolder(settings: FrameSettings, caption: string): boolean {
  return settings.holder !== undefined && !settings.fill && !settings.outline && !settings.header && (settings.caption === 'none' || !caption.trim())
}

export function fittingSize(room: { width: number; height: number }, icon: { width: number; height: number }): number {
  const aspect = icon.width > 0 && icon.height > 0 ? icon.width / icon.height : 1
  return Math.min((room.width * 0.82) / Math.sqrt(aspect), room.height * 0.82 * Math.sqrt(aspect))
}

function fitInto(icon: Group, holder: { width: number; height: number }): void {
  const area = icon.width * icon.height
  const size = fittingSize(holder, icon)
  const scale = area > 0 ? size / Math.sqrt(area) : size / Math.max(icon.width, icon.height, 1)
  icon.set({ scaleX: scale * Math.sign(icon.scaleX || 1), scaleY: scale * Math.sign(icon.scaleY || 1) })
}

export const FRAME_STYLES: readonly { id: FrameStyle; name: string }[] = [
  { id: 'tile', get name() { return tc('frameStyles.tile') } },
  { id: 'outlined', get name() { return tc('frameStyles.outlined') } },
  { id: 'circle', get name() { return tc('frameStyles.circle') } },
  { id: 'chip', get name() { return tc('frameStyles.chip') } },
  { id: 'header', get name() { return tc('frameStyles.header') } },
]

export const DEFAULT_FRAME_STYLE: FrameStyle = 'tile'

export function tint(color: string, share = 0.15): string {
  const value = toHex(color)?.slice(1)
  if (!value) return '#eef2f6'
  const channel = (i: number) => Math.round(255 - (255 - parseInt(value.slice(i, i + 2), 16)) * share)
  return `#${[0, 2, 4].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`
}

function shade(color: string): string {
  const value = toHex(color) ?? '#ffffff'
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(value.slice(i, i + 2), 16) * 0.88).toString(16).padStart(2, '0')).join('')}`
}

export function styleSettings(style: FrameStyle, main: string): FrameSettings {
  const color = toHex(main) ?? main
  const pale = tint(color)
  switch (style) {
    case 'tile':
      return { style, shape: 'rounded', fill: pale, outline: null, padding: 12, corners: 12, caption: 'inside', header: false }
    case 'outlined':
      return { style, shape: 'rounded', fill: '#ffffff', outline: color, padding: 10, corners: 8, caption: 'below', header: false }
    case 'circle':
      return { style, shape: 'circle', fill: pale, outline: null, padding: 10, corners: 0, caption: 'below', header: false }
    case 'chip':
      return { style, shape: 'pill', fill: '#ffffff', outline: color, padding: 6, corners: 0, caption: 'beside', header: false }
    case 'header':
      return { style, shape: 'rounded', fill: '#ffffff', outline: color, padding: 10, corners: 8, caption: 'inside', header: true }
  }
}

type Size = { width: number; height: number }
export type Box = { x: number; y: number; width: number; height: number }

export type CardLayout = {
  width: number
  height: number
  frame: Box
  header?: Box
  icon: { x: number; y: number }
  caption?: { x: number; y: number }
}

export const CAPTION_GAP = 4
export const CAPTION_SIZE = 12
const CAPTION_COLOR = '#20242a'
const HEADER_PAD_Y = 4
const HEADER_PAD_X = 8
const OUTLINE_WIDTH = 1.5

/**
 * Lay a card out around an icon of the given size. `caption` is the measured
 * caption, or undefined for none (an empty caption shows nothing).
 */
export function cardLayout(icon: Size, caption: Size | undefined, settings: FrameSettings): CardLayout {
  const p = Math.max(0, settings.padding)
  const place = caption ? (settings.header ? 'header' : settings.caption) : 'none'
  const cap = caption ?? { width: 0, height: 0 }

  if (place === 'header') {
    const strip = cap.height + 2 * HEADER_PAD_Y
    const width = Math.max(icon.width + 2 * p, cap.width + 2 * HEADER_PAD_X)
    const height = strip + icon.height + 2 * p
    return {
      width,
      height,
      frame: { x: 0, y: 0, width, height },
      header: { x: 0, y: 0, width, height: strip },
      icon: { x: width / 2, y: strip + p + icon.height / 2 },
      caption: { x: width / 2, y: strip / 2 },
    }
  }

  const beside = place === 'beside'
  const inside = place === 'inside'
  const content: Size = beside
    ? { width: icon.width + CAPTION_GAP * 2 + cap.width, height: Math.max(icon.height, cap.height) }
    : inside
      ? { width: Math.max(icon.width, cap.width), height: icon.height + CAPTION_GAP + cap.height }
      : icon

  let frame: Size
  if (settings.shape === 'circle') {
    const side = Math.max(content.width, content.height) + 2 * p
    frame = { width: side, height: side }
  } else if (settings.shape === 'pill') {
    const height = content.height + 2 * p
    frame = { width: content.width + 2 * p + height * 0.3, height }
  } else {
    frame = { width: content.width + 2 * p, height: content.height + 2 * p }
  }
  if (settings.holder) frame = { width: Math.max(frame.width, settings.holder.width), height: Math.max(frame.height, settings.holder.height) }

  const below = place === 'below'
  const width = below ? Math.max(frame.width, cap.width) : frame.width
  const height = below ? frame.height + CAPTION_GAP + cap.height : frame.height
  const fx = (width - frame.width) / 2
  const left = fx + (frame.width - content.width) / 2
  const top = (frame.height - content.height) / 2

  const iconAt = beside
    ? { x: left + icon.width / 2, y: frame.height / 2 }
    : inside
      ? { x: width / 2, y: top + icon.height / 2 }
      : { x: width / 2, y: frame.height / 2 }
  const captionAt = beside
    ? { x: left + icon.width + CAPTION_GAP * 2 + cap.width / 2, y: frame.height / 2 }
    : inside
      ? { x: width / 2, y: top + icon.height + CAPTION_GAP + cap.height / 2 }
      : below
        ? { x: width / 2, y: frame.height + CAPTION_GAP + cap.height / 2 }
        : undefined

  return { width, height, frame: { x: fx, y: 0, ...frame }, icon: iconAt, ...(captionAt && { caption: captionAt }) }
}

type CardProps = { cardFrame?: FrameSettings; cardCaption?: string; cardCaptionStyles?: ScriptRun[]; cardText?: Partial<TextStyle> }

export type CaptionText = { text: string; runs?: ScriptRun[] }

export class IconCard extends Group {
  static type = 'IconCard'
  declare cardFrame?: FrameSettings
  declare cardCaption?: string
  declare cardCaptionStyles?: ScriptRun[]
  declare cardText?: Partial<TextStyle>
}
classRegistry.setClass(IconCard)

export const CARD_PROPERTIES = ['cardFrame', 'cardCaption', 'cardCaptionStyles', 'cardText'] as const

export const captionOf = (card: IconCard): CaptionText => ({ text: card.cardCaption ?? '', runs: card.cardCaptionStyles })

export function cardIcons(card: IconCard): Group[] {
  return card.getObjects().filter((part): part is Group => part instanceof Group)
}

export function cardIcon(card: IconCard): Group | undefined {
  return cardIcons(card).at(0)
}

export function frameOf(card: IconCard): FrameSettings {
  return card.cardFrame ?? styleSettings(DEFAULT_FRAME_STYLE, '#0072b2')
}

const HANDED_OVER = ['figureId', 'layerId', 'locked', 'name'] as const

function handOver(from: FabricObject, to: FabricObject): void {
  for (const prop of HANDED_OVER) {
    const value = (from as unknown as Record<string, unknown>)[prop]
    if (value !== undefined) Object.assign(to, { [prop]: value })
    delete (from as unknown as Record<string, unknown>)[prop]
  }
}

function makeCaption(text: string, color: string, look: Partial<TextStyle> = {}, runs?: readonly ScriptRun[]): IText {
  const caption = new IText(text, {
    fontFamily: fontStack(DEFAULT_FONT),
    fontSize: CAPTION_SIZE,
    fontWeight: 500,
    fill: color,
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    editable: false,
  })
  if (Object.keys(look).length > 0) applyTextStyle(caption, look)
  if (runs?.length) applyRuns(caption, runs)
  return caption
}

export function captionStyle(card: IconCard): TextStyle {
  const settings = frameOf(card)
  const caption = cardCaptionText(card) ?? makeCaption('Aa', captionColor(settings), card.cardText)
  return readTextStyle(caption)
}

export function cardCaptionText(card: IconCard): IText | undefined {
  return card.getObjects().find((part): part is IText => part instanceof IText)
}

const stripColor = (settings: FrameSettings): string => settings.outline ?? shade(settings.fill ?? '#ffffff')

function luminance(color: string): number | undefined {
  const value = toHex(color)?.slice(1)
  if (!value) return undefined
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(value.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function whiteReads(color: string): boolean {
  const light = luminance(color)
  return light === undefined || 1.05 / (light + 0.05) >= (light + 0.05) / 0.05
}

function captionColor(settings: FrameSettings): string {
  const onColor = (background: string) => (whiteReads(background) ? '#ffffff' : CAPTION_COLOR)
  if (settings.header) return onColor(stripColor(settings))
  if (settings.caption !== 'below' && settings.fill) return settings.text ?? onColor(settings.fill)
  const light = settings.text ? luminance(settings.text) : undefined
  return settings.text && light !== undefined && 1.05 / (light + 0.05) >= 4.5 ? settings.text : CAPTION_COLOR
}

function topRounded(box: Box, radius: number): string {
  const r = Math.min(radius, box.height, box.width / 2)
  const { x, y, width: w, height: h } = box
  return `M ${x} ${y + h} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h} Z`
}

const ICON_GRID = 128

function layoutBox(icon: Group, settings: FrameSettings): { width: number; height: number; dx: number; dy: number } {
  const { iconId, iconOrigin } = icon as Group & { iconId?: string; iconOrigin?: { x: number; y: number } }
  if (settings.holder || !iconOrigin || !iconId || !iconById(iconId)) return { width: icon.getScaledWidth(), height: icon.getScaledHeight(), dx: 0, dy: 0 }
  const scaleX = icon.scaleX * (icon.flipX ? -1 : 1)
  const scaleY = icon.scaleY * (icon.flipY ? -1 : 1)
  return {
    width: ICON_GRID * Math.abs(scaleX),
    height: ICON_GRID * Math.abs(scaleY),
    dx: (ICON_GRID / 2 - iconOrigin.x) * scaleX,
    dy: (ICON_GRID / 2 - iconOrigin.y) * scaleY,
  }
}

function lineUp<T extends { box: Size }>(items: readonly T[], settings: FrameSettings): { size: Size; placed: (T & { x: number; y: number })[] } {
  const across = directionOf(settings) === 'across'
  const gap = gapOf(settings)
  const sum = (side: 'width' | 'height') => items.reduce((total, item) => total + item.box[side], 0) + gap * Math.max(0, items.length - 1)
  const most = (side: 'width' | 'height') => items.reduce((top, item) => Math.max(top, item.box[side]), 0)
  const size = across ? { width: sum('width'), height: most('height') } : { width: most('width'), height: sum('height') }
  let along = 0
  const placed = items.map((item) => {
    const at = across ? { x: along + item.box.width / 2, y: size.height / 2 } : { x: size.width / 2, y: along + item.box.height / 2 }
    along += (across ? item.box.width : item.box.height) + gap
    return { ...item, ...at }
  })
  return { size, placed }
}

function middleOf(icons: readonly Group[]): Point {
  const centers = icons.map((icon) => icon.getCenterPoint())
  const count = Math.max(1, centers.length)
  return new Point(centers.reduce((total, c) => total + c.x, 0) / count, centers.reduce((total, c) => total + c.y, 0) / count)
}

/**
 * Put an icon (or several, lined up with the settings' gap and direction) in a
 * card with these settings and caption. The icons must be loose (on no canvas
 * and in no group); the card takes the first one's turn, and its middle is put
 * at `middle` (the icon's own, or their mean, when framing them).
 */
export function buildCard(icons: Group | readonly Group[], settings: FrameSettings, captionIn: string | CaptionText, look?: Partial<TextStyle>, middle?: Point): IconCard {
  const caption = typeof captionIn === 'string' ? captionIn : captionIn.text
  const runs = typeof captionIn === 'string' ? undefined : clipRuns(caption, captionIn.runs)
  const list = icons instanceof Group ? [icons] : [...icons]
  const first = list.at(0)
  if (!first) throw new Error('A framed icon needs an icon')
  const center = middle ?? middleOf(list)
  const angle = first.angle
  for (const icon of list) icon.set({ angle: 0 })
  const items = list.map((icon) => ({ icon, box: layoutBox(icon, settings) }))
  const content = lineUp(items, settings)
  const text = caption.trim() ? makeCaption(caption, captionColor(settings), look, runs) : undefined
  const layout = cardLayout(content.size, text && { width: text.width, height: text.height }, settings)

  const at = (x: number, y: number) => new Point(x - layout.width / 2, y - layout.height / 2)
  const { frame } = layout
  const radius = settings.shape === 'circle' || settings.shape === 'pill' ? frame.height / 2 : settings.shape === 'square' ? 0 : Math.min(settings.corners, frame.width / 2, frame.height / 2)
  const back = new Rect({
    left: frame.x - layout.width / 2 + frame.width / 2,
    top: frame.y - layout.height / 2 + frame.height / 2,
    originX: 'center',
    originY: 'center',
    width: frame.width,
    height: frame.height,
    rx: radius,
    ry: radius,
    fill: settings.fill ?? 'transparent',
    stroke: settings.outline ?? undefined,
    strokeWidth: settings.outline ? OUTLINE_WIDTH : 0,
    strokeUniform: true,
  })
  const parts: FabricObject[] = [back]
  if (layout.header) {
    const strip = { ...layout.header, x: layout.header.x - layout.width / 2, y: layout.header.y - layout.height / 2 }
    parts.push(new Path(topRounded(strip, radius), { fill: stripColor(settings), strokeWidth: 0 }))
  }
  const left = layout.icon.x - content.size.width / 2
  const top = layout.icon.y - content.size.height / 2
  for (const { icon, box, x, y } of content.placed) {
    icon.setPositionByOrigin(at(left + x - box.dx, top + y - box.dy), 'center', 'center')
    icon.setCoords()
    parts.push(icon)
  }
  if (text && layout.caption) {
    text.setPositionByOrigin(at(layout.caption.x, layout.caption.y), 'center', 'center')
    parts.push(text)
  }

  const card = new IconCard(parts)
  Object.assign(card, { cardFrame: settings, cardCaption: caption, cardText: look, ...(runs ? { cardCaptionStyles: runs } : {}) } satisfies CardProps)
  card.setPositionByOrigin(center, 'center', 'center')
  if (angle) card.rotate(angle)
  card.setCoords()
  return card
}

export function takeIconsOut(card: IconCard): Group[] {
  const icons = cardIcons(card)
  if (icons.length === 0) return []
  const turn = card.angle
  card.remove(...icons)
  for (const icon of icons) {
    // Icons sit upright in their card. Fabric reads a left-right mirror back as a half turn mirrored top to bottom;
    // the card would take that half turn over and turn its caption upside down (BIO-145), so it goes back to a mirror.
    const relative = (((icon.angle - turn) % 360) + 360) % 360
    if (Math.abs(relative - 180) < 0.5) icon.set({ angle: turn, flipX: !icon.flipX, flipY: !icon.flipY })
    icon.setCoords()
  }
  return icons
}

export function frameIcon(icon: Group, settings: FrameSettings, caption: string): IconCard {
  const opacity = icon.opacity
  const holder = {} as FabricObject
  handOver(icon, holder)
  icon.set({ opacity: 1 })
  const card = buildCard(icon, settings, caption)
  handOver(holder, card)
  card.set({ opacity })
  return card
}

export function frameIcons(icons: readonly Group[], settings: FrameSettings, caption: string, middle?: Point): IconCard {
  const [first, ...others] = icons
  if (!first) throw new Error('A framed icon needs an icon')
  const opacity = first.opacity
  const holder = {} as FabricObject
  const ownName = (first as FabricObject & { name?: string }).name
  handOver(first, holder)
  if (ownName !== undefined) Object.assign(first, { name: ownName })
  for (const icon of icons) icon.set({ opacity: 1 })
  for (const icon of others) for (const prop of ['figureId', 'layerId', 'locked'] as const) delete (icon as unknown as Record<string, unknown>)[prop]
  const card = buildCard(icons, settings, caption, undefined, middle)
  handOver(holder, card)
  card.set({ opacity })
  return card
}

export function rebuildCard(card: IconCard, change: { settings?: FrameSettings; caption?: string | CaptionText; text?: Partial<TextStyle> } = {}): IconCard | undefined {
  const opacity = card.opacity
  const settings = change.settings ?? frameOf(card)
  const caption = change.caption ?? captionOf(card)
  const look = change.text ?? card.cardText
  const middle = card.getCenterPoint()
  const icons = takeIconsOut(card)
  if (icons.length === 0) return undefined
  const next = buildCard(icons, settings, caption, look, middle)
  handOver(card, next)
  next.set({ opacity })
  return next
}

const SMALLEST_ICON = 8

export function sizeCard(card: IconCard, size: { width?: number; height?: number }): IconCard | undefined {
  const side = size.width !== undefined ? 'width' : 'height'
  const wanted = size[side]
  if (wanted === undefined || cardIcons(card).length === 0) return undefined
  const settings = frameOf(card)
  const text = cardCaptionText(card)
  const caption = text && { width: text.width, height: text.height }
  const corner = card.getPointByOrigin('left', 'top')
  const opacity = card.opacity
  card.set({ scaleX: 1, scaleY: 1 })
  const icons = takeIconsOut(card)
  if (icons.length === 0) return undefined
  const boxes = icons.map((icon) => layoutBox(icon, settings))
  const across = (k: number) => cardLayout(lineUp(boxes.map((box) => ({ box: { width: box.width * k, height: box.height * k } })), settings).size, caption, settings)[side]
  const smallest = SMALLEST_ICON / Math.max(1, ...boxes.map((box) => Math.max(box.width, box.height)))
  const target = Math.max(wanted - (settings.outline ? OUTLINE_WIDTH : 0), across(smallest))
  let low = smallest
  let high = Math.max(1, smallest * 2)
  while (across(high) <= target && high < 1e4) high *= 2
  for (let i = 0; i < 40; i++) {
    const half = (low + high) / 2
    if (across(half) <= target + 1e-6) low = half
    else high = half
  }
  for (const icon of icons) icon.set({ scaleX: icon.scaleX * low, scaleY: icon.scaleY * low })
  const next = buildCard(icons, settings, captionOf(card), card.cardText)
  handOver(card, next)
  next.set({ opacity })
  next.setPositionByOrigin(corner, 'left', 'top')
  next.setCoords()
  return next
}

/**
 * While a card is being resized (and when it is let go): lay it out again in
 * place, so the caption and padding keep their size instead of stretching.
 * The icon grows evenly, by the side being dragged (a corner: whichever way
 * moved more), so it never gets squashed. The point at `originX`/`originY`
 * (the side or corner opposite the handle) stays where it is. The card stays
 * the same object, so a drag in progress carries on.
 */
export function bakeCardScale(card: IconCard, originX: 'left' | 'center' | 'right', originY: 'top' | 'center' | 'bottom', handle?: string): void {
  const { scaleX: sx, scaleY: sy } = card
  if (sx === 1 && sy === 1) return
  layOutInPlace(card, originX, originY, handle)
}

export function relayoutCard(card: IconCard): void {
  layOutInPlace(card, 'center', 'center')
}

function layOutInPlace(card: IconCard, originX: 'left' | 'center' | 'right', originY: 'top' | 'center' | 'bottom', handle?: string): void {
  const holder = frameOf(card).holder
  if (holder) return layOutHolder(card, holder, originX, originY)
  const { scaleX: sx, scaleY: sy } = card
  const scale = handle === 'ml' || handle === 'mr' ? sx : handle === 'mt' || handle === 'mb' ? sy : Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy
  const angle = card.angle
  const pinnedBefore = card.getPointByOrigin(originX, originY)
  card.set({ scaleX: scale, scaleY: scale, skewX: 0, skewY: 0 })
  card.rotate(0)
  card.setPositionByOrigin(card.getCenterPoint(), 'center', 'center')
  const icons = takeIconsOut(card)
  if (icons.length === 0) return
  card.removeAll()
  const fresh = buildCard(icons, frameOf(card), captionOf(card), card.cardText)
  const parts = fresh.removeAll()
  card.set({ scaleX: 1, scaleY: 1 })
  card.add(...parts)
  card.rotate(angle)
  card.setPositionByOrigin(pinnedBefore, originX, originY)
  card.setCoords()
}

function layOutHolder(card: IconCard, holder: { width: number; height: number }, originX: 'left' | 'center' | 'right', originY: 'top' | 'center' | 'bottom'): void {
  const pinned = card.getPointByOrigin(originX, originY)
  const next = { width: Math.max(HOLDER_SMALLEST, holder.width * Math.abs(card.scaleX)), height: Math.max(HOLDER_SMALLEST, holder.height * Math.abs(card.scaleY)) }
  const angle = card.angle
  card.set({ scaleX: 1, scaleY: 1 })
  card.rotate(0)
  card.setPositionByOrigin(card.getCenterPoint(), 'center', 'center')
  const icon = takeIconsOut(card).at(0)
  if (!icon) return
  fitInto(icon, next)
  card.cardFrame = { ...frameOf(card), holder: next }
  card.removeAll()
  const fresh = buildCard(icon, frameOf(card), captionOf(card), card.cardText)
  card.add(...fresh.removeAll())
  card.rotate(angle)
  card.setPositionByOrigin(pinned, originX, originY)
  card.setCoords()
}

/**
 * An icon in a space's box, inside a selection of several that is being
 * resized: the box takes `holder` (already stretched) and the card undoes the
 * selection's stretch on itself, so the icon is fitted in again and never
 * stretched, while dragging or after. Its middle stays where the selection puts it.
 */
export function sizeHolderInSelection(card: IconCard, holder: { width: number; height: number }, stretch: { x: number; y: number }): void {
  const middle = card.getRelativeCenterPoint()
  const next = { width: Math.max(HOLDER_SMALLEST, holder.width), height: Math.max(HOLDER_SMALLEST, holder.height) }
  const parent = card.group
  card.group = undefined
  card.set({ scaleX: 1, scaleY: 1, angle: 0 })
  const icon = takeIconsOut(card).at(0)
  if (!icon) {
    card.group = parent
    return
  }
  fitInto(icon, next)
  card.cardFrame = { ...frameOf(card), holder: next }
  card.removeAll()
  const fresh = buildCard(icon, frameOf(card), captionOf(card), card.cardText)
  card.add(...fresh.removeAll())
  card.set({ scaleX: 1 / stretch.x, scaleY: 1 / stretch.y })
  card.group = parent
  card.setPositionByOrigin(middle, 'center', 'center')
  card.setCoords()
}

const HOLDER_SMALLEST = 28

export function holdIcon(icon: Group, holder: { width: number; height: number }, middle: { x: number; y: number }): IconCard {
  fitInto(icon, holder)
  icon.setPositionByOrigin(new Point(middle.x, middle.y), 'center', 'center')
  return frameIcon(icon, holderSettings(holder), '')
}

export function replaceCardIcon(card: IconCard, icon: Group, old?: Group): IconCard {
  const opacity = card.opacity
  if (old && cardIcons(card).length > 1) {
    const middle = card.getCenterPoint()
    icon.set({ angle: card.angle })
    const icons = takeIconsOut(card).map((each) => (each === old ? icon : each))
    const next = buildCard(icons, frameOf(card), captionOf(card), card.cardText, middle)
    handOver(card, next)
    next.set({ opacity })
    return next
  }
  icon.set({ angle: card.angle })
  icon.setPositionByOrigin(card.getCenterPoint(), 'center', 'center')
  const next = buildCard(icon, frameOf(card), captionOf(card), card.cardText)
  handOver(card, next)
  next.set({ opacity })
  return next
}

export function swapHeldIcon(card: IconCard, icon: Group): IconCard {
  const holder = frameOf(card).holder
  if (holder) fitInto(icon, holder)
  return replaceCardIcon(card, icon)
}

export function unframe(card: IconCard): Group[] {
  const opacity = card.opacity
  const icons = takeIconsOut(card)
  const first = icons.at(0)
  if (!first) return []
  const ownName = (first as FabricObject & { name?: string }).name
  handOver(card, first)
  if (icons.length > 1 && ownName !== undefined) Object.assign(first, { name: ownName })
  for (const icon of icons) icon.set({ opacity })
  return icons
}
