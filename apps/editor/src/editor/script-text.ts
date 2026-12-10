import { FabricText, util, type IText, type TextStyleDeclaration } from 'fabric'
import { runsOf, scriptsOf, type Script, type ScriptRun } from '@biofigure-lab/ui/lib/script-runs'

import { scriptLook } from './text-style'

export type { ScriptRun }

export type TextOptions = NonNullable<ConstructorParameters<typeof FabricText>[1]>

/** A list of runs, one entry per text of a list; `null` where a text has none. Kept JSON-safe. */
export type RunList = (ScriptRun[] | null)[]

const countOf = (text: string): number => [...text].filter((char) => char !== '\n').length

/** The runs that lie inside the text; none when nothing is left. Runs saved for a longer text never reach past this one. */
export function clipRuns(text: string, runs: readonly ScriptRun[] | undefined): ScriptRun[] | undefined {
  if (!runs?.length) return undefined
  const count = countOf(text)
  const kept = runs.filter((run) => run.start < count && run.end > run.start).map((run) => (run.end > count ? { ...run, end: count } : run))
  return kept.length ? kept : undefined
}

/** The Fabric character styles for a text's runs, at the text's size. */
export function scriptStyles(text: string, runs: readonly ScriptRun[] | undefined, size: number): Record<number, Record<number, TextStyleDeclaration>> {
  const clipped = clipRuns(text, runs)
  if (!clipped) return {}
  return util.stylesFromArray(
    clipped.map((run) => ({ start: run.start, end: run.end, style: scriptLook(run.style.script, size) })),
    text,
  )
}

/**
 * A text object for a block, with its sub- and superscripts. Without runs it
 * is made exactly as `new FabricText(text, options)` would be, so a block
 * with no styled text draws as it always did.
 */
export function scriptText(text: string, runs: readonly ScriptRun[] | undefined, options: TextOptions & { fontSize: number }): FabricText {
  const styles = scriptStyles(text, runs, options.fontSize)
  return new FabricText(text, Object.keys(styles).length ? { ...options, styles } : options)
}

export function trimmedRuns(text: string, runs: readonly ScriptRun[] | undefined): ScriptRun[] | undefined {
  if (!runs?.length) return undefined
  const lead = countOf(text) - countOf(text.trimStart())
  const shifted = lead === 0 ? [...runs] : runs.filter((run) => run.end > lead).map((run) => ({ ...run, start: Math.max(0, run.start - lead), end: run.end - lead }))
  return clipRuns(text.trim(), shifted)
}

export const sameRuns = (a: readonly ScriptRun[] | undefined, b: readonly ScriptRun[] | undefined): boolean => JSON.stringify(a ?? []) === JSON.stringify(b ?? [])

/** The runs of the text at `index`, or undefined. */
export const runsIn = (list: RunList | undefined, index: number): ScriptRun[] | undefined => list?.at(index) ?? undefined

const trimmed = (list: RunList): RunList | undefined => {
  while (list.length > 0 && !list.at(-1)?.length) list.pop()
  return list.length ? list : undefined
}

export function setRunsIn(list: RunList | undefined, index: number, runs: readonly ScriptRun[] | undefined): RunList | undefined {
  const next: RunList = [...(list ?? [])]
  while (next.length <= index) next.push(null)
  next[index] = runs?.length ? [...runs] : null
  return trimmed(next)
}

export function insertRunsIn(list: RunList | undefined, index: number, runs: readonly ScriptRun[] | undefined = undefined): RunList | undefined {
  if (!list?.length && !runs?.length) return undefined
  const next: RunList = [...(list ?? [])]
  while (next.length < index) next.push(null)
  next.splice(index, 0, runs?.length ? [...runs] : null)
  return trimmed(next)
}

export function filterRunsIn(list: RunList | undefined, gone: (index: number) => boolean): RunList | undefined {
  if (!list?.length) return undefined
  return trimmed(list.filter((_, i) => !gone(i)))
}

/** A copy of the list, so a block's saved runs are never changed in place. */
export const runListOf = (list: RunList | undefined): RunList => (list ?? []).map((runs) => (runs?.length ? [...runs] : null))

export function withoutKey<T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)) as Omit<T, K>
}

export type Piece = { text: string; scripts: Script[] }

export function wordsOf(text: string, runs: readonly ScriptRun[] | undefined): Piece[] {
  const scripts = scriptsOf(text, runs)
  const words: Piece[] = []
  let word: Piece | undefined
  ;[...text].forEach((char, i) => {
    if (/\s/.test(char)) word = undefined
    else {
      if (!word) words.push((word = { text: '', scripts: [] }))
      word.text += char
      word.scripts.push(scripts[i] ?? 'none')
    }
  })
  return words
}

export function joinPieces(pieces: readonly Piece[], separator: string): Piece {
  const gap = Array<Script>([...separator].length).fill('none')
  return { text: pieces.map((piece) => piece.text).join(separator), scripts: pieces.flatMap((piece, i) => (i === 0 ? piece.scripts : [...gap, ...piece.scripts])) }
}

export const runsOfPiece = (piece: Piece): ScriptRun[] | undefined => runsOf(piece.text, piece.scripts)

export function runsOfBox(box: Pick<IText, 'styles' | 'text'>): ScriptRun[] | undefined {
  const runs: ScriptRun[] = []
  for (const { start, end, style } of util.stylesToArray(box.styles, box.text)) {
    const script = (style as { script?: unknown }).script
    if (script !== 'sub' && script !== 'super') continue
    const last = runs.at(-1)
    if (last && last.end === start && last.style.script === script) last.end = end
    else runs.push({ start, end, style: { script } })
  }
  return runs.length ? runs : undefined
}

export function applyRuns(box: IText, runs: readonly ScriptRun[] | undefined): void {
  const size = box.fontSize
  box.styles = util.stylesFromArray(
    (runs ?? []).map((run) => ({ start: run.start, end: run.end, style: scriptLook(run.style.script, size) })),
    box.text,
  )
  box.initDimensions()
}
