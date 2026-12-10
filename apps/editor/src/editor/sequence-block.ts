import { tFor } from '@biofigure-lab/i18n'
import { Circle, FabricText, Group, IText, Path, Point, Rect, classRegistry, util, type FabricObject } from 'fabric'

import { DEFAULT_FONT, fontStack } from './fonts'
import { shade, wash, type Box } from './panel-block'
import { familyOf, processOrder, processPlan, type BranchLook, type CycleLook } from './process-looks'
import { runListOf, runsIn, scriptText, trimmedRuns, type RunList, type ScriptRun } from './script-text'

const tc = tFor('canvas')

export type SequenceLook = 'arrows' | 'timeline' | 'cards' | 'ribbon' | CycleLook | BranchLook
export type SequenceDirection = 'across' | 'down'

export type SequenceSettings = {
  look: SequenceLook
  direction: SequenceDirection
  color: string
  gap: number
  labelsShown: boolean
  labels: string[]
  labelStyles?: RunList
  title?: string
  titleStyles?: ScriptRun[]
}

export const SEQUENCE_LOOKS: readonly { id: SequenceLook; name: string }[] = [
  { id: 'arrows', get name() { return tc('sequenceLooks.arrows') } },
  { id: 'timeline', get name() { return tc('sequenceLooks.timeline') } },
  { id: 'cards', get name() { return tc('sequenceLooks.cards') } },
  { id: 'ribbon', get name() { return tc('sequenceLooks.ribbon') } },
]

export const LOOK_GAP: Record<SequenceLook, number> = { arrows: 48, timeline: 32, cards: 30, ribbon: 4, ring: 40, segments: 30, loop: 40, tree: 24, fan: 40, rows: 12 }
export const GAP_RANGE = { min: 0, max: 120 }
export const MIN_GAP: Record<SequenceLook, number> = { arrows: 24, timeline: 16, cards: 14, ribbon: 4, ring: 0, segments: 0, loop: 0, tree: 0, fan: 0, rows: 0 }

export const DEFAULT_SEQUENCE: SequenceSettings = { look: 'arrows', direction: 'across', color: '#0072b2', gap: LOOK_GAP.arrows, labelsShown: true, labels: [] }

export type SequencePlan = { moves: { step: FabricObject; dx: number; dy: number }[]; parts: FabricObject[]; frame: Box }

export class SequenceBlock extends Group {
  static type = 'SequenceBlock'
  declare sequence?: SequenceSettings
  planLayout(steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, pinned?: FabricObject): SequencePlan {
    return sequencePlan(sequenceSettingsOf(this), steps, boxOf, pinned)
  }
}
classRegistry.setClass(SequenceBlock)

export const SEQUENCE_PROPERTIES = ['sequence'] as const

export const isSequence = (object: FabricObject | undefined): object is SequenceBlock => object instanceof SequenceBlock

export function sequenceSettingsOf(sequence: SequenceBlock): SequenceSettings {
  const saved = sequence.sequence
  return { ...DEFAULT_SEQUENCE, ...saved, labels: [...(saved?.labels ?? [])], ...(saved?.labelStyles ? { labelStyles: runListOf(saved.labelStyles) } : {}) }
}

export function nextLabel(labels: readonly string[], index: number): string {
  const kept = labels[index]
  if (kept) return kept
  const numbered = (label: string | undefined) => (label === undefined ? undefined : /^(.*?)(-?\d+(?:\.\d+)?)(\D*)$/.exec(label))
  const last = numbered(labels[index - 1])
  if (!last) return ''
  const before = numbered(labels[index - 2])
  const step = before && before[1] === last[1] && before[3] === last[3] ? Number(last[2]) - Number(before[2]) : 1
  return `${last[1]}${Number(last[2]) + (step || 1)}${last[3]}`
}

const INK = '#27272a'
const ARROW = { width: 2, head: 9, headWidth: 9, inset: 8 }
const AXIS = { width: 3, gap: 14, dot: 5, before: 10, after: 24 }
const CARD = { pad: 14, radius: 10, badge: 10 }
const RIBBON = { pad: 18, point: 16, crossPad: 12 }
const LABEL_GAP = 10

type Placed = { step: FabricObject; box: Box; main: number; cross: number; size: number; crossSize: number }

export type Mover = (step: FabricObject, dx: number, dy: number) => void

const moveOnly: Mover = (step, dx, dy) => {
  if (dx === 0 && dy === 0) return
  step.set({ left: step.left + dx, top: step.top + dy })
  step.setCoords()
}

export function arrowPath(from: Point, to: Point, color: string, width: number, head = ARROW.head, headWidth = ARROW.headWidth): Path {
  const length = Math.max(0.01, from.distanceFrom(to))
  const ux = (to.x - from.x) / length
  const uy = (to.y - from.y) / length
  const nx = -uy
  const ny = ux
  const neck = { x: to.x - ux * Math.min(head, length), y: to.y - uy * Math.min(head, length) }
  const w = width / 2
  const h = headWidth / 2
  const points = [
    [from.x + nx * w, from.y + ny * w],
    [neck.x + nx * w, neck.y + ny * w],
    [neck.x + nx * h, neck.y + ny * h],
    [to.x, to.y],
    [neck.x - nx * h, neck.y - ny * h],
    [neck.x - nx * w, neck.y - ny * w],
    [from.x - nx * w, from.y - ny * w],
  ]
  return new Path(`M ${points.map(([x, y]) => `${x} ${y}`).join(' L ')} Z`, { fill: color, strokeWidth: 0, objectCaching: false })
}

export type Say = { text: string; runs?: ScriptRun[] }

export function sayAt(settings: SequenceSettings, index: number): Say {
  if (!settings.labelsShown) return { text: '' }
  const raw = settings.labels.at(index) ?? ''
  return { text: raw.trim(), runs: trimmedRuns(raw, runsIn(settings.labelStyles, index)) }
}

export function makeLabel(text: string, look: { color: string; weight: number; size?: number }, runs?: readonly ScriptRun[]): FabricText {
  return scriptText(text, runs, { fontFamily: fontStack(DEFAULT_FONT), fontSize: look.size ?? 11, fontWeight: look.weight, fill: look.color, originX: 'left', originY: 'top' })
}

export function boxOfPart(part: FabricObject): Box {
  part.setCoords()
  const rect = part.getBoundingRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

export function union(boxes: readonly Box[]): Box {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y }
}

function byPlace(a: { main: number; cross: number }, b: { main: number; cross: number }): number {
  const along = a.main - b.main
  if (Math.abs(along) > 0.5) return along
  const beside = a.cross - b.cross
  return Math.abs(beside) > 0.5 ? beside : 0
}

export function sequencePlan(settings: SequenceSettings, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, pinned?: FabricObject): SequencePlan {
  if (familyOf(settings.look) !== 'sequence') return processPlan(settings, steps, boxOf, pinned)
  const across = settings.direction === 'across'
  const P = (main: number, cross: number) => (across ? new Point(main, cross) : new Point(cross, main))
  const placed: Placed[] = steps
    .map((step) => {
      const box = boxOf(step)
      return across
        ? { step, box, main: box.x + box.width / 2, cross: box.y + box.height / 2, size: box.width, crossSize: box.height }
        : { step, box, main: box.y + box.height / 2, cross: box.x + box.width / 2, size: box.height, crossSize: box.width }
    })
    .sort(byPlace)
  const [firstPlaced] = placed
  if (!firstPlaced) return { moves: [], parts: [], frame: { x: 0, y: 0, width: 0, height: 0 } }

  const { look, color } = settings
  const gap = Math.max(0, settings.gap)
  const biggest = Math.max(...placed.map((each) => each.size))
  const half = Math.max(...placed.map((each) => each.crossSize)) / 2
  const slot = (each: Placed) => (look === 'cards' ? biggest + 2 * CARD.pad : look === 'ribbon' ? biggest + 2 * RIBBON.pad + RIBBON.point : each.size)
  const offset = look === 'ribbon' ? RIBBON.point / 2 : 0

  let run = 0
  const rooms = placed.map((each) => {
    const room = { each, start: run, end: run + slot(each) }
    run = room.end + gap
    return room
  })
  const anchor = rooms.find((room) => room.each.step === pinned) ?? { each: firstPlaced, start: 0, end: slot(firstPlaced) }
  const shift = anchor.each.main - offset - (anchor.end - anchor.start) / 2 - anchor.start
  const slots = rooms.map(({ each, start, end }) => ({ each, start: start + shift, end: end + shift, center: start + shift + offset + (end - start) / 2 }))
  const line = anchor.each.cross
  const gapsBetween = slots.slice(1).map((next, i) => ({ before: slots.at(i) ?? next, next }))

  const moves = slots.map(({ each, center }) => {
    const dMain = center - each.main
    const dCross = line - each.cross
    return across ? { step: each.step, dx: dMain, dy: dCross } : { step: each.step, dx: dCross, dy: dMain }
  })
  const boxes = placed.map((each) => {
    const move = moves.find((m) => m.step === each.step) ?? { dx: 0, dy: 0 }
    return { ...each.box, x: each.box.x + move.dx, y: each.box.y + move.dy }
  })

  const shown = placed.map((_, i) => sayAt(settings, i))
  const labelLook = look === 'timeline' ? { color: shade(color, 0.85), weight: 600 } : look === 'ribbon' ? { color: shade(color, 0.45), weight: 600 } : { color: INK, weight: 500 }
  const labels = shown.map((say, i) => (say.text ? Object.assign(makeLabel(say.text, labelLook, say.runs), { textKey: `label:${i}` }) : undefined))
  const labelRoom = Math.max(0, ...labels.map((label) => (label ? (across ? label.height : label.width) : 0)))
  const placeLabel = (label: FabricText | undefined, center: number, at: number) => {
    if (!label) return
    const corner = P(center - (across ? label.width : label.height) / 2, at)
    label.set({ left: corner.x, top: corner.y })
  }

  const parts: FabricObject[] = []
  switch (look) {
    case 'arrows': {
      for (const { before, next } of gapsBetween) {
        const from = before.end + ARROW.inset
        const to = next.start - ARROW.inset
        if (to - from >= 6) parts.push(arrowPath(P(from, line), P(to, line), color, ARROW.width))
      }
      slots.forEach(({ center }, i) => placeLabel(labels.at(i), center, line + half + LABEL_GAP))
      break
    }
    case 'timeline': {
      const axis = line + half + AXIS.gap
      const start = (slots.at(0)?.start ?? 0) - AXIS.before
      const end = (slots.at(-1)?.end ?? 0) + AXIS.after
      parts.push(arrowPath(P(start, axis), P(end, axis), color, AXIS.width, 11, 11))
      for (const { center } of slots) {
        const dot = P(center, axis)
        parts.push(new Circle({ left: dot.x, top: dot.y, radius: AXIS.dot, fill: '#ffffff', stroke: color, strokeWidth: 2.5, originX: 'center', originY: 'center' }))
      }
      slots.forEach(({ center }, i) => placeLabel(labels.at(i), center, axis + AXIS.dot + LABEL_GAP))
      break
    }
    case 'cards': {
      const top = line - half - CARD.pad
      const bottom = line + half + CARD.pad + (labelRoom ? labelRoom + 6 : 0)
      for (const { start, end } of slots) {
        const a = P(start, top)
        const b = P(end, bottom)
        parts.push(new Rect({ left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y), rx: CARD.radius, ry: CARD.radius, fill: wash(color, 0.08), stroke: wash(color, 0.45), strokeWidth: 1, originX: 'left', originY: 'top' }))
      }
      slots.forEach(({ center }, i) => placeLabel(labels.at(i), center, line + half + 6))
      slots.forEach(({ start }, i) => {
        const a = P(start, top)
        const corner = { x: a.x + 2, y: a.y + 2 }
        parts.push(new Circle({ left: corner.x, top: corner.y, radius: CARD.badge, fill: color, strokeWidth: 0, originX: 'center', originY: 'center' }))
        const number = makeLabel(String(i + 1), { color: '#ffffff', weight: 700, size: 10 })
        number.set({ left: corner.x - number.width / 2, top: corner.y - number.height / 2 })
        parts.push(number)
      })
      for (const { before } of gap >= 14 ? gapsBetween : []) {
        const middle = before.end + gap / 2
        const tip = P(middle + 4.5, line)
        const wingA = P(middle - 4.5, line - 9)
        const wingB = P(middle - 4.5, line + 9)
        parts.push(new Path(`M ${wingA.x} ${wingA.y} L ${tip.x} ${tip.y} L ${wingB.x} ${wingB.y}`, { fill: '', stroke: color, strokeWidth: 3, strokeLineCap: 'round', strokeLineJoin: 'round', objectCaching: false }))
      }
      break
    }
    case 'ribbon': {
      const top = line - half - RIBBON.crossPad
      const bottom = line + half + RIBBON.crossPad + (labelRoom ? labelRoom + 4 : 0)
      const middle = (top + bottom) / 2
      slots.forEach(({ start: s, end: e }, i) => {
        const points = [P(s, top), P(e, top), P(e + RIBBON.point, middle), P(e, bottom), P(s, bottom), ...(i > 0 ? [P(s + RIBBON.point, middle)] : [])]
        const fill = wash(color, Math.min(0.75, 0.14 + 0.13 * i))
        parts.push(new Path(`M ${points.map((point) => `${point.x} ${point.y}`).join(' L ')} Z`, { fill, strokeWidth: 0, objectCaching: false }))
      })
      slots.forEach(({ center }, i) => placeLabel(labels.at(i), center, line + half + 4))
      break
    }
  }
  for (const label of labels) if (label) parts.push(label)

  const frame = union([...boxes, ...parts.map(boxOfPart)])
  return { moves, parts, frame }
}

function frameRect(frame: Box): Rect {
  return new Rect({ left: frame.x, top: frame.y, width: frame.width, height: frame.height, fill: 'rgba(0,0,0,0)', strokeWidth: 0, originX: 'left', originY: 'top' })
}

export function sequenceBox(sequence: SequenceBlock): Box {
  const frame = sequence.getObjects()[0]
  if (!frame) {
    const rect = sequence.getBoundingRect()
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
  }
  const matrix = util.multiplyTransformMatrices(sequence.calcTransformMatrix(), frame.calcOwnMatrix())
  const corner = util.transformPoint(new Point(-frame.width / 2, -frame.height / 2), matrix)
  return { x: corner.x, y: corner.y, width: frame.width * sequence.scaleX, height: frame.height * sequence.scaleY }
}

function fill(sequence: SequenceBlock, parts: FabricObject[], frame: Box): void {
  sequence.set({ scaleX: 1, scaleY: 1, angle: 0 })
  sequence.removeAll()
  sequence.add(frameRect(frame), ...parts)
  const now = sequenceBox(sequence)
  sequence.set({ left: sequence.left + frame.x - now.x, top: sequence.top + frame.y - now.y })
  sequence.setCoords()
}

export function buildSequence(settings: SequenceSettings, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, move: Mover = moveOnly): SequenceBlock {
  const plan = sequencePlan(settings, steps, boxOf)
  for (const { step, dx, dy } of plan.moves) move(step, dx, dy)
  const sequence = new SequenceBlock([frameRect(plan.frame), ...plan.parts], { lockRotation: true, lockScalingX: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
  sequence.sequence = { ...settings, labels: [...settings.labels], ...(settings.labelStyles ? { labelStyles: runListOf(settings.labelStyles) } : {}) }
  const now = sequenceBox(sequence)
  sequence.set({ left: sequence.left + plan.frame.x - now.x, top: sequence.top + plan.frame.y - now.y })
  sequence.setCoords()
  return sequence
}

export function layOutSequence(sequence: SequenceBlock, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, pinned?: FabricObject, move: Mover = moveOnly): void {
  if (steps.length === 0) return
  const plan = sequence.planLayout(steps, boxOf, pinned)
  for (const { step, dx, dy } of plan.moves) move(step, dx, dy)
  fill(sequence, plan.parts, plan.frame)
}

export function orderedSteps(sequence: SequenceBlock, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box): FabricObject[] {
  const { look, direction } = sequenceSettingsOf(sequence)
  if (familyOf(look) !== 'sequence') return processOrder(look, steps.map((step) => ({ step, box: boxOf(step) }))).map((each) => each.step)
  const across = direction === 'across'
  const place = (step: FabricObject) => {
    const box = boxOf(step)
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    return { step, main: across ? x : y, cross: across ? y : x }
  }
  return steps
    .map(place)
    .sort(byPlace)
    .map((each) => each.step)
}

export function detachedSequenceParts(sequence: SequenceBlock): FabricObject[] {
  const look = sequenceSettingsOf(sequence).look
  const parts = sequence.removeAll().slice(1)
  return parts.map((part) => {
    if (part instanceof FabricText) {
      const text = new IText(part.text, { left: part.left, top: part.top, originX: part.originX, originY: part.originY, angle: part.angle, fontFamily: part.fontFamily, fontSize: part.fontSize, fontWeight: part.fontWeight, fontStyle: part.fontStyle, charSpacing: part.charSpacing, fill: part.fill, styles: structuredClone(part.styles) })
      return Object.assign(text, { name: (part as FabricObject & { name?: string }).name ?? part.text })
    }
    const own = (part as FabricObject & { name?: string }).name
    if (own) return part
    const name = part instanceof Circle ? 'Dot' : part instanceof Rect ? 'Card' : look === 'ribbon' ? 'Ribbon piece' : 'Arrow'
    return Object.assign(part, { name })
  })
}
