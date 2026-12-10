import { tFor } from '@biofigure-lab/i18n'
import { Circle, FabricText, Group, IText, Path, Point, Rect, classRegistry, util, type FabricObject } from 'fabric'

import { DEFAULT_FONT, fontStack } from './fonts'
import { shade, wash, type Box } from './panel-block'
import { scriptText, trimmedRuns, type ScriptRun } from './script-text'

const tc = tFor('canvas')

export type TimelineStyle = 'lanes' | 'ruler' | 'pins'
export type MarkerShape = 'triangle' | 'dot' | 'flag' | 'diamond' | 'star' | 'square'
export type EventKind = { name: string; nameStyles?: ScriptRun[]; marker: MarkerShape }
export type TimelineEvent = { kind: number; day: number }
export type TimelinePhase = { name: string; nameStyles?: ScriptRun[]; end: number }

export type TimelineSettings = {
  style: TimelineStyle
  color: string
  length: number
  unit: string
  unitStyles?: ScriptRun[]
  width: number
  kinds: EventKind[]
  events: TimelineEvent[]
  phases: TimelinePhase[]
}

export const TIMELINE_STYLES: readonly { id: TimelineStyle; name: string }[] = [
  { id: 'lanes', get name() { return tc('timelineStyles.lanes') } },
  { id: 'ruler', get name() { return tc('timelineStyles.ruler') } },
  { id: 'pins', get name() { return tc('timelineStyles.pins') } },
]
export const MARKERS: readonly MarkerShape[] = ['triangle', 'dot', 'flag', 'diamond', 'star', 'square']
const KIND_COLORS = ['#e69f00', '#d55e00', '#009e73', '#cc79a7', '#56b4e9']
export const kindColor = (settings: Pick<TimelineSettings, 'color'>, kind: number): string => (kind <= 0 ? settings.color : (KIND_COLORS.at((kind - 1) % KIND_COLORS.length) ?? settings.color))

export const TIMELINE_LENGTH = { min: 1, max: 365 }
export const TIMELINE_WIDTH = { min: 160, max: 2000 }

export const DEFAULT_TIMELINE: TimelineSettings = {
  style: 'lanes',
  color: '#0072b2',
  length: 28,
  unit: 'Day',
  width: 400,
  kinds: [
    { name: 'Dosing', marker: 'triangle' },
    { name: 'Blood sample', marker: 'dot' },
    { name: 'Endpoint', marker: 'flag' },
  ],
  events: [
    { kind: 0, day: 0 },
    { kind: 0, day: 3 },
    { kind: 0, day: 7 },
    { kind: 0, day: 10 },
    { kind: 1, day: 7 },
    { kind: 1, day: 14 },
    { kind: 1, day: 21 },
    { kind: 2, day: 28 },
  ],
  phases: [
    { name: 'Treatment', end: 10 },
    { name: 'Follow-up', end: 28 },
  ],
}

export class TimelineBlock extends Group {
  static type = 'TimelineBlock'
  declare timeline?: TimelineSettings
}
classRegistry.setClass(TimelineBlock)

export const TIMELINE_PROPERTIES = ['timeline'] as const

export const isTimeline = (object: FabricObject | undefined): object is TimelineBlock => object instanceof TimelineBlock

export function timelineSettingsOf(block: TimelineBlock): TimelineSettings {
  const saved = block.timeline
  return {
    ...DEFAULT_TIMELINE,
    ...saved,
    kinds: (saved?.kinds ?? DEFAULT_TIMELINE.kinds).map((kind) => ({ ...kind })),
    events: (saved?.events ?? DEFAULT_TIMELINE.events).map((event) => ({ ...event })),
    phases: (saved?.phases ?? DEFAULT_TIMELINE.phases).map((phase) => ({ ...phase })),
  }
}

export function eventsByDay(settings: TimelineSettings): (TimelineEvent & { index: number })[] {
  return settings.events.map((event, index) => ({ ...event, index })).toSorted((a, b) => a.day - b.day || a.kind - b.kind || a.index - b.index)
}

export function nextEvent(settings: TimelineSettings): TimelineEvent {
  const days = eventsByDay(settings)
  const last = days.at(-1)
  if (!last) return { kind: 0, day: 0 }
  const before = days.filter((event) => event.day < last.day).at(-1)
  const step = before ? last.day - before.day : 7
  return { kind: last.kind, day: last.day + step }
}

const NO_OUTLINE_WIDTH = 0
const INK = '#27272a'
const MUTED = '#71717a'

function text(content: string, look: { color?: string; weight?: number; size?: number } = {}, runs?: readonly ScriptRun[]): FabricText {
  return scriptText(content, runs, { fontFamily: fontStack(DEFAULT_FONT), fontSize: look.size ?? 10, fontWeight: look.weight ?? 500, fill: look.color ?? INK, strokeWidth: NO_OUTLINE_WIDTH, originX: 'left', originY: 'top' })
}

function placed(content: string, look: Parameters<typeof text>[1], place: (width: number, height: number) => { left: number; top: number }, runs?: readonly ScriptRun[]): FabricText {
  const part = text(content, look, runs)
  part.set(place(part.width, part.height))
  return part
}

function path(d: string, fill: string, stroke?: { color: string; width: number; dash?: number[] }): Path {
  return new Path(d, { fill, stroke: stroke?.color ?? null, strokeWidth: stroke?.width ?? 0, strokeDashArray: stroke?.dash ?? null, strokeLineCap: 'round', objectCaching: false })
}

const hline = (x1: number, x2: number, y: number, color: string, width: number, dash?: number[]) => path(`M ${x1} ${y} H ${x2}`, '', { color, width, dash })
const vline = (x: number, y1: number, y2: number, color: string, width: number, dash?: number[]) => path(`M ${x} ${y1} V ${y2}`, '', { color, width, dash })

export function marker(shape: MarkerShape, x: number, y: number, r: number, color: string): FabricObject[] {
  switch (shape) {
    case 'triangle':
      return [path(`M ${x} ${y + r} L ${x - r * 1.1} ${y - r} L ${x + r * 1.1} ${y - r} Z`, color)]
    case 'dot':
      return [new Circle({ left: x, top: y, radius: r, fill: color, strokeWidth: 0, originX: 'center', originY: 'center' })]
    case 'diamond':
      return [path(`M ${x} ${y - r * 1.2} L ${x + r * 1.2} ${y} L ${x} ${y + r * 1.2} L ${x - r * 1.2} ${y} Z`, color)]
    case 'square':
      return [new Rect({ left: x - r, top: y - r, width: 2 * r, height: 2 * r, fill: color, strokeWidth: 0, originX: 'left', originY: 'top' })]
    case 'star': {
      const points = Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const radius = i % 2 === 0 ? r * 1.35 : r * 0.6
        return `${x + radius * Math.cos(a)} ${y + radius * Math.sin(a)}`
      })
      return [path(`M ${points.join(' L ')} Z`, color)]
    }
    case 'flag':
      return flag(x, y + r, 2 * r + 4, color)
  }
}

function flag(x: number, base: number, height: number, color: string): FabricObject[] {
  const top = base - height
  return [vline(x, base, top, color, 2), path(`M ${x} ${top} L ${x + 12} ${top + 5} L ${x} ${top + 10} Z`, color)]
}

function tickEvery(length: number): number {
  return length <= 42 ? 1 : length <= 140 ? 7 : 30
}
function numberEvery(length: number): number {
  return length <= 14 ? 1 : length <= 84 ? 7 : length <= 200 ? 28 : 56
}
const range = (length: number, every: number) => [...Array.from({ length: Math.floor(length / every) + 1 }, (_, i) => i * every), ...(length % every === 0 ? [] : [length])]

function dayLabels(days: readonly number[], at: (day: number) => number, content: (day: number) => string, y: number, look: Parameters<typeof text>[1], runs?: readonly ScriptRun[]): FabricText[] {
  let clear = -Infinity
  const out: FabricText[] = []
  for (const day of [...new Set(days)].toSorted((a, b) => a - b)) {
    const label = text(content(day), look, runs)
    const left = at(day) - label.width / 2
    if (left < clear + 4) continue
    label.set({ left, top: y })
    clear = left + label.width
    out.push(label)
  }
  return out
}

export function timelineParts(settings: TimelineSettings): FabricObject[] {
  const length = Math.max(TIMELINE_LENGTH.min, settings.length)
  const width = Math.max(TIMELINE_WIDTH.min, settings.width)
  const px = (day: number) => (Math.min(length, Math.max(0, day)) * width) / length
  const unit = settings.unit.trim()
  const unitRuns = trimmedRuns(settings.unit, settings.unitStyles)
  const dayText = (day: number) => (unit ? `${unit} ${day}` : String(day))
  const events = eventsByDay(settings)
  const colorOf = (kind: number) => kindColor(settings, kind)
  const shapeOf = (kind: number): MarkerShape => settings.kinds.at(kind)?.marker ?? 'dot'
  const parts: FabricObject[] = []
  const ticks = (axis: number, major: readonly number[]) => {
    for (const day of range(length, tickEvery(length))) {
      const big = major.includes(day)
      parts.push(vline(px(day), axis, axis + (big ? 6 : 3), INK, big ? 1.25 : 1))
    }
  }

  if (settings.style === 'ruler') {
    const rows = Math.max(1, settings.kinds.length)
    const axis = 22 + 18 * rows
    const rowY = (kind: number) => axis - 11 - 18 * kind
    parts.push(hline(-8, width + 8, axis, INK, 1.5))
    const named = [0, length, ...events.map((event) => Math.min(length, Math.max(0, event.day)))]
    ticks(axis, named)
    for (const event of events) {
      const x = px(event.day)
      const color = colorOf(event.kind)
      const y = rowY(event.kind)
      if (shapeOf(event.kind) === 'flag') {
        parts.push(...flag(x, axis, axis - y + 10, color))
        continue
      }
      if (event.kind > 0) parts.push(vline(x, y + 6, axis - 4, color, 1.25, [2, 2]))
      parts.push(...marker(shapeOf(event.kind), x, y, 5, color))
    }
    parts.push(...dayLabels(named, px, dayText, axis + 10, { size: 10 }, unitRuns))
    let x = 0
    const keyY = axis + 34
    settings.kinds.forEach((kind, i) => {
      const color = colorOf(i)
      parts.push(...(kind.marker === 'flag' ? flag(x, keyY + 8, 16, color) : marker(kind.marker, x + 5, keyY, 5, color)))
      const name = placed(kind.name || `Kind ${i + 1}`, { size: 10 }, (_, height) => ({ left: x + 16, top: keyY - height / 2 }), kind.name ? kind.nameStyles : undefined)
      parts.push(name)
      x += 16 + name.width + 18
    })
    return parts
  }

  if (settings.style === 'lanes') {
    const names = settings.kinds.map((kind, i) => text(kind.name || `Kind ${i + 1}`, { size: 11 }, kind.name ? kind.nameStyles : undefined))
    const column = Math.max(40, ...names.map((name) => name.width)) + 26
    const laneY = (kind: number) => 13 + 36 * kind
    const axis = 36 * Math.max(1, settings.kinds.length) + 6
    const numbered = range(length, numberEvery(length))
    settings.kinds.forEach((_, i) => parts.push(new Rect({ left: -12, top: laneY(i) - 13, width: width + 24, height: 26, rx: 4, ry: 4, fill: wash(settings.color, 0.07), strokeWidth: 0, originX: 'left', originY: 'top' })))
    names.forEach((name, i) => {
      name.set({ left: -column, top: laneY(i) - name.height / 2 })
      parts.push(name)
    })
    for (const day of numbered) parts.push(vline(px(day), 0, axis, '#a1a1aa', 1, [3, 3]))
    for (const event of events) {
      if (event.kind >= settings.kinds.length) continue
      parts.push(...marker(shapeOf(event.kind), px(event.day), laneY(event.kind), 6, colorOf(event.kind)))
    }
    parts.push(hline(-12, width + 12, axis, INK, 1.25))
    ticks(axis, numbered)
    parts.push(...dayLabels(numbered, px, dayText, axis + 10, { size: 10 }, unitRuns))
    return parts
  }

  const bar = { top: 0, height: 16, end: 14 }
  const middle = bar.top + bar.height / 2
  const start = -bar.end
  const stop = width + bar.end
  const phases = settings.phases.filter((phase) => phase.end > 0).toSorted((a, b) => a.end - b.end)
  const bands: { from: number; to: number; fill: string; dark: boolean; name: string; runs?: ScriptRun[] }[] = []
  let from = start
  phases.forEach((phase, i) => {
    const to = phase.end >= length ? stop : px(phase.end) + 10
    if (to > from) bands.push({ from, to, fill: i % 2 === 0 ? settings.color : wash(settings.color, 0.3), dark: i % 2 === 0, name: phase.name, runs: phase.nameStyles })
    from = Math.max(from, to)
  })
  if (from < stop) bands.push({ from, to: stop, fill: wash(settings.color, 0.15), dark: false, name: '' })
  const r = bar.height / 2
  const piece = (left: number, right: number, fill: string, round = false) =>
    new Rect({ left, top: bar.top, width: Math.max(0, right - left), height: bar.height, rx: round ? r : 0, ry: round ? r : 0, fill, strokeWidth: 0, originX: 'left', originY: 'top' })
  const firstBand = bands.at(0)
  const lastBand = bands.at(-1)
  if (firstBand) parts.push(piece(start, start + 2 * r, firstBand.fill, true))
  if (lastBand) parts.push(piece(stop - 2 * r, stop, lastBand.fill, true))
  for (const band of bands) parts.push(piece(Math.max(band.from, start + r), Math.min(band.to, stop - r), band.fill))
  if (unit) parts.push(placed(unit, { size: 10, color: MUTED }, (w, h) => ({ left: start - 6 - w, top: middle - h / 2 }), unitRuns))
  const onBar = [0, length, ...events.map((event) => Math.min(length, Math.max(0, event.day)))]
  for (const label of dayLabels(onBar, px, String, 0, { size: 9, weight: 700 })) {
    const x = (label.left ?? 0) + label.width / 2
    const dark = bands.find((band) => x >= band.from && x < band.to)?.dark ?? false
    label.set({ top: middle - label.height / 2, fill: dark ? '#ffffff' : shade(settings.color, 0.45) })
    parts.push(label)
  }
  const belowKinds = settings.kinds.map((_, kind) => kind).filter((kind) => kind % 2 === 1)
  const lowest = bar.top + bar.height + (belowKinds.length > 0 ? 30 + Math.floor(Math.max(...belowKinds) / 2) * 34 + 12 + 20 : 0)
  const bracketY = lowest + 10
  bands.forEach((band, i) => {
    if (!band.name) return
    const left = Math.max(band.from, start) + (i === 0 ? 0 : 2)
    const right = Math.min(band.to, stop) - 2
    parts.push(path(`M ${left} ${bracketY - 4} V ${bracketY} H ${right} V ${bracketY - 4}`, '', { color: band.dark ? settings.color : wash(settings.color, 0.55), width: 1.25 }))
    parts.push(placed(band.name, { size: 10, color: MUTED }, (w) => ({ left: (left + right) / 2 - w / 2, top: bracketY + 4 }), band.runs))
  })
  const captioned = new Set<number>()
  for (const event of events) {
    const kind = event.kind
    if (kind >= settings.kinds.length) continue
    const above = kind % 2 === 0
    const reach = 30 + Math.floor(kind / 2) * 34
    const x = px(event.day)
    const color = colorOf(kind)
    const end = above ? bar.top - reach : bar.top + bar.height + reach
    parts.push(vline(x, above ? bar.top : bar.top + bar.height, above ? end + 12 : end - 12, color, 1.5))
    parts.push(new Circle({ left: x, top: end, radius: 12, fill: '#ffffff', stroke: color, strokeWidth: 2, originX: 'center', originY: 'center' }))
    parts.push(...(shapeOf(kind) === 'flag' ? flag(x - 3, end + 6, 12, color) : marker(shapeOf(kind), x, end, 4.5, color)))
    if (captioned.has(kind)) continue
    captioned.add(kind)
    const name = settings.kinds.at(kind)?.name ?? ''
    if (name) parts.push(placed(name, { size: 10, weight: 600 }, (w, h) => ({ left: Math.max(start, x - w / 2), top: above ? end - 16 - h : end + 16 }), settings.kinds.at(kind)?.nameStyles))
  }
  return parts
}

function frameRect(box: Box): Rect {
  return new Rect({ left: box.x, top: box.y, width: box.width, height: box.height, fill: 'rgba(0,0,0,0)', strokeWidth: 0, originX: 'left', originY: 'top' })
}

function areaOf(parts: readonly FabricObject[]): Box {
  const boxes = parts.map((part) => {
    part.setCoords()
    const rect = part.getBoundingRect()
    return rect
  })
  const x = Math.min(...boxes.map((box) => box.left)) - 4
  const y = Math.min(...boxes.map((box) => box.top)) - 4
  return { x, y, width: Math.max(...boxes.map((box) => box.left + box.width)) + 4 - x, height: Math.max(...boxes.map((box) => box.top + box.height)) + 4 - y }
}

export function timelineBox(block: TimelineBlock): Box {
  const frame = block.getObjects()[0]
  if (!frame) {
    const rect = block.getBoundingRect()
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
  }
  const matrix = util.multiplyTransformMatrices(block.calcTransformMatrix(), frame.calcOwnMatrix())
  const corner = util.transformPoint(new Point(-frame.width / 2, -frame.height / 2), matrix)
  return { x: corner.x, y: corner.y, width: frame.width * block.scaleX, height: frame.height * block.scaleY }
}

export function buildTimeline(settings: TimelineSettings, center: { x: number; y: number }): TimelineBlock {
  const parts = timelineParts(settings)
  const area = areaOf(parts)
  const block = new TimelineBlock([frameRect(area), ...parts], { lockRotation: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
  block.timeline = { ...settings, kinds: settings.kinds.map((kind) => ({ ...kind })), events: settings.events.map((event) => ({ ...event })), phases: settings.phases.map((phase) => ({ ...phase })) }
  const now = timelineBox(block)
  block.set({ left: block.left + center.x - (now.x + now.width / 2), top: block.top + center.y - (now.y + now.height / 2) })
  block.setCoords()
  return block
}

export function axisWidthFor(settings: TimelineSettings, area: number): number {
  let width = settings.width
  for (let round = 0; round < 4; round++) {
    const total = areaOf(timelineParts({ ...settings, width })).width
    const next = Math.min(TIMELINE_WIDTH.max, Math.max(TIMELINE_WIDTH.min, width + area - total))
    if (Math.abs(next - width) < 0.01) break
    width = next
  }
  return width
}

export function redrawTimeline(block: TimelineBlock, keep: 'left' | 'right' = 'left'): void {
  const before = timelineBox(block)
  block.set({ scaleX: 1, scaleY: 1, angle: 0 })
  const parts = timelineParts(timelineSettingsOf(block))
  block.removeAll()
  block.add(frameRect(areaOf(parts)), ...parts)
  const now = timelineBox(block)
  const x = keep === 'right' ? before.x + before.width - now.width : before.x
  block.set({ left: block.left + x - now.x, top: block.top + before.y - now.y })
  block.setCoords()
}

export function bakeTimelineScale(block: TimelineBlock, originX: 'left' | 'center' | 'right' = 'left'): void {
  const sx = block.scaleX
  if (sx === 1 && block.scaleY === 1) return
  const settings = timelineSettingsOf(block)
  const area = block.width
  const width = Math.min(TIMELINE_WIDTH.max, Math.max(TIMELINE_WIDTH.min, settings.width + area * (Math.abs(sx) - 1)))
  const pinned = block.getPointByOrigin(originX, 'top')
  block.timeline = { ...settings, width }
  redrawTimeline(block)
  block.setPositionByOrigin(pinned, originX, 'top')
  block.setCoords()
}

export function detachedTimelineParts(block: TimelineBlock): FabricObject[] {
  const parts = block.removeAll().slice(1)
  return parts.map((part) => {
    if (part instanceof FabricText) {
      const typed = new IText(part.text, { left: part.left, top: part.top, originX: part.originX, originY: part.originY, fontFamily: part.fontFamily, fontSize: part.fontSize, fontWeight: part.fontWeight, fill: part.fill, strokeWidth: 0, styles: structuredClone(part.styles) })
      return Object.assign(typed, { name: part.text })
    }
    const name = part instanceof Circle ? 'Marker' : part instanceof Rect ? 'Bar' : 'Line'
    return Object.assign(part, { name })
  })
}
