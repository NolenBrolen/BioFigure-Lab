import { tFor } from '@biofigure-lab/i18n'
import { FabricText, Group, IText, Path, Point, Rect, classRegistry, util, type FabricObject } from 'fabric'

import { DEFAULT_FONT, fontStack } from './fonts'
import { DEFAULT_LOOK, letterRoom, type LetterLook } from './panel-letters'
import { joinPieces, runsOfPiece, scriptText, wordsOf, type Piece, type ScriptRun, type TextOptions } from './script-text'

const tc = tFor('canvas')

export type PanelStyle = 'bar' | 'tab' | 'soft' | 'stripe' | 'dashed'

export type PanelSettings = {
  style: PanelStyle
  color: string
  strong: boolean
  titleShown: boolean
  title: string
  titleStyles?: ScriptRun[]
  padding: number
  letter: boolean
}

export const PANEL_STYLES: readonly { id: PanelStyle; name: string }[] = [
  { id: 'bar', get name() { return tc('panelStyles.bar') } },
  { id: 'tab', get name() { return tc('panelStyles.tab') } },
  { id: 'soft', get name() { return tc('panelStyles.soft') } },
  { id: 'stripe', get name() { return tc('panelStyles.stripe') } },
  { id: 'dashed', get name() { return tc('panelStyles.dashed') } },
]

export const DEFAULT_PANEL: PanelSettings = { style: 'bar', color: '#0072b2', strong: false, titleShown: true, title: 'Panel', padding: 14, letter: false }
export const NEW_PANEL_SIZE = { width: 240, height: 160 }
export const PADDING_RANGE = { min: 4, max: 32 }

export type PanelPreset = { id: string; name: string; color: string; strong: boolean }

const tcLoose = tc as unknown as (key: string, options?: object) => string

export function presetName(id: string): string {
  const [color = id, variant] = id.split(', ')
  const name = tcLoose(`presetNames.${color}`)
  return variant === undefined ? name : tcLoose(`presetVariants.${variant}`, { color: name })
}

export const presetGroupName = (id: string): string => tcLoose(`presetGroups.${id}`)

const PALETTE = [
  { name: 'Blue', hex: '#0072b2' },
  { name: 'Sky', hex: '#56b4e9' },
  { name: 'Teal', hex: '#009e73' },
  { name: 'Yellow', hex: '#d9a400' },
  { name: 'Orange', hex: '#e69f00' },
  { name: 'Vermilion', hex: '#d55e00' },
  { name: 'Purple', hex: '#cc79a7' },
  { name: 'Violet', hex: '#332288' },
] as const

export const LIGHT_PRESETS: readonly PanelPreset[] = PALETTE.map((c) => ({ id: c.name, get name() { return presetName(this.id) }, color: c.hex, strong: false }))
export const STRONG_PRESETS: readonly PanelPreset[] = PALETTE.map((c) => ({ id: `${c.name}, strong`, get name() { return presetName(this.id) }, color: c.hex, strong: true }))
export const NEUTRAL_PRESETS: readonly PanelPreset[] = [
  { id: 'Gray', get name() { return presetName(this.id) }, color: '#71717a', strong: false },
  { id: 'Stone', get name() { return presetName(this.id) }, color: '#a8a29e', strong: false },
  { id: 'Slate', get name() { return presetName(this.id) }, color: '#475569', strong: false },
  { id: 'Dark', get name() { return presetName(this.id) }, color: '#27272a', strong: false },
  { id: 'Gray, strong', get name() { return presetName(this.id) }, color: '#71717a', strong: true },
  { id: 'Slate, strong', get name() { return presetName(this.id) }, color: '#475569', strong: true },
]
export const PRESET_GROUPS: readonly { id: string; name: string; presets: readonly PanelPreset[] }[] = [
  { id: 'Light', get name() { return presetGroupName(this.id) }, presets: LIGHT_PRESETS },
  { id: 'Strong', get name() { return presetGroupName(this.id) }, presets: STRONG_PRESETS },
  { id: 'Neutral', get name() { return presetGroupName(this.id) }, presets: NEUTRAL_PRESETS },
]
export const ROW_PRESETS: readonly PanelPreset[] = [
  ...LIGHT_PRESETS,
  ...STRONG_PRESETS.filter((_, i) => i % 2 === 0),
  ...NEUTRAL_PRESETS.filter((_, i) => i === 0 || i === 3 || i === 4),
]

function channels(hex: string): [number, number, number] {
  const value = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1] ?? '71717a'
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number]
}
const toHex = (parts: number[]) => `#${parts.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`

export function wash(hex: string, share: number): string {
  return toHex(channels(hex).map((c) => 255 - (255 - c) * share))
}
export function shade(hex: string, keep = 0.62): string {
  return toHex(channels(hex).map((c) => c * keep))
}

export function presetLook(preset: Pick<PanelPreset, 'color' | 'strong'>): { fill: string; outline: string; text: string } {
  return { fill: wash(preset.color, preset.strong ? 0.4 : 0.15), outline: preset.color, text: shade(preset.color, preset.strong ? 0.45 : 0.62) }
}

export type Box = { x: number; y: number; width: number; height: number }

const OUTLINE = 1.5
const STRIPE = 5
const EDGE_GRAY = '#d4d4d8'

type TitleLook = { size: number; weight: number; color: string; upper?: boolean; spacing?: number }

function styleLook(settings: PanelSettings): { radius: number; title: TitleLook } {
  const c = settings.color
  switch (settings.style) {
    case 'bar':
      return { radius: 8, title: { size: 12, weight: 600, color: '#ffffff' } }
    case 'tab':
      return { radius: 8, title: { size: 11, weight: 600, color: '#ffffff' } }
    case 'soft':
      return { radius: 14, title: { size: 13, weight: 700, color: shade(c) } }
    case 'stripe':
      return { radius: 6, title: { size: 10, weight: 700, color: shade(c, 0.85), upper: true, spacing: 80 } }
    case 'dashed':
      return { radius: 12, title: { size: 12, weight: 600, color: shade(c, 0.85) } }
  }
}

const BAR_PAD = { x: 10, y: 5 }
const PILL_PAD = { x: 8, y: 2 }
const OUTSIDE_GAP = 6

export type PanelLayout = {
  header?: Box
  pill?: Box
  title?: { x: number; y: number }
  inner: Box
  above: number
}

export function panelLayout(settings: PanelSettings, size: { width: number; height: number }, title: { width: number; height: number } | undefined): PanelLayout {
  const p = Math.max(0, settings.padding)
  const left = settings.style === 'stripe' ? p + STRIPE : p
  const box = (top: number): Box => ({ x: left, y: top, width: Math.max(0, size.width - left - p), height: Math.max(0, size.height - top - p) })
  if (!title) return { inner: box(p), above: 0 }
  switch (settings.style) {
    case 'bar': {
      const header = { x: 0, y: 0, width: size.width, height: title.height + 2 * BAR_PAD.y }
      return { header, title: { x: BAR_PAD.x, y: BAR_PAD.y }, inner: box(header.height + p), above: 0 }
    }
    case 'tab': {
      const pill = { x: 12, y: -(title.height / 2 + PILL_PAD.y), width: title.width + 2 * PILL_PAD.x, height: title.height + 2 * PILL_PAD.y }
      return { pill, title: { x: pill.x + PILL_PAD.x, y: pill.y + PILL_PAD.y }, inner: box(pill.y + pill.height + p), above: -pill.y }
    }
    case 'soft':
      return { title: { x: 12, y: 8 }, inner: box(8 + title.height + p * 0.6), above: 0 }
    case 'stripe':
      return { title: { x: STRIPE + 11, y: 8 }, inner: box(8 + title.height + p * 0.6), above: 0 }
    case 'dashed':
      return { title: { x: 4, y: -(title.height + OUTSIDE_GAP) }, inner: box(p), above: title.height + OUTSIDE_GAP }
  }
}

export function minimumSize(layout: PanelLayout, settings: PanelSettings): { width: number; height: number } {
  const p = Math.max(0, settings.padding)
  return { width: layout.inner.x + p + 16, height: layout.inner.y + p + 16 }
}

export class PanelBlock extends Group {
  static type = 'PanelBlock'
  declare panel?: PanelSettings
  declare panelWidth?: number
  declare panelHeight?: number
  declare letterText?: string
  declare letterLook?: LetterLook
  lookParts(settings: PanelSettings, size: { width: number; height: number }): FabricObject[] {
    return panelParts(settings, size, settings.letter && this.letterText ? { text: this.letterText, look: this.letterLook ?? DEFAULT_LOOK } : undefined).parts
  }
}
classRegistry.setClass(PanelBlock)

export const PANEL_PROPERTIES = ['panel', 'panelWidth', 'panelHeight', 'panelId', 'letterText', 'letterLook'] as const

export function settingsOf(panel: PanelBlock): PanelSettings {
  return { ...DEFAULT_PANEL, ...panel.panel }
}
export function sizeOf(panel: PanelBlock): { width: number; height: number } {
  return { width: panel.panelWidth ?? NEW_PANEL_SIZE.width, height: panel.panelHeight ?? NEW_PANEL_SIZE.height }
}

export function panelIdOf(object: FabricObject): string | undefined {
  const id = (object as FabricObject & { panelId?: unknown }).panelId
  return typeof id === 'string' && id ? id : undefined
}
export function setPanelId(object: FabricObject, id: string | undefined): void {
  if (id) Object.assign(object, { panelId: id })
  else delete (object as FabricObject & { panelId?: string }).panelId
}

export function wrappedTitle(text: string, options: TextOptions & { fontSize: number }, maxWidth: number, runs?: readonly ScriptRun[]): FabricText {
  const whole = scriptText(text, runs, options)
  if (whole.width <= maxWidth) return whole
  const widthOf = (line: Piece) => scriptText(line.text, runsOfPiece(line), options).width
  const slice = (piece: Piece, from: number, to: number): Piece => ({ text: [...piece.text].slice(from, to).join(''), scripts: piece.scripts.slice(from, to) })
  const lines: Piece[] = []
  let line: Piece | undefined
  for (const word of wordsOf(text, runs)) {
    const longer = line ? joinPieces([line, word], ' ') : word
    if (widthOf(longer) <= maxWidth) {
      line = longer
      continue
    }
    if (line) lines.push(line)
    let start = 0
    let part = slice(word, 0, 0)
    for (let i = 0; i < word.scripts.length; i++) {
      const next = slice(word, start, i + 1)
      if (part.text && widthOf(next) > maxWidth) {
        lines.push(part)
        start = i
        part = slice(word, i, i + 1)
      } else part = next
    }
    line = part
  }
  lines.push(line ?? { text: '', scripts: [] })
  const all = joinPieces(lines, '\n')
  return scriptText(all.text, runsOfPiece(all), options)
}

function titleMargins(settings: PanelSettings): number {
  switch (settings.style) {
    case 'bar':
      return 2 * BAR_PAD.x
    case 'tab':
      return 2 * (12 + PILL_PAD.x)
    case 'soft':
      return 2 * 12
    case 'stripe':
      return STRIPE + 11 + 8
    case 'dashed':
      return 2 * 4
  }
}

function makeTitle(settings: PanelSettings, width = Infinity): FabricText | undefined {
  if (!settings.titleShown || !settings.title.trim()) return undefined
  const look = styleLook(settings).title
  const options = { fontFamily: fontStack(DEFAULT_FONT), fontSize: look.size, fontWeight: look.weight, fill: look.color, charSpacing: look.spacing ?? 0, originX: 'left' as const, originY: 'top' as const }
  return wrappedTitle(look.upper ? settings.title.toUpperCase() : settings.title, options, Math.max(24, width - titleMargins(settings)), settings.titleStyles)
}

export function titleExtra(panel: PanelBlock): number {
  const settings = settingsOf(panel)
  const size = sizeOf(panel)
  const wrapped = makeTitle(settings, size.width)
  const single = makeTitle(settings)
  if (!wrapped || !single) return 0
  return panelLayout(settings, size, wrapped).inner.y - panelLayout(settings, size, single).inner.y
}

function roundedPath(box: Box, radius: number, corners: 'top' | 'left'): string {
  const { x, y, width: w, height: h } = box
  if (corners === 'top') {
    const r = Math.min(radius, h, w / 2)
    return `M ${x} ${y + h} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h} Z`
  }
  const r = Math.min(radius, w, h / 2)
  return `M ${x + w} ${y} L ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} L ${x} ${y + h - r} Q ${x} ${y + h} ${x + r} ${y + h} L ${x + w} ${y + h} Z`
}

export function panelFill(settings: PanelSettings): string {
  const c = settings.color
  const s = settings.strong
  switch (settings.style) {
    case 'bar':
      return wash(c, s ? 0.2 : 0.08)
    case 'tab':
      return s ? wash(c, 0.14) : '#ffffff'
    case 'soft':
      return wash(c, s ? 0.28 : 0.14)
    case 'stripe':
      return s ? wash(c, 0.1) : '#ffffff'
    case 'dashed':
      return s ? wash(c, 0.08) : 'transparent'
  }
}

export function panelParts(settings: PanelSettings, size: { width: number; height: number }, letter?: { text: string; look: LetterLook }): { parts: FabricObject[]; layout: PanelLayout } {
  const title = makeTitle(settings, size.width)
  const layout = panelLayout(settings, size, title && { width: title.width, height: title.height })
  const letterPart = letter && new FabricText(letter.text, { left: 0, top: -letterRoom(letter.look.px) + 1, fontFamily: fontStack(DEFAULT_FONT), fontSize: letter.look.px, fontWeight: letter.look.bold ? 700 : 400, fill: '#18181b', strokeWidth: 0, originX: 'left', originY: 'top' })
  if (letterPart && layout.title && (layout.pill || settings.style === 'dashed')) {
    const shift = Math.max(0, letterPart.width + 6 - (layout.pill?.x ?? layout.title.x))
    if (layout.pill) layout.pill.x += shift
    layout.title.x += shift
  }
  const { radius } = styleLook(settings)
  const c = settings.color
  const r = Math.min(radius, size.width / 2, size.height / 2)
  const back = new Rect({ left: 0, top: 0, originX: 'left', originY: 'top', width: size.width, height: size.height, rx: r, ry: r, strokeUniform: true, fill: panelFill(settings) })
  switch (settings.style) {
    case 'bar':
    case 'tab':
      back.set({ stroke: c, strokeWidth: OUTLINE })
      break
    case 'soft':
      back.set({ strokeWidth: 0 })
      break
    case 'stripe':
      back.set({ stroke: EDGE_GRAY, strokeWidth: 1 })
      break
    case 'dashed':
      back.set({ stroke: c, strokeWidth: OUTLINE, strokeDashArray: [6, 4] })
      break
  }
  const parts: FabricObject[] = [back]
  if (layout.header) parts.push(new Path(roundedPath(layout.header, r, 'top'), { fill: c, strokeWidth: 0 }))
  if (settings.style === 'stripe') parts.push(new Path(roundedPath({ x: 0, y: 0, width: STRIPE, height: size.height }, r, 'left'), { fill: c, strokeWidth: 0 }))
  if (layout.pill) parts.push(new Rect({ left: layout.pill.x, top: layout.pill.y, originX: 'left', originY: 'top', width: layout.pill.width, height: layout.pill.height, rx: Math.min(10, layout.pill.height / 2), ry: Math.min(10, layout.pill.height / 2), fill: c, strokeWidth: 0 }))
  if (title && layout.title) {
    title.set({ left: layout.title.x, top: layout.title.y })
    parts.push(title)
  }
  if (letterPart) parts.push(letterPart)
  return { parts, layout }
}

export function bodyOf(panel: PanelBlock): Box {
  const size = sizeOf(panel)
  const back = panel.getObjects()[0]
  if (!back) {
    const rect = panel.getBoundingRect()
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
  }
  const matrix = util.multiplyTransformMatrices(panel.calcTransformMatrix(), back.calcOwnMatrix())
  const corner = util.transformPoint(new Point(-back.width / 2, -back.height / 2), matrix)
  return { x: corner.x, y: corner.y, width: size.width * panel.scaleX, height: size.height * panel.scaleY }
}

export function innerOf(panel: PanelBlock): Box {
  const body = bodyOf(panel)
  const settings = settingsOf(panel)
  const title = makeTitle(settings, sizeOf(panel).width)
  const { inner } = panelLayout(settings, sizeOf(panel), title && { width: title.width, height: title.height })
  return { x: body.x + inner.x, y: body.y + inner.y, width: inner.width, height: inner.height }
}

function refill(panel: PanelBlock, corner: Point): void {
  const parts = panel.lookParts(settingsOf(panel), sizeOf(panel))
  panel.removeAll()
  panel.set({ scaleX: 1, scaleY: 1, angle: 0 })
  panel.add(...parts)
  const body = bodyOf(panel)
  panel.set({ left: panel.left + corner.x - body.x, top: panel.top + corner.y - body.y })
  panel.setCoords()
}

export function buildPanel(settings: PanelSettings, size: { width: number; height: number }, corner: { x: number; y: number }): PanelBlock {
  const { parts } = panelParts(settings, size)
  const panel = new PanelBlock(parts, { lockRotation: true })
  Object.assign(panel, { panel: { ...settings }, panelWidth: size.width, panelHeight: size.height })
  panel.setControlVisible('mtr', false)
  const body = bodyOf(panel)
  panel.set({ left: panel.left + corner.x - body.x, top: panel.top + corner.y - body.y })
  panel.setCoords()
  return panel
}

export function redrawPanel(panel: PanelBlock): void {
  const body = bodyOf(panel)
  refill(panel, new Point(body.x, body.y))
}

export function updatePanel(panel: PanelBlock, change: Partial<PanelSettings>): void {
  const body = bodyOf(panel)
  panel.panel = { ...settingsOf(panel), ...change }
  refill(panel, new Point(body.x, body.y))
}

export function bakePanelScale(panel: PanelBlock, originX: 'left' | 'center' | 'right' = 'center', originY: 'top' | 'center' | 'bottom' = 'center'): void {
  const { scaleX: sx, scaleY: sy } = panel
  if (sx === 1 && sy === 1) return
  const size = sizeOf(panel)
  const settings = settingsOf(panel)
  const title = makeTitle(settings, panel.width * Math.abs(sx) - (panel.width - size.width))
  const smallest = minimumSize(panelLayout(settings, size, title && { width: title.width, height: title.height }), settings)
  const width = Math.max(smallest.width, panel.width * Math.abs(sx) - (panel.width - size.width))
  const height = Math.max(smallest.height, panel.height * Math.abs(sy) - (panel.height - size.height))
  const pinned = panel.getPointByOrigin(originX, originY)
  panel.panelWidth = width
  panel.panelHeight = height
  const body = bodyOf(panel)
  refill(panel, new Point(body.x, body.y))
  panel.setPositionByOrigin(pinned, originX, originY)
  panel.setCoords()
}

export function resizePanel(panel: PanelBlock, size: { width?: number; height?: number }): void {
  const body = bodyOf(panel)
  const settings = settingsOf(panel)
  const title = makeTitle(settings, size.width ?? body.width)
  const smallest = minimumSize(panelLayout(settings, sizeOf(panel), title && { width: title.width, height: title.height }), settings)
  panel.panelWidth = Math.max(smallest.width, size.width ?? body.width)
  panel.panelHeight = Math.max(smallest.height, size.height ?? body.height)
  refill(panel, new Point(body.x, body.y))
}

export function setPanelBox(panel: PanelBlock, box: Box): void {
  const settings = settingsOf(panel)
  const title = makeTitle(settings, box.width)
  const smallest = minimumSize(panelLayout(settings, sizeOf(panel), title && { width: title.width, height: title.height }), settings)
  panel.panelWidth = Math.max(smallest.width, box.width)
  panel.panelHeight = Math.max(smallest.height, box.height)
  refill(panel, new Point(box.x, box.y))
}

const isPanel = (object: FabricObject): object is PanelBlock => object instanceof PanelBlock
const figureIdOf = (object: FabricObject) => (object as FabricObject & { figureId?: string }).figureId

export function contentsOf(panel: FabricObject, objects: readonly FabricObject[]): FabricObject[] {
  const id = figureIdOf(panel)
  return id ? objects.filter((object) => object !== panel && panelIdOf(object) === id) : []
}

export function descendantsOf(panel: FabricObject, objects: readonly FabricObject[]): FabricObject[] {
  const found = new Set<FabricObject>()
  const visit = (holder: FabricObject) => {
    for (const object of contentsOf(holder, objects)) {
      if (found.has(object)) continue
      found.add(object)
      visit(object)
    }
  }
  visit(panel)
  return objects.filter((object) => found.has(object))
}

export function withDescendants(picked: readonly FabricObject[], objects: readonly FabricObject[]): FabricObject[] {
  const all = new Set(picked)
  for (const object of picked) for (const inside of descendantsOf(object, objects)) all.add(inside)
  return objects.filter((object) => all.has(object))
}

const contains = (box: Box, point: { x: number; y: number }) => point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height

export function panelAt(point: { x: number; y: number }, objects: readonly FabricObject[], skipped: ReadonlySet<FabricObject>): PanelBlock | undefined {
  return objects.toReversed().find((object): object is PanelBlock => isPanel(object) && !skipped.has(object) && object.visible && contains(bodyOf(object), point))
}

export function detachedShapes(panel: PanelBlock): FabricObject[] {
  const settings = settingsOf(panel)
  const parts = panel.removeAll()
  const hasLetter = Boolean(settings.letter && panel.letterText)
  return parts.map((part, index) => {
    if (part instanceof FabricText && hasLetter && index === parts.length - 1) {
      const letter = new IText(part.text, { left: part.left, top: part.top, originX: part.originX, originY: part.originY, fontFamily: part.fontFamily, fontSize: part.fontSize, fontWeight: part.fontWeight, fill: part.fill })
      return Object.assign(letter, { name: `Letter ${part.text}` })
    }
    if (part instanceof FabricText) {
      const text = new IText(settings.style === 'stripe' ? settings.title.toUpperCase() : settings.title, {
        left: part.left,
        top: part.top,
        originX: part.originX,
        originY: part.originY,
        scaleX: part.scaleX,
        scaleY: part.scaleY,
        fontFamily: part.fontFamily,
        fontSize: part.fontSize,
        fontWeight: part.fontWeight,
        fill: part.fill,
        charSpacing: part.charSpacing,
        styles: structuredClone(part.styles),
      })
      return Object.assign(text, { name: settings.title.trim() || 'Title' })
    }
    const name = index === 0 ? `${settings.title.trim() || 'Panel'} box` : settings.style === 'stripe' ? 'Stripe' : 'Header'
    return Object.assign(part, { name })
  })
}
