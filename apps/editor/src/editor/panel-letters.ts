import { tFor } from '@biofigure-lab/i18n'

const tc = tFor('canvas')

export type LetterStyle = 'capital' | 'small' | 'brackets' | 'stop'
export type LetterNumbering = 'start' | 'continue'

export type SlideLetters = {
  style: LetterStyle
  bold: boolean
  size: number
  numbering: LetterNumbering
}

export const PX_PER_PT = 96 / 72

export const DEFAULT_LETTERS: SlideLetters = { style: 'capital', bold: true, size: 10.5, numbering: 'start' }
export const LETTER_SIZE_RANGE = { min: 6, max: 24 }

export const LETTER_STYLES: readonly { id: LetterStyle; name: string }[] = [
  { id: 'capital', get name() { return tc('letterStyles.capital') } },
  { id: 'small', get name() { return tc('letterStyles.small') } },
  { id: 'brackets', get name() { return tc('letterStyles.brackets') } },
  { id: 'stop', get name() { return tc('letterStyles.stop') } },
]

export type LetterLook = { bold: boolean; px: number }
export const lookOfLetters = (letters: SlideLetters): LetterLook => ({ bold: letters.bold, px: Math.round(letters.size * PX_PER_PT * 100) / 100 })
export const DEFAULT_LOOK: LetterLook = lookOfLetters(DEFAULT_LETTERS)
export const sameLook = (a: LetterLook | undefined, b: LetterLook | undefined) => (a ?? DEFAULT_LOOK).bold === (b ?? DEFAULT_LOOK).bold && Math.abs((a ?? DEFAULT_LOOK).px - (b ?? DEFAULT_LOOK).px) < 0.005

export const letterRoom = (px: number): number => Math.max(14, Math.round((px * 20) / DEFAULT_LOOK.px))

export function letterName(index: number, style: LetterStyle): string {
  const name = index < 26 ? String.fromCharCode(65 + index) : String.fromCharCode(65 + Math.floor(index / 26) - 1) + String.fromCharCode(65 + (index % 26))
  switch (style) {
    case 'capital':
      return name
    case 'small':
      return name.toLowerCase()
    case 'brackets':
      return `(${name})`
    case 'stop':
      return `${name}.`
  }
}

export type LetterContext = {
  slide: number
  first: boolean
  continueAt: number
  previousStyle: LetterStyle
}
export const FIRST_SLIDE: LetterContext = { slide: 1, first: true, continueAt: 0, previousStyle: 'capital' }

export const startIndexOf = (letters: SlideLetters, context: LetterContext): number => (context.first || letters.numbering === 'start' ? 0 : context.continueAt)

type Saved = { type?: unknown; visible?: unknown; panel?: { letter?: unknown }; grid?: { letters?: unknown; bold?: unknown; upper?: unknown }; gridLetters?: unknown }

const isStyle = (value: unknown): value is LetterStyle => LETTER_STYLES.some((style) => style.id === value)

export function readLetters(value: unknown): SlideLetters | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const saved = value as Partial<Record<keyof SlideLetters, unknown>>
  return {
    style: isStyle(saved.style) ? saved.style : DEFAULT_LETTERS.style,
    bold: typeof saved.bold === 'boolean' ? saved.bold : DEFAULT_LETTERS.bold,
    size: typeof saved.size === 'number' && saved.size > 0 ? Math.min(LETTER_SIZE_RANGE.max, Math.max(LETTER_SIZE_RANGE.min, saved.size)) : DEFAULT_LETTERS.size,
    numbering: saved.numbering === 'continue' ? 'continue' : 'start',
  }
}

const savedObjects = (canvas: unknown): Saved[] => {
  const objects = typeof canvas === 'object' && canvas !== null ? (canvas as { objects?: unknown }).objects : undefined
  return Array.isArray(objects) ? (objects as Saved[]) : []
}

export function legacyLetters(canvas: unknown): SlideLetters {
  const grid = savedObjects(canvas).find((object) => object.type === 'GridBlock')?.grid
  if (!grid) return DEFAULT_LETTERS
  return { ...DEFAULT_LETTERS, style: grid.upper === false ? 'small' : 'capital', bold: grid.bold !== false }
}

export function countLetters(canvas: unknown): number {
  let count = 0
  for (const object of savedObjects(canvas)) {
    if (object.visible === false) continue
    if (object.type === 'GridBlock') {
      if (object.grid?.letters !== false && Array.isArray(object.gridLetters)) count += object.gridLetters.length
    } else if (object.type === 'PanelBlock' && object.panel?.letter === true) count += 1
  }
  return count
}

export function lettersOfCanvas(canvas: unknown): SlideLetters {
  const own = typeof canvas === 'object' && canvas !== null ? readLetters((canvas as { letters?: unknown }).letters) : undefined
  return own ?? legacyLetters(canvas)
}

export function newSlideCanvas(previous: string | undefined): string {
  const { style, bold, size } = lettersOfCanvas(parse(previous))
  return JSON.stringify({ objects: [], letters: { style, bold, size, numbering: 'start' } })
}

const parse = (text: string | undefined): unknown => {
  if (!text) return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

export function letterContexts(canvases: readonly (string | undefined)[]): LetterContext[] {
  const contexts: LetterContext[] = []
  let end = 0
  let style: LetterStyle = DEFAULT_LETTERS.style
  for (const [i, text] of canvases.entries()) {
    const canvas = parse(text)
    const letters = lettersOfCanvas(canvas)
    const context: LetterContext = { slide: i + 1, first: i === 0, continueAt: i === 0 ? 0 : end, previousStyle: style }
    contexts.push(context)
    end = startIndexOf(letters, context) + countLetters(canvas)
    style = letters.style
  }
  return contexts
}

export type LettersInfo = SlideLetters & {
  slide: number
  first: boolean
  startAt: string
  goOnAt: string
}

export const lettersInfo = (letters: SlideLetters, context: LetterContext): LettersInfo => ({
  ...letters,
  slide: context.slide,
  first: context.first,
  startAt: letterName(0, letters.style),
  goOnAt: letterName(context.continueAt, letters.style),
})
