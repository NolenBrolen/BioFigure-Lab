import { tFor } from '@biofigure-lab/i18n'
import { type FabricText, Path, Point, Rect, classRegistry, type FabricObject } from 'fabric'

import { DEFAULT_FONT, fontStack } from './fonts'
import { IconSpace, NEW_SPACE_SIZE, buildIconSpace, spaceBox } from './icon-space'
import { wash, type Box } from './panel-block'
import { filterRunsIn, insertRunsIn, runListOf, runsIn, scriptText, trimmedRuns, type RunList, type ScriptRun } from './script-text'
import { DEFAULT_SEQUENCE, SequenceBlock, arrowPath, sequenceBox, sequenceSettingsOf, type Say, type SequencePlan, type SequenceSettings } from './sequence-block'

const tc = tFor('canvas')

export type PathwayLook = 'cutout' | 'cards' | 'bands'

export type PathwaySettings = {
  look: PathwayLook
  color: string
  width: number
  ligand: boolean
  nuclear: number
  roles: string[]
  verbs: string[]
  roleStyles?: RunList
  verbStyles?: RunList
  spread?: number
}

export const PATHWAY_LOOKS: readonly { id: PathwayLook; name: string }[] = [
  { id: 'cutout', get name() { return tc('pathwayLooks.cutout') } },
  { id: 'cards', get name() { return tc('pathwayLooks.cards') } },
  { id: 'bands', get name() { return tc('pathwayLooks.bands') } },
]

export const DEFAULT_PATHWAY: PathwaySettings = { look: 'cutout', color: '#0072b2', width: 360, ligand: true, nuclear: 1, roles: [], verbs: [] }

export const PATHWAY_WIDTH = { min: 160, max: 1200 }

export class PathwayBlock extends SequenceBlock {
  static type = 'PathwayBlock'
  declare pathway?: PathwaySettings
  plusAt?: { x: number; y: number }

  planLayout(steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, pinned?: FabricObject): SequencePlan {
    const plan = pathwayPlan(pathwaySettingsOf(this), sequenceSettingsOf(this), steps, boxOf, pinned)
    const { frame } = plan
    this.plusAt = frame.width > 0 && frame.height > 0 ? { x: (plan.plus.x - frame.x) / frame.width - 0.5, y: (plan.plus.y - frame.y) / frame.height - 0.5 } : undefined
    return plan
  }
}
classRegistry.setClass(PathwayBlock)

export const PATHWAY_PROPERTIES = ['pathway'] as const

export const isPathway = (object: FabricObject | undefined): object is PathwayBlock => object instanceof PathwayBlock

export function pathwaySettingsOf(block: PathwayBlock): PathwaySettings {
  const saved = block.pathway
  return {
    ...DEFAULT_PATHWAY,
    ...saved,
    roles: [...(saved?.roles ?? [])],
    verbs: [...(saved?.verbs ?? [])],
    ...(saved?.roleStyles ? { roleStyles: runListOf(saved.roleStyles) } : {}),
    ...(saved?.verbStyles ? { verbStyles: runListOf(saved.verbStyles) } : {}),
  }
}

export type StepPlace = 'ligand' | 'receptor' | 'chain' | 'nucleus'

export function stepPlaces(settings: Pick<PathwaySettings, 'ligand' | 'nuclear'>, count: number): StepPlace[] {
  const ligand = settings.ligand && count >= 2
  const receptor = ligand ? 1 : 0
  const nuclear = Math.max(0, Math.min(settings.nuclear, count - receptor - 1))
  return Array.from({ length: count }, (_, i) => (i < receptor ? 'ligand' : i === receptor ? 'receptor' : i >= count - nuclear ? 'nucleus' : 'chain'))
}

export function insertIndex(settings: Pick<PathwaySettings, 'ligand' | 'nuclear'>, count: number): number {
  const places = stepPlaces(settings, count)
  const firstNuclear = places.indexOf('nucleus')
  return firstNuclear < 0 ? count : firstNuclear
}

function withRuns(settings: PathwaySettings, lists: Pick<PathwaySettings, 'roleStyles' | 'verbStyles'>): PathwaySettings {
  const next = { ...settings, ...lists }
  if (!next.roleStyles) delete next.roleStyles
  if (!next.verbStyles) delete next.verbStyles
  return next
}

export function withStepAt(settings: PathwaySettings, names: readonly string[], index: number, count: number, nameStyles?: RunList): { pathway: PathwaySettings; names: string[]; nameStyles?: RunList } {
  const chain = stepPlaces(settings, count).slice(0, index).filter((place) => place === 'chain').length
  const splice = (list: readonly string[], value: string) => {
    const next = [...list]
    while (next.length < index) next.push('')
    next.splice(index, 0, value)
    return next
  }
  const pathway: PathwaySettings = { ...settings, roles: splice(settings.roles, ''), verbs: splice(settings.verbs, '') }
  return { pathway: withRuns(pathway, { roleStyles: insertRunsIn(settings.roleStyles, index), verbStyles: insertRunsIn(settings.verbStyles, index) }), names: splice(names, `Step ${chain + 1}`), nameStyles: insertRunsIn(nameStyles, index) }
}

export function withoutSteps(settings: PathwaySettings, count: number, gone: ReadonlySet<number>): PathwaySettings {
  const places = stepPlaces(settings, count)
  const keep = <T>(list: readonly T[]) => list.filter((_, i) => !gone.has(i))
  const nuclearGone = places.filter((place, i) => place === 'nucleus' && gone.has(i)).length
  const ligandGone = places.at(0) === 'ligand' && gone.has(0)
  const nuclear = places.filter((place) => place === 'nucleus').length
  const next = { ...settings, roles: keep(settings.roles), verbs: keep(settings.verbs), ligand: settings.ligand && !ligandGone, nuclear: nuclear - nuclearGone }
  return withRuns(next, { roleStyles: filterRunsIn(settings.roleStyles, (i) => gone.has(i)), verbStyles: filterRunsIn(settings.verbStyles, (i) => gone.has(i)) })
}

const MEMBRANE_ICON_BAND = { top: 44 / 128, height: 40 / 128 }
const INK = '#27272a'
const MUTED = '#71717a'
const LIPID = '#e3cfa1'
const LIPID_EDGE = '#c9ae72'
const NUC = '#7c6bb0'
const NUC_TINT = '#f4f1fa'
const MEMBRANE_TEXT = '#8a6d2c'
const RULE = '#a1a1aa'

const GAPS: Record<PathwayLook, { arrow: number; ligand: number; intoNucleus: number }> = {
  cutout: { arrow: 30, ligand: 14, intoNucleus: 52 },
  cards: { arrow: 42, ligand: 42, intoNucleus: 76 },
  bands: { arrow: 28, ligand: 30, intoNucleus: 36 },
}
export const SPREAD = { min: 0.4, max: 4 }

export const PATHWAY_SMALLEST_STEP = 20
export const PATHWAY_TIGHT_SPREAD: Record<PathwayLook, number> = { cutout: 0.55, cards: 0.6, bands: 0.57 }

const CARD_PAD = 6

const named = <T extends FabricObject>(part: T, name: string): T => Object.assign(part, { name })

const sayOf = (texts: readonly string[], styles: RunList | undefined, index: number): Say => {
  const raw = texts.at(index) ?? ''
  return { text: raw.trim(), runs: trimmedRuns(raw, runsIn(styles, index)) }
}

function makeText(text: string, look: { size: number; weight: number; color: string; italic?: boolean; spacing?: number }, runs?: readonly ScriptRun[]): FabricText {
  return scriptText(text, runs, { fontFamily: fontStack(DEFAULT_FONT), fontSize: look.size, fontWeight: look.weight, fontStyle: look.italic ? 'italic' : 'normal', fill: look.color, charSpacing: look.spacing ?? 0, strokeWidth: 0, originX: 'left', originY: 'top' })
}

const caption = (text: string, color: string) => named(makeText(text, { size: 8.5, weight: 600, color, spacing: 80 }), text.charAt(0) + text.slice(1).toLowerCase())

function nameParts(name: Say, role: Say, left: number, middle: number, step: number): { parts: FabricText[]; width: number; height: number } {
  const parts: FabricText[] = []
  if (name.text) parts.push(Object.assign(named(makeText(name.text, { size: 11.5, weight: 600, color: INK }, name.runs), name.text), { textKey: `label:${step}` }))
  if (role.text) parts.push(Object.assign(named(makeText(role.text, { size: 10, weight: 400, color: MUTED }, role.runs), role.text), { textKey: `role:${step}` }))
  const height = parts.reduce((sum, part) => sum + part.height, 0)
  let top = middle - height / 2
  for (const part of parts) {
    part.set({ left, top })
    top += part.height
  }
  return { parts, width: Math.max(0, ...parts.map((part) => part.width)), height }
}

function bilayer(x0: number, x1: number, top: number, height: number): FabricObject[] {
  const r = Math.max(2, Math.min(3.4, height / 8))
  const step = r * 2.25
  const heads: string[] = []
  const tails: string[] = []
  for (let x = x0 + r; x <= x1 - r; x += step) {
    for (const y of [top + r, top + height - r]) heads.push(`M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`)
    const mid = top + height / 2
    tails.push(`M ${x - r * 0.32} ${top + 2 * r} V ${mid - 1} M ${x + r * 0.32} ${top + 2 * r} V ${mid - 1} M ${x - r * 0.32} ${top + height - 2 * r} V ${mid + 1} M ${x + r * 0.32} ${top + height - 2 * r} V ${mid + 1}`)
  }
  return [
    named(new Path(tails.join(' '), { fill: '', stroke: LIPID, strokeWidth: 0.9, objectCaching: false }), 'Lipid tails'),
    named(new Path(heads.join(' '), { fill: LIPID, stroke: LIPID_EDGE, strokeWidth: 0.6, objectCaching: false }), 'Lipid heads'),
  ]
}

function chevron(x: number, y1: number, y2: number, color: string): Path {
  const w = 8
  const head = Math.min(9, (y2 - y1) * 0.55)
  return named(new Path(`M ${x - w} ${y1} H ${x + w} V ${y2 - head} L ${x} ${y2} L ${x - w} ${y2 - head} Z`, { fill: color, opacity: 0.9, strokeWidth: 0, objectCaching: false }), 'Arrow')
}

function partBox(part: FabricObject): Box {
  part.setCoords()
  const rect = part.getBoundingRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

export type PathwayPlan = SequencePlan & { plus: { x: number; y: number } }

export function pathwayPlan(settings: PathwaySettings, names: Pick<SequenceSettings, 'labels' | 'labelStyles'>, steps: readonly FabricObject[], boxOf: (step: FabricObject) => Box, pinned?: FabricObject): PathwayPlan {
  const placed = steps
    .map((step) => ({ step, box: boxOf(step) }))
    .sort((a, b) => {
      const along = a.box.y + a.box.height / 2 - (b.box.y + b.box.height / 2)
      return Math.abs(along) > 0.5 ? along : a.box.x - b.box.x
    })
  const first = placed.at(0)
  if (!first) return { moves: [], parts: [], frame: { x: 0, y: 0, width: 0, height: 0 }, plus: { x: 0, y: 0 } }

  const { look, color } = settings
  const places = stepPlaces(settings, placed.length)
  const spread = Math.max(SPREAD.min, Math.min(SPREAD.max, settings.spread ?? 1))
  const base = GAPS[look]
  const gaps = { arrow: base.arrow * spread, ligand: base.ligand * spread, intoNucleus: base.intoNucleus + base.arrow * (spread - 1) }
  const gapAfter = (i: number) => (places.at(i) === 'ligand' ? gaps.ligand : places.at(i + 1) === 'nucleus' && places.at(i) !== 'nucleus' ? gaps.intoNucleus : gaps.arrow)
  const anchor = placed.find((each) => each.step === pinned) ?? first
  const column = anchor.box.x + anchor.box.width / 2
  let run = 0
  const tops = placed.map((each, i) => {
    const at = run
    run += each.box.height + gapAfter(i)
    return at
  })
  const shift = anchor.box.y - (tops.at(placed.indexOf(anchor)) ?? 0)
  const boxes = placed.map((each, i) => ({ x: column - each.box.width / 2, y: (tops.at(i) ?? 0) + shift, width: each.box.width, height: each.box.height }))
  const moves = placed.map((each, i) => {
    const box = boxes.at(i) ?? each.box
    return { step: each.step, dx: box.x - each.box.x, dy: box.y - each.box.y }
  })
  const widest = Math.max(...boxes.map((box) => box.width))
  const firstNuclear = places.indexOf('nucleus')
  const lastOutside = firstNuclear < 0 ? boxes.length - 1 : firstNuclear - 1
  const lastBox = boxes.at(-1) ?? first.box
  const receptorBox = boxes.at(places.indexOf('receptor')) ?? first.box
  const bottomOf = (box: Box) => box.y + box.height

  const left = look === 'cards' ? column - widest / 2 - CARD_PAD - 82 : column - Math.max(look === 'bands' ? 128 : 118, widest / 2 + (look === 'bands' ? 64 : 70))
  const cardLeft = column - widest / 2 - CARD_PAD
  const nameLeft = (i: number) => (look === 'cards' ? cardLeft + CARD_PAD + widest + 10 : column + (boxes.at(i)?.width ?? 0) / 2 + 14)

  const texts: FabricObject[] = []
  let rightmost = column + widest / 2
  placed.forEach((_, i) => {
    const box = boxes.at(i)
    if (!box) return
    const name = sayOf(names.labels, names.labelStyles, i)
    const role = sayOf(settings.roles, settings.roleStyles, i)
    const receptorTop = places.at(i) === 'receptor' && look === 'cutout'
    const block = nameParts(name, role, nameLeft(i), box.y + box.height / 2, i)
    if (receptorTop) for (const part of block.parts) part.set({ top: part.top - (box.y + box.height / 2) + box.y + block.height / 2 + 2 })
    texts.push(...block.parts)
    rightmost = Math.max(rightmost, nameLeft(i) + block.width)
  })
  const cardWidth = Math.max(196, rightmost + 14 - cardLeft)

  const parts: FabricObject[] = []
  const arrowX = look === 'cards' ? cardLeft + cardWidth / 2 : column
  const arrows: { from: number; to: number; i: number }[] = []
  for (let i = 0; i + 1 < boxes.length; i++) {
    const a = boxes.at(i)
    const b = boxes.at(i + 1)
    if (!a || !b) continue
    const pad = look === 'cards' ? CARD_PAD + 3 : 4
    const to = look === 'cutout' && places.at(i + 1) === 'receptor' ? b.y + b.height * 0.28 : b.y - pad
    arrows.push({ from: bottomOf(a) + pad, to, i })
  }
  const nucleusBox = (() => {
    const inside = firstNuclear < 0 ? [] : boxes.slice(firstNuclear)
    const above = boxes.at(lastOutside) ?? lastBox
    const topPad = look === 'cutout' ? 22 : look === 'cards' ? CARD_PAD + 26 : (gaps.intoNucleus - 4) / 2
    const bottomPad = look === 'cutout' ? 26 : look === 'cards' ? CARD_PAD + 14 : 14
    const firstIn = inside.at(0)
    const lastIn = inside.at(-1)
    if (firstIn && lastIn) return { top: firstIn.y - topPad, bottom: bottomOf(lastIn) + bottomPad }
    const top = bottomOf(above) + (look === 'cards' ? CARD_PAD : 0) + gaps.arrow
    return { top, bottom: top + 44 }
  })()
  if (firstNuclear < 0) arrows.push({ from: bottomOf(lastBox) + (look === 'cards' ? CARD_PAD + 3 : 4), to: nucleusBox.top + (look === 'bands' ? 14 : 16), i: boxes.length - 1 })

  const verbs: FabricObject[] = []
  for (const { from, to, i } of arrows) {
    if (to - from < 6) continue
    parts.push(look === 'bands' ? chevron(arrowX, from, to, color) : named(arrowPath(new Point(arrowX, from), new Point(arrowX, to), color, look === 'cards' ? 1.5 : 1.75, 7, 8), 'Arrow'))
    const verb = sayOf(settings.verbs, settings.verbStyles, i)
    if (!verb.text) continue
    const word = Object.assign(named(makeText(verb.text, { size: 10, weight: 400, color: MUTED, italic: true }, verb.runs), verb.text), { textKey: `verb:${i}` })
    word.set({ left: arrowX + (look === 'bands' ? 14 : 10), top: Math.min((from + to) / 2, from + 15) - word.height / 2 })
    verbs.push(word)
    rightmost = Math.max(rightmost, arrowX + 14 + word.width)
  }

  const needed = (look === 'cards' ? Math.max(cardLeft + cardWidth, rightmost) + 82 : rightmost + 18) - left
  const width = Math.max(Math.min(PATHWAY_WIDTH.max, settings.width), needed)
  const right = left + width
  const top = (boxes.at(0)?.y ?? first.box.y) - (places.at(0) === 'ligand' ? (look === 'cards' ? CARD_PAD + 14 : 14) : look === 'cards' ? 44 : 34)
  const bottom = nucleusBox.bottom + (look === 'bands' ? 0 : 12)

  const back: FabricObject[] = []
  const membraneMiddle = receptorBox.y + receptorBox.height / 2
  switch (look) {
    case 'cutout': {
      const bandTop = receptorBox.y + receptorBox.height * MEMBRANE_ICON_BAND.top
      const bandHeight = Math.max(16, receptorBox.height * MEMBRANE_ICON_BAND.height)
      back.push(...bilayer(left + 6, right - 6, bandTop, bandHeight))
      const outside = caption('OUTSIDE', MUTED)
      outside.set({ left: left + 12, top: Math.max(top + 6, bandTop - outside.height - 8) })
      const inside = caption('CYTOPLASM', MUTED)
      inside.set({ left: left + 12, top: bandTop + bandHeight + 8 })
      back.push(outside, inside)
      const h = nucleusBox.bottom - nucleusBox.top
      const r = Math.min(46, h / 2)
      const dash = [38, 5]
      back.push(named(new Rect({ left: left + 24, top: nucleusBox.top, width: width - 48, height: h, rx: r, ry: r, fill: NUC_TINT, stroke: NUC, strokeWidth: 1.75, strokeDashArray: dash, originX: 'left', originY: 'top' }), 'Nuclear envelope'))
      back.push(named(new Rect({ left: left + 29, top: nucleusBox.top + 5, width: width - 58, height: h - 10, rx: Math.max(0, r - 5), ry: Math.max(0, r - 5), fill: '', stroke: NUC, strokeOpacity: 0.55, strokeWidth: 1, strokeDashArray: dash, originX: 'left', originY: 'top' }), 'Inner envelope'))
      const word = caption('NUCLEUS', NUC)
      word.set({ left: right - 29 - Math.max(24, r * 0.75) - word.width, top: nucleusBox.bottom - 20 - word.height / 2 })
      back.push(word)
      break
    }
    case 'cards': {
      for (const y of [membraneMiddle - 2.5, membraneMiddle + 2.5]) back.push(named(new Path(`M ${left + 10} ${y} H ${right - 10}`, { fill: '', stroke: RULE, strokeWidth: 1.25, objectCaching: false }), 'Membrane'))
      const outside = caption('OUTSIDE', MUTED)
      outside.set({ left: left + 12, top: membraneMiddle - 8 - outside.height })
      const inside = caption('CYTOPLASM', MUTED)
      inside.set({ left: left + 12, top: membraneMiddle + 8 })
      const membrane = caption('MEMBRANE', MUTED)
      membrane.set({ left: right - 12 - membrane.width, top: membraneMiddle - 8 - membrane.height })
      back.push(outside, inside, membrane)
      back.push(named(new Rect({ left: left + 18, top: nucleusBox.top, width: width - 36, height: nucleusBox.bottom - nucleusBox.top, rx: 14, ry: 14, fill: NUC_TINT, stroke: NUC, strokeWidth: 1.25, strokeDashArray: [5, 4], originX: 'left', originY: 'top' }), 'Nucleus'))
      const word = caption('NUCLEUS', NUC)
      word.set({ left: left + 30, top: nucleusBox.top + 8 })
      back.push(word)
      boxes.forEach((box, i) => {
        const receptor = places.at(i) === 'receptor'
        back.push(named(new Rect({ left: cardLeft, top: box.y - CARD_PAD, width: cardWidth, height: box.height + 2 * CARD_PAD, rx: 10, ry: 10, fill: receptor ? wash(color, 0.1) : '#ffffff', stroke: color, strokeWidth: 1.25, originX: 'left', originY: 'top' }), 'Card'))
      })
      break
    }
    case 'bands': {
      const memTop = receptorBox.y
      const memBottom = bottomOf(receptorBox)
      const rail = left + 30
      const band = (y0: number, y1: number, fill: string, name: string) => named(new Rect({ left, top: y0, width, height: Math.max(0, y1 - y0), fill, strokeWidth: 0, originX: 'left', originY: 'top' }), name)
      back.push(band(top, memTop, '#fafafa', 'Outside band'), band(memTop, memBottom, '#f6efdc', 'Membrane band'), band(memBottom, nucleusBox.top, wash(color, 0.07), 'Cytoplasm band'), band(nucleusBox.top, bottom, NUC_TINT, 'Nucleus band'))
      for (const y of [memTop, memBottom]) back.push(named(new Path(`M ${left + 0.5} ${y} H ${right - 0.5}`, { fill: '', stroke: LIPID_EDGE, strokeWidth: 1, objectCaching: false }), 'Membrane edge'))
      back.push(named(new Path(`M ${left + 0.5} ${nucleusBox.top} H ${right - 0.5}`, { fill: '', stroke: NUC, strokeOpacity: 0.5, strokeWidth: 1, strokeDashArray: [4, 3], objectCaching: false }), 'Nucleus edge'))
      back.push(named(new Path(`M ${rail} ${top} V ${bottom}`, { fill: '', stroke: '#e4e4e7', strokeWidth: 1, objectCaching: false }), 'Rail'))
      const railName = (text: string, y0: number, y1: number, fill: string) => {
        const word = caption(text, fill)
        if (word.width + 8 > y1 - y0) return
        word.set({ originX: 'center', originY: 'center', angle: -90, left: left + 15, top: (y0 + y1) / 2 })
        back.push(word)
      }
      railName('OUTSIDE', top, memTop, MUTED)
      railName('MEMBRANE', memTop, memBottom, MEMBRANE_TEXT)
      railName('CYTOPLASM', memBottom, nucleusBox.top, color)
      railName('NUCLEUS', nucleusBox.top, bottom, NUC)
      break
    }
  }

  const above = boxes.at(lastOutside) ?? lastBox
  const plus = { x: arrowX - 22, y: (bottomOf(above) + (boxes.at(firstNuclear)?.y ?? nucleusBox.top + 16)) / 2 }
  const frame = { x: left, y: top, width, height: bottom - top }
  const all = [...back, ...parts, ...texts, ...verbs]
  const reach = all.map(partBox)
  const x1 = Math.max(frame.x + frame.width, ...reach.map((box) => box.x + box.width))
  const y1 = Math.max(frame.y + frame.height, ...reach.map((box) => box.y + box.height))
  return { moves, parts: all, frame: { ...frame, width: x1 - frame.x, height: y1 - frame.y }, plus }
}

const START = {
  names: ['Ligand', 'Receptor', 'Step 1', 'Step 2', 'Target gene'],
  sizes: [48, 84, NEW_SPACE_SIZE * 0.9, NEW_SPACE_SIZE * 0.9, NEW_SPACE_SIZE * 0.9],
}

export function buildPathway(look: PathwayLook, center: { x: number; y: number }): { pathway: PathwayBlock; spaces: IconSpace[] } {
  let y = 0
  const spaces = START.sizes.map((size) => {
    const space = buildIconSpace({ x: -size / 2, y }, { width: size, height: size })
    y += size + 30
    return space
  })
  const box = (step: FabricObject) => (step instanceof IconSpace ? spaceBox(step) : { x: step.left, y: step.top, width: step.width, height: step.height })
  const settings = { ...DEFAULT_SEQUENCE, direction: 'down' as const, labels: [...START.names] }
  const pathway = new PathwayBlock([new Rect({ width: 1, height: 1, fill: 'rgba(0,0,0,0)', strokeWidth: 0 })], { lockRotation: true, lockScalingX: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
  pathway.sequence = settings
  pathway.pathway = { ...DEFAULT_PATHWAY, look }
  const plan = pathway.planLayout(spaces, box)
  for (const { step, dx, dy } of plan.moves) {
    step.set({ left: step.left + dx, top: step.top + dy })
    step.setCoords()
  }
  pathway.set({ scaleX: 1, scaleY: 1 })
  pathway.removeAll()
  pathway.add(new Rect({ left: plan.frame.x, top: plan.frame.y, width: plan.frame.width, height: plan.frame.height, fill: 'rgba(0,0,0,0)', strokeWidth: 0, originX: 'left', originY: 'top' }), ...plan.parts)
  const now = sequenceBox(pathway)
  pathway.set({ left: pathway.left + plan.frame.x - now.x, top: pathway.top + plan.frame.y - now.y })
  pathway.setCoords()
  const area = sequenceBox(pathway)
  const dx = center.x - (area.x + area.width / 2)
  const dy = center.y - (area.y + area.height / 2)
  for (const object of [pathway, ...spaces]) {
    object.set({ left: object.left + dx, top: object.top + dy })
    object.setCoords()
  }
  return { pathway, spaces }
}
