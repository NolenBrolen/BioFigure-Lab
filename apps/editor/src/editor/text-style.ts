import { SCRIPT_SCALE, SCRIPT_SHIFT, type Script } from '@biofigure-lab/ui/lib/script-runs'
import { IText, type TextStyleDeclaration } from 'fabric'

import { fontByName, fontOf, fontStack, nearestWeight } from './fonts'

/*
 * While typing, Ctrl+Arrow jumps a word and Ctrl+Shift+Arrow selects one, as
 * in other Windows and Linux programs. Fabric only knows the Mac's Alt+Arrow.
 */
// eslint-disable-next-line @typescript-eslint/unbound-method
const fabricMove = IText.prototype._move
IText.prototype._move = function (this: IText, event, prop, direction) {
  const wordKey = event.altKey || (event.ctrlKey && !event.metaKey)
  return fabricMove.call(this, { altKey: wordKey, metaKey: event.metaKey, keyCode: event.keyCode } as KeyboardEvent, prop, direction)
}

export type { Script }
export type TextAlign = 'left' | 'center' | 'right' | 'justify'

export type TextStyle = {
  font: string
  weight: number
  bold: boolean
  italic: boolean
  underline: boolean
  strikethrough: boolean
  script: Script
  size: number
  color: string
  highlight: string
  align: TextAlign
  lineSpacing: number
  letterSpacing: number
}

export const DEFAULT_TEXT_STYLE: TextStyle = {
  font: 'Inter',
  weight: 400,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  script: 'none',
  size: 16,
  color: '#1f2937',
  highlight: '',
  align: 'left',
  lineSpacing: 1.16,
  letterSpacing: 0,
}

export { SCRIPT_SCALE }

type CharStyle = TextStyleDeclaration & { script?: Exclude<Script, 'none'>; baseWeight?: number }
type WithBase = { baseWeight?: number }

export const boldWeight = (weight: number): number => Math.min(900, Math.max(700, weight + 300))

export const drawnWeight = (style: Pick<TextStyle, 'weight' | 'bold'>): number => nearestWeight(style.bold ? boldWeight(style.weight) : style.weight)

const weightLook = (weight: number, bold: boolean) => ({ fontWeight: drawnWeight({ weight, bold }), baseWeight: bold ? weight : undefined })

const PARAGRAPH = ['align', 'lineSpacing', 'letterSpacing'] as const

const CHAR_PROPS = {
  font: 'fontFamily',
  italic: 'fontStyle',
  underline: 'underline',
  strikethrough: 'linethrough',
  color: 'fill',
  highlight: 'textBackgroundColor',
} as const

const weightOf = (value: unknown): number => (value === 'bold' ? 700 : typeof value === 'number' ? value : Number.parseInt(String(value), 10) || 400)

const hex = (value: unknown): string => (typeof value === 'string' ? value : '')

function range(text: IText): { start: number; end: number; whole: boolean } {
  const length = text.text.length
  if (text.isEditing && text.selectionStart !== text.selectionEnd) {
    return { start: text.selectionStart, end: text.selectionEnd, whole: text.selectionStart === 0 && text.selectionEnd === length }
  }
  return { start: 0, end: length, whole: true }
}

const charsIn = (text: IText, start: number, end: number): CharStyle[] =>
  end > start ? (text.getSelectionStyles(start, end, true)) : [text.getStyleAtPosition(Math.max(0, start - 1), true)]

const baseSize = (char: CharStyle, fallback: number) => (char.script ? (char.fontSize ?? fallback) / SCRIPT_SCALE : (char.fontSize ?? fallback))

export function readTextStyle(text: IText): TextStyle {
  const { start, end } = range(text)
  const chars = charsIn(text, start, end)
  const first = chars[0] ?? {}
  const own = text.getStyleAtPosition(end > start ? start : Math.max(0, start - 1)) as CharStyle
  const base = own.fontWeight !== undefined ? own.baseWeight : (text as IText & WithBase).baseWeight
  const script = chars.every((char) => char.script === first.script) ? (first.script ?? 'none') : 'none'
  return {
    font: fontOf(first.fontFamily ?? text.fontFamily).name,
    weight: base ?? weightOf(first.fontWeight ?? text.fontWeight),
    bold: base !== undefined,
    italic: (first.fontStyle ?? text.fontStyle) === 'italic',
    underline: Boolean(first.underline ?? text.underline),
    strikethrough: Boolean(first.linethrough ?? text.linethrough),
    script,
    size: Math.round(baseSize(first, text.fontSize) * 100) / 100,
    color: hex(first.fill ?? text.fill),
    highlight: hex(first.textBackgroundColor ?? text.textBackgroundColor),
    align: (['left', 'center', 'right', 'justify'] as const).find((align) => align === text.textAlign) ?? 'left',
    lineSpacing: text.lineHeight,
    letterSpacing: text.charSpacing,
  }
}

function fabricValue(key: keyof typeof CHAR_PROPS, value: TextStyle[keyof typeof CHAR_PROPS]): unknown {
  if (key === 'font') return fontStack(fontByName(value as string) ?? fontOf(undefined))
  if (key === 'italic') return value ? 'italic' : 'normal'
  return value
}

export const scriptLook = (script: Script, size: number): CharStyle =>
  script === 'none' ? { fontSize: size, deltaY: 0, script: undefined } : { fontSize: size * SCRIPT_SCALE, deltaY: size * SCRIPT_SHIFT[script], script }

function clearChars(text: IText, props: readonly string[]): void {
  for (const line of Object.values(text.styles)) {
    for (const [index, char] of Object.entries(line)) {
      const own = char as Record<string, unknown>
      for (const prop of props) delete own[prop]
      if (Object.keys(own).length === 0) delete line[Number(index)]
    }
  }
}

/**
 * Text never keeps a stretch of its own (BIO-284): its size is `fontSize`, which is what the Text panel shows
 * and sets. A stretch it picked up from a group it was in (Ungroup hands the group's stretch to its parts) is
 * folded into the font size, so it looks the same but the panel's number is what is drawn. What is left of the
 * stretch is only any difference between width and height, kept in `scaleX`.
 */
export function foldTextScale(text: IText): void {
  const scale = Math.abs(text.scaleY || 1)
  if (scale === 1 && text.scaleY === 1) return
  const sign = Math.sign(text.scaleY || 1)
  text.set({ fontSize: Math.round(text.fontSize * scale * 100) / 100, scaleX: (text.scaleX || 1) / scale, scaleY: sign })
  for (const line of Object.values(text.styles)) {
    for (const char of Object.values(line) as CharStyle[]) {
      if (char.fontSize !== undefined) char.fontSize *= scale
      if (char.deltaY !== undefined) char.deltaY *= scale
    }
  }
  text.set('dirty', true)
}

export function applyTextStyle(text: IText, change: Partial<TextStyle>, only?: { start: number; end: number }): void {
  const { start, end, whole } = only ? { ...only, whole: only.start === 0 && only.end === text.text.length } : range(text)
  for (const key of PARAGRAPH) {
    const value = change[key]
    if (value === undefined) continue
    text.set(key === 'align' ? { textAlign: value } : key === 'lineSpacing' ? { lineHeight: value } : { charSpacing: value })
  }

  const charChange: Record<string, unknown> = {}
  for (const key of Object.keys(CHAR_PROPS) as (keyof typeof CHAR_PROPS)[]) {
    if (change[key] !== undefined) charChange[CHAR_PROPS[key]] = fabricValue(key, change[key])
  }
  if (Object.keys(charChange).length > 0) {
    if (whole) {
      text.set(charChange)
      clearChars(text, Object.keys(charChange))
    } else {
      text.setSelectionStyles(charChange, start, end)
    }
  }

  if (change.weight !== undefined || change.bold !== undefined) changeWeight(text, change, start, end, whole)

  if (change.size !== undefined || change.script !== undefined) {
    if (whole && change.size !== undefined) {
      const ratio = change.size / text.fontSize
      text.set({ fontSize: change.size })
      for (const line of Object.values(text.styles)) {
        for (const char of Object.values(line) as CharStyle[]) {
          if (char.script) Object.assign(char, scriptLook(char.script, (char.fontSize ?? 0) / SCRIPT_SCALE * ratio))
          else delete char.fontSize
        }
      }
    }
    if (change.script !== undefined || !whole) {
      const chars = charsIn(text, start, end)
      for (let i = start; i < end; i++) {
        const char = chars.at(i - start) ?? {}
        const size = change.size ?? baseSize(char, text.fontSize)
        const script = change.script ?? char.script ?? 'none'
        const look = scriptLook(script, size)
        text.setSelectionStyles(look, i, i + 1)
        if (script === 'none') clearOne(text, i, ['script', ...(size === text.fontSize ? ['fontSize'] : []), 'deltaY'])
      }
    }
  }
  text.initDimensions()
  text.setCoords()
  text.set('dirty', true)
}

function changeWeight(text: IText, change: Partial<TextStyle>, start: number, end: number, whole: boolean): void {
  const next = (fontWeight: unknown, base: number | undefined) =>
    weightLook(change.weight ?? base ?? weightOf(fontWeight), change.bold ?? base !== undefined)
  if (whole) {
    const box = text as IText & WithBase
    text.set(next(text.fontWeight, box.baseWeight))
    for (const line of Object.values(text.styles)) {
      for (const char of Object.values(line) as CharStyle[]) {
        if (char.fontWeight === undefined) continue
        if (change.weight !== undefined) {
          delete char.fontWeight
          delete char.baseWeight
        } else Object.assign(char, next(char.fontWeight, char.baseWeight))
        if (char.baseWeight === undefined) delete char.baseWeight
      }
    }
    if (box.baseWeight === undefined) delete box.baseWeight
    return
  }
  for (let i = start; i < end; i++) {
    const own = text.getStyleAtPosition(i) as CharStyle
    const mine = own.fontWeight !== undefined
    const look = next(mine ? own.fontWeight : text.fontWeight, mine ? own.baseWeight : (text as IText & WithBase).baseWeight)
    text.setSelectionStyles(look, i, i + 1)
    if (look.baseWeight === undefined) clearOne(text, i, ['baseWeight'])
  }
}

function clearOne(text: IText, index: number, props: readonly string[]): void {
  const { lineIndex, charIndex } = text.get2DCursorLocation(index, true)
  const line = text.styles[lineIndex]
  const own = line?.[charIndex] as Record<string, unknown> | undefined
  if (!line || !own) return
  for (const prop of props) delete own[prop]
  if (Object.keys(own).length === 0) delete line[charIndex]
}

export const toggledScript = (current: Script, pressed: Exclude<Script, 'none'>): Script => (current === pressed ? 'none' : pressed)

export function insertSymbol(text: IText, symbol: string): void {
  const start = text.isEditing ? text.selectionStart : text.text.length
  const end = text.isEditing ? text.selectionEnd : start
  const style = start > 0 ? [{ ...text.getStyleAtPosition(start - 1) }] : undefined
  text.insertChars(symbol, style ? [...symbol].map(() => ({ ...style[0] })) : undefined, start, end)
  const after = start + symbol.length
  text.selectionStart = after
  text.selectionEnd = after
  text.initDimensions()
  text.setCoords()
  text.set('dirty', true)
  if (text.isEditing && text.hiddenTextarea) {
    // Keep Fabric's hidden typing field in step, or the next key press undoes this.
    text.hiddenTextarea.value = text.text
    text._updateTextarea()
  }
}

export type TextSnapshot = { props: Record<string, unknown>; styles: IText['styles'] }

const SNAPSHOT_PROPS = ['fontFamily', 'fontWeight', 'baseWeight', 'fontStyle', 'fontSize', 'underline', 'linethrough', 'fill', 'textBackgroundColor', 'textAlign', 'lineHeight', 'charSpacing'] as const

export function snapshotText(text: IText): TextSnapshot {
  return { props: Object.fromEntries(SNAPSHOT_PROPS.map((prop) => [prop, text.get(prop)])), styles: structuredClone(text.styles) }
}

export function restoreText(text: IText, snapshot: TextSnapshot): void {
  text.set({ ...snapshot.props, styles: structuredClone(snapshot.styles) })
  text.initDimensions()
  text.setCoords()
  text.set('dirty', true)
}

export function textFaces(text: IText): { font: string; weight: number; italic: boolean }[] {
  const faces = new Map<string, { font: string; weight: number; italic: boolean }>()
  const add = (family: string | undefined, weight: unknown, style: unknown) => {
    const face = { font: fontOf(family ?? text.fontFamily).name, weight: weightOf(weight ?? text.fontWeight), italic: (style ?? text.fontStyle) === 'italic' }
    faces.set(`${face.font}/${face.weight}/${face.italic}`, face)
  }
  add(undefined, undefined, undefined)
  for (const line of Object.values(text.styles)) for (const char of Object.values(line) as CharStyle[]) add(char.fontFamily, char.fontWeight, char.fontStyle)
  return [...faces.values()]
}
