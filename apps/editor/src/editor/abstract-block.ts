import { tFor } from '@biofigure-lab/i18n'
import { FabricText, Path, Point, Rect, classRegistry, type FabricObject } from 'fabric'

import { ContentSpace, buildContentSpace, contentBox } from './content-space'
import { DEFAULT_FONT, fontStack } from './fonts'
import { IconSpace, NEW_SPACE_SIZE, buildIconSpace, spaceBox, tintIconSpace } from './icon-space'
import { shade, wash, type Box } from './panel-block'
import { joinPieces, runListOf, runsIn, runsOfPiece, scriptText, wordsOf, type Piece, type RunList, type ScriptRun } from './script-text'
import { SequenceBlock, arrowPath, layOutSequence, sequenceBox, type Mover, type SequencePlan } from './sequence-block'

const tc = tFor('canvas')

export type AbstractLook = 'cards' | 'chevrons' | 'spotlight'

export type AbstractSettings = {
  look: AbstractLook
  color: string
  title: string
  titleStyles?: ScriptRun[]
  headings: string[]
  headingStyles?: RunList
  captions: string[]
  captionStyles?: RunList
  captionsShown: boolean
  width: number
  spread?: number
}

export const ABSTRACT_LOOKS: readonly { id: AbstractLook; name: string }[] = [
  { id: 'cards', get name() { return tc('abstractLooks.cards') } },
  { id: 'chevrons', get name() { return tc('abstractLooks.chevrons') } },
  { id: 'spotlight', get name() { return tc('abstractLooks.spotlight') } },
]

export const PARTS = 3
export const ABSTRACT_WIDTH = { min: 360, max: 2000 }
export const ABSTRACT_MIN_SPREAD = -16

export const DEFAULT_ABSTRACT: AbstractSettings = {
  look: 'cards',
  color: '#0072b2',
  title: 'Title of your study',
  headings: ['Problem', 'Method', 'Finding'],
  captions: ['What was wrong', 'What we did', 'What we found'],
  captionsShown: true,
  width: 600,
}

export const NEW_CHART_SPACE = { width: 120, height: 90 }

export class AbstractBlock extends SequenceBlock {
  static type = 'AbstractBlock'
  declare abstract?: AbstractSettings

  narrowest?: number

  planLayout(steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box): SequencePlan {
    const frame = sequenceBox(this)
    const settings = abstractSettingsOf(this)
    const contents = steps.map((step) => ({ step, box: boxOf(step) }))
    this.narrowest = narrowestWidth(settings.look, partWidths(settings.look, settings.width, frame.x, contents))
    return abstractPlan(settings, steps, boxOf, { x: frame.x, y: frame.y })
  }
}
classRegistry.setClass(AbstractBlock)

export const ABSTRACT_PROPERTIES = ['abstract'] as const

export const isAbstract = (object: FabricObject | undefined): object is AbstractBlock => object instanceof AbstractBlock

export function abstractSettingsOf(block: AbstractBlock): AbstractSettings {
  const saved = block.abstract
  const list = (values: readonly string[] | undefined, fallback: readonly string[]) => Array.from({ length: PARTS }, (_, i) => values?.at(i) ?? fallback.at(i) ?? '')
  return {
    ...DEFAULT_ABSTRACT,
    ...saved,
    headings: list(saved?.headings, DEFAULT_ABSTRACT.headings),
    captions: list(saved?.captions, DEFAULT_ABSTRACT.captions),
    ...(saved?.headingStyles ? { headingStyles: runListOf(saved.headingStyles) } : {}),
    ...(saved?.captionStyles ? { captionStyles: runListOf(saved.captionStyles) } : {}),
  }
}

const INK = '#27272a'
const GRAY = '#71717a'

type TextLook = { size: number; weight: number; color: string; upper?: boolean; align?: 'left' | 'center' }

const named = <T extends FabricObject>(part: T, name: string): T => Object.assign(part, { name })

function textOptions(look: TextLook) {
  return { fontFamily: fontStack(DEFAULT_FONT), fontSize: look.size, fontWeight: look.weight, fill: look.color, charSpacing: look.upper ? 60 : 0, textAlign: look.align ?? 'center', strokeWidth: 0, originX: 'left' as const, originY: 'top' as const }
}

export function wrappedText(text: string, look: TextLook, maxWidth: number, runs?: readonly ScriptRun[]): FabricText | undefined {
  const words = wordsOf(look.upper ? text.toUpperCase() : text, runs)
  if (words.length === 0) return undefined
  const options = textOptions(look)
  const widthOf = (line: Piece) => scriptText(line.text, runsOfPiece(line), options).width
  const lines: Piece[] = []
  let line: Piece | undefined
  for (const word of words) {
    const longer = line ? joinPieces([line, word], ' ') : word
    if (line && widthOf(longer) > maxWidth) {
      lines.push(line)
      line = word
    } else line = longer
  }
  if (line) lines.push(line)
  const all = joinPieces(lines, '\n')
  return scriptText(all.text, runsOfPiece(all), options)
}

function words(title: FabricText | undefined, headings: readonly (FabricText | undefined)[], captions: readonly (FabricText | undefined)[]): FabricText[] {
  const marked = (text: FabricText | undefined, textKey: string) => (text ? [Object.assign(named(text, text.text), { textKey })] : [])
  return [...marked(title, 'title'), ...headings.flatMap((text, i) => marked(text, `heading:${i}`)), ...captions.flatMap((text, i) => marked(text, `caption:${i}`))]
}

function place(text: FabricText | undefined, x: number, y: number, centered = true): void {
  text?.set({ left: centered ? x - text.width / 2 : x, top: y })
}

function inkOn(fill: string, color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16) / 255)
  const light = 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
  return light < 0.55 ? '#ffffff' : shade(color, 0.45)
}

const heightOf = (text: FabricText | undefined): number => text?.height ?? 0

type Slot = { x: number; width: number }

function slotsFor(look: AbstractLook, width: number): Slot[] {
  switch (look) {
    case 'cards': {
      const card = (width - 2 * CARDS.gap) / 3
      return [0, 1, 2].map((i) => ({ x: i * (card + CARDS.gap), width: card }))
    }
    case 'chevrons': {
      const segment = (width - 2 * CHEVRONS.gap) / 3
      return [0, 1, 2].map((i) => ({ x: i * (segment + CHEVRONS.gap), width: segment }))
    }
    case 'spotlight': {
      const finding = width * SPOTLIGHT.findingShare
      const side = (width - finding - 2 * SPOTLIGHT.gap) / 2
      return [
        { x: 0, width: side },
        { x: side + SPOTLIGHT.gap, width: side },
        { x: width - finding, width: finding },
      ]
    }
  }
}

const CARDS = { bar: 40, barPad: 10, below: 14, gap: 40, pad: 14, space: 12, side: 14 }
const CHEVRONS = { gap: 4, point: 14, chevron: 30, rule: 2, below: 14, side: 8 }
const SPOTLIGHT = { strip: 36, below: 18, findingShare: 0.42, gap: 12, badge: 11, pad: 16 }

export function narrowestWidth(look: AbstractLook, widths: readonly number[]): number {
  const widest = (from: number, to: number) => Math.max(NEW_SPACE_SIZE, ...widths.slice(from, to))
  switch (look) {
    case 'cards':
      return Math.max(ABSTRACT_WIDTH.min, 3 * (widest(0, PARTS) + 2 * CARDS.side) + 2 * CARDS.gap)
    case 'chevrons':
      return Math.max(ABSTRACT_WIDTH.min, 3 * (widest(0, PARTS) + 2 * CHEVRONS.side) + 2 * CHEVRONS.gap)
    case 'spotlight':
      return Math.max(ABSTRACT_WIDTH.min, (widest(PARTS - 1, PARTS) + 2 * SPOTLIGHT.pad) / SPOTLIGHT.findingShare, (2 * (widest(0, PARTS - 1) + SPOTLIGHT.pad) + 2 * SPOTLIGHT.gap) / (1 - SPOTLIGHT.findingShare))
  }
}

function partWidths(look: AbstractLook, width: number, originX: number, contents: readonly { step: FabricObject; box: Box }[]): number[] {
  return assignParts(look, width, originX, contents).map((step) => contents.find((content) => content.step === step)?.box.width ?? 0)
}

function drawnWidth(settings: AbstractSettings, originX: number, contents: readonly { step: FabricObject; box: Box }[]): number {
  return Math.min(ABSTRACT_WIDTH.max, Math.max(settings.width, narrowestWidth(settings.look, partWidths(settings.look, settings.width, originX, contents))))
}

export function assignParts(look: AbstractLook, width: number, originX: number, contents: readonly { step: FabricObject; box: Box }[]): (FabricObject | undefined)[] {
  const middles = slotsFor(look, width).map((slot) => originX + slot.x + slot.width / 2)
  const pairs = contents.flatMap((content) => middles.map((middle, part) => ({ content, part, distance: Math.abs(content.box.x + content.box.width / 2 - middle) }))).sort((a, b) => a.distance - b.distance)
  const parts: (FabricObject | undefined)[] = middles.map(() => undefined)
  const used = new Set<FabricObject>()
  for (const { content, part } of pairs) {
    if (used.has(content.step) || parts[part] !== undefined) continue
    parts[part] = content.step
    used.add(content.step)
  }
  return parts
}

export function abstractPlan(settings: AbstractSettings, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, origin: { x: number; y: number }): SequencePlan {
  const contents = steps.map((step) => ({ step, box: boxOf(step) }))
  const width = drawnWidth(settings, origin.x, contents)
  const assigned = assignParts(settings.look, width, origin.x, contents)
  const row = Math.max(NEW_SPACE_SIZE, ...contents.map((content) => content.box.height)) + (settings.spread ?? 0)
  const slots = slotsFor(settings.look, width).map((slot) => ({ ...slot, x: slot.x + origin.x }))
  const drawn = LOOKS[settings.look](settings, slots, row, origin, width)

  const moves = assigned.flatMap((step, i) => {
    const content = contents.find((each) => each.step === step)
    const slot = slots.at(i)
    if (!content || !slot) return []
    const middle = { x: slot.x + slot.width / 2, y: drawn.rowTop + row / 2 }
    return [{ step: content.step, dx: middle.x - (content.box.x + content.box.width / 2), dy: middle.y - (content.box.y + content.box.height / 2) }]
  })
  for (const step of steps) if (step instanceof IconSpace) tintIconSpace(step, settings.color)
  const frame = { x: origin.x, y: origin.y, width, height: drawn.height }
  return { moves, parts: drawn.parts, frame }
}

type Drawn = { parts: FabricObject[]; rowTop: number; height: number }
type DrawLook = (settings: AbstractSettings, slots: readonly Slot[], row: number, origin: { x: number; y: number }, width: number) => Drawn

const tallest = (texts: readonly (FabricText | undefined)[], least = 0) => Math.max(least, ...texts.map(heightOf))

function captionsFor(settings: AbstractSettings, slots: readonly Slot[], look: (i: number) => TextLook, inset: number): (FabricText | undefined)[] {
  return slots.map((slot, i) => (settings.captionsShown ? wrappedText(settings.captions.at(i) ?? '', look(i), slot.width - 2 * inset, runsIn(settings.captionStyles, i)) : undefined))
}

const drawCards: DrawLook = (settings, slots, row, origin, width) => {
  const { color } = settings
  const parts: FabricObject[] = []
  const title = wrappedText(settings.title, { size: 15, weight: 700, color: '#ffffff' }, width - 24, settings.titleStyles)
  const bar = Math.max(CARDS.bar, heightOf(title) + 2 * CARDS.barPad)
  parts.push(named(new Rect({ left: origin.x, top: origin.y, width, height: bar, rx: 8, ry: 8, fill: color, strokeWidth: 0, originX: 'left', originY: 'top' }), 'Title bar'))
  place(title, origin.x + width / 2, origin.y + (bar - heightOf(title)) / 2)

  const headings = slots.map((slot, i) => wrappedText(settings.headings.at(i) ?? '', { size: 13, weight: 700, color: shade(color, 0.85) }, slot.width - 2 * CARDS.side, runsIn(settings.headingStyles, i)))
  const captions = captionsFor(settings, slots, () => ({ size: 11, weight: 400, color: GRAY }), CARDS.side)
  const top = origin.y + bar + CARDS.below
  const headRoom = tallest(headings, 16)
  const rowTop = top + CARDS.pad + headRoom + CARDS.space
  const captionRoom = tallest(captions)
  const bottom = rowTop + row + (captionRoom > 0 ? CARDS.space + captionRoom : 0) + CARDS.pad + 2
  for (const [i, slot] of slots.entries()) {
    parts.push(named(new Rect({ left: slot.x, top, width: slot.width, height: bottom - top, rx: 10, ry: 10, fill: '#ffffff', stroke: color, strokeWidth: 1.5, originX: 'left', originY: 'top' }), 'Card'))
    const middle = slot.x + slot.width / 2
    place(headings.at(i), middle, top + CARDS.pad)
    place(captions.at(i), middle, rowTop + row + CARDS.space)
    const next = slots.at(i + 1)
    if (next) {
      const y = (top + bottom) / 2
      parts.push(named(arrowPath(new Point(slot.x + slot.width + 6, y), new Point(next.x - 6, y), color, 10, 12, 24), 'Arrow'))
    }
  }
  parts.push(...words(title, headings, captions))
  return { parts, rowTop, height: bottom - origin.y }
}

const drawChevrons: DrawLook = (settings, slots, row, origin, width) => {
  const { color } = settings
  const parts: FabricObject[] = []
  const title = wrappedText(settings.title, { size: 19, weight: 700, color: INK, align: 'left' }, width, settings.titleStyles)
  place(title, origin.x, origin.y, false)
  const ruleY = origin.y + heightOf(title) + 6
  parts.push(named(new Rect({ left: origin.x, top: ruleY, width, height: CHEVRONS.rule, fill: color, strokeWidth: 0, originX: 'left', originY: 'top' }), 'Rule'))

  const tints = [0.45, 0.72, 1]
  const fills = slots.map((_, i) => wash(color, tints.at(i) ?? 1))
  const headings = slots.map((slot, i) => wrappedText(settings.headings.at(i) ?? '', { size: 12, weight: 700, color: inkOn(fills.at(i) ?? color, color), upper: true }, slot.width - 2 * CHEVRONS.point - 8, runsIn(settings.headingStyles, i)))
  const chevronTop = ruleY + CHEVRONS.rule + 14
  const chevron = Math.max(CHEVRONS.chevron, tallest(headings) + 14)
  const rowTop = chevronTop + chevron + CHEVRONS.below
  const captions = captionsFor(settings, slots, () => ({ size: 11, weight: 400, color: INK }), 4)
  const captionRoom = tallest(captions)
  for (const [i, slot] of slots.entries()) {
    const notch = i === 0 ? 0 : CHEVRONS.point
    const tip = i === slots.length - 1 ? 0 : CHEVRONS.point
    const [x, y, w, h] = [slot.x, chevronTop, slot.width, chevron]
    const path = `M ${x} ${y} H ${x + w - tip} L ${x + w} ${y + h / 2} L ${x + w - tip} ${y + h} H ${x} L ${x + notch} ${y + h / 2} Z`
    parts.push(named(new Path(path, { fill: fills.at(i) ?? color, strokeWidth: 0, objectCaching: false }), 'Chevron'))
    const heading = headings.at(i)
    place(heading, x + w / 2 + (notch - tip) / 4, y + (h - heightOf(heading)) / 2)
    place(captions.at(i), x + w / 2, rowTop + row + 10)
  }
  parts.push(...words(title, headings, captions))
  const bottom = rowTop + row + (captionRoom > 0 ? 10 + captionRoom : 0) + 4
  return { parts, rowTop, height: bottom - origin.y }
}

const drawSpotlight: DrawLook = (settings, slots, row, origin, width) => {
  const { color } = settings
  const parts: FabricObject[] = []
  const title = wrappedText(settings.title, { size: 15, weight: 700, color: shade(color, 0.7), align: 'left' }, width - 28, settings.titleStyles)
  const strip = Math.max(SPOTLIGHT.strip, heightOf(title) + 16)
  parts.push(named(new Rect({ left: origin.x, top: origin.y, width, height: strip, rx: 6, ry: 6, fill: wash(color, 0.1), strokeWidth: 0, originX: 'left', originY: 'top' }), 'Title strip'))
  parts.push(named(new Rect({ left: origin.x, top: origin.y, width: 5, height: strip, rx: 2, ry: 2, fill: color, strokeWidth: 0, originX: 'left', originY: 'top' }), 'Stripe'))
  place(title, origin.x + 16, origin.y + (strip - heightOf(title)) / 2, false)

  const top = origin.y + strip + SPOTLIGHT.below
  const last = slots.length - 1
  const headings = slots.map((slot, i) => wrappedText(settings.headings.at(i) ?? '', { size: i === last ? 14 : 12, weight: 700, color: i === last ? shade(color, 0.7) : INK, align: 'left' }, slot.width - SPOTLIGHT.pad - SPOTLIGHT.badge - 6 - 8, runsIn(settings.headingStyles, i)))
  const lineY = top + Math.max(SPOTLIGHT.badge, tallest(headings) / 2) + 7
  const rowTop = lineY + Math.max(SPOTLIGHT.badge, tallest(headings) / 2) + 14
  const captions = captionsFor(settings, slots, (i) => (i === last ? { size: 12, weight: 600, color: shade(color, 0.7) } : { size: 11, weight: 400, color: GRAY }), 8)
  const captionRoom = tallest(captions)
  const bottom = rowTop + row + (captionRoom > 0 ? 10 + captionRoom : 0) + 14
  const finding = slots.at(last)
  if (finding) parts.push(named(new Rect({ left: finding.x, top, width: finding.width, height: bottom - top, rx: 12, ry: 12, fill: wash(color, 0.1), stroke: color, strokeWidth: 2, originX: 'left', originY: 'top' }), 'Finding card'))
  const line = wash(color, 0.6)
  for (const [i, slot] of slots.entries()) {
    const badge = slot.x + SPOTLIGHT.pad
    const on = i === last
    parts.push(named(new Rect({ left: badge, top: lineY, width: 2 * SPOTLIGHT.badge, height: 2 * SPOTLIGHT.badge, rx: SPOTLIGHT.badge, ry: SPOTLIGHT.badge, fill: on ? color : '#ffffff', stroke: color, strokeWidth: 1.5, originX: 'center', originY: 'center' }), 'Badge'))
    const number = new FabricText(String(i + 1), textOptions({ size: 11, weight: 700, color: on ? '#ffffff' : color }))
    place(number, badge, lineY - number.height / 2)
    parts.push(named(number, `Number ${i + 1}`))
    const heading = headings.at(i)
    place(heading, badge + SPOTLIGHT.badge + 6, lineY - heightOf(heading) / 2, false)
    place(captions.at(i), slot.x + slot.width / 2, rowTop + row + 10)
    const next = slots.at(i + 1)
    if (next) {
      const from = badge + SPOTLIGHT.badge + 6 + (heading?.width ?? 0) + 8
      const to = next.x + SPOTLIGHT.pad - SPOTLIGHT.badge - 4
      if (to - from >= 12) parts.push(named(new Path(`M ${from} ${lineY} H ${to} M ${to - 6} ${lineY - 4} L ${to} ${lineY} L ${to - 6} ${lineY + 4}`, { fill: '', stroke: line, strokeWidth: 1.5, strokeLineCap: 'round', strokeLineJoin: 'round', objectCaching: false }), 'Arrow'))
    }
  }
  parts.push(...words(title, headings, captions))
  return { parts, rowTop, height: bottom - origin.y }
}

const LOOKS: Record<AbstractLook, DrawLook> = { cards: drawCards, chevrons: drawChevrons, spotlight: drawSpotlight }

export function contentBoxOf(object: FabricObject): Box {
  if (object instanceof IconSpace) return spaceBox(object)
  if (object instanceof ContentSpace) return contentBox(object)
  const rect = object.getBoundingRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

export function emptySpaceFor(index: number, middle: { x: number; y: number }, color: string): FabricObject {
  if (index === PARTS - 1) return buildContentSpace({ x: middle.x - NEW_CHART_SPACE.width / 2, y: middle.y - NEW_CHART_SPACE.height / 2 }, NEW_CHART_SPACE)
  return buildIconSpace({ x: middle.x - NEW_SPACE_SIZE / 2, y: middle.y - NEW_SPACE_SIZE / 2 }, undefined, color)
}

export function partMiddles(block: AbstractBlock, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box): { x: number; y: number }[] {
  const settings = abstractSettingsOf(block)
  const origin = sequenceBox(block)
  const plan = abstractPlan(settings, steps, boxOf, origin)
  const width = plan.frame.width
  const row = Math.max(NEW_SPACE_SIZE, ...steps.map((step) => boxOf(step).height)) + (settings.spread ?? 0)
  const rowTop = LOOKS[settings.look](settings, slotsFor(settings.look, width).map((slot) => ({ ...slot, x: slot.x + origin.x })), row, origin, width).rowTop
  return slotsFor(settings.look, width).map((slot) => ({ x: origin.x + slot.x + slot.width / 2, y: rowTop + row / 2 }))
}

export function emptyParts(block: AbstractBlock, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box): number[] {
  const settings = abstractSettingsOf(block)
  const origin = sequenceBox(block)
  const width = drawnWidth(settings, origin.x, steps.map((step) => ({ step, box: boxOf(step) })))
  return assignParts(settings.look, width, origin.x, steps.map((step) => ({ step, box: boxOf(step) })))
    .map((step, i) => (step ? -1 : i))
    .filter((i) => i >= 0)
}

export function buildAbstract(look: AbstractLook, center: { x: number; y: number }, area?: { width: number; height: number }): { block: AbstractBlock; spaces: FabricObject[] } {
  const width = area ? Math.min(ABSTRACT_WIDTH.max, Math.max(ABSTRACT_WIDTH.min, area.width)) : DEFAULT_ABSTRACT.width
  const settings: AbstractSettings = { ...DEFAULT_ABSTRACT, look, width, headings: [...DEFAULT_ABSTRACT.headings], captions: [...DEFAULT_ABSTRACT.captions] }
  const block = new AbstractBlock([new Rect({ left: 0, top: 0, width: 1, height: 1, fill: 'rgba(0,0,0,0)', strokeWidth: 0, originX: 'left', originY: 'top' })], { lockRotation: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
  block.abstract = settings
  const slots = slotsFor(look, settings.width)
  const spaces = slots.map((slot, i) => emptySpaceFor(i, { x: slot.x + slot.width / 2, y: 100 }, settings.color))
  const move: Mover = (step, dx, dy) => {
    step.set({ left: step.left + dx, top: step.top + dy })
    step.setCoords()
  }
  layOutSequence(block, spaces, contentBoxOf, undefined, move)
  const placed = sequenceBox(block)
  const dx = center.x - (placed.x + placed.width / 2)
  const dy = center.y - (placed.y + placed.height / 2)
  for (const object of [block, ...spaces]) move(object, dx, dy)
  return { block, spaces }
}

export function takeWidthFromScale(block: AbstractBlock, originX: 'left' | 'center' | 'right' = 'left'): boolean {
  const sx = Math.abs(block.scaleX)
  if (sx === 1 && block.scaleY === 1) return false
  const box = sequenceBox(block)
  const settings = abstractSettingsOf(block)
  const width = Math.min(ABSTRACT_WIDTH.max, Math.max(ABSTRACT_WIDTH.min, block.narrowest ?? 0, settings.width + block.width * (sx - 1)))
  block.abstract = { ...settings, width }
  const left = originX === 'right' ? box.x + box.width - width : originX === 'center' ? box.x + box.width / 2 - width / 2 : box.x
  block.set({ scaleX: 1, scaleY: 1 })
  const now = sequenceBox(block)
  block.set({ left: block.left + left - now.x, top: block.top + box.y - now.y })
  block.setCoords()
  return true
}
