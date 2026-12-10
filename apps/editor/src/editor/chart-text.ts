import { runsOf, SCRIPT_SCALE, SCRIPT_SHIFT, scriptsOf, type Script, type ScriptRun } from '@biofigure-lab/ui/lib/script-runs'

import type { ChartData, Measure } from './chart-model'

export type { ScriptRun }
type On = Exclude<Script, 'none'>

export type ChartTextField = 'title' | 'xTitle' | 'yTitle' | 'yUnit' | 'caption'
export type ChartTextStyles = Partial<Record<ChartTextField, ScriptRun[]>>
const FIELDS: readonly ChartTextField[] = ['title', 'xTitle', 'yTitle', 'yUnit', 'caption']

const END = ''
const MARK: Record<On, string> = { sub: '', super: '' }
const HAS_MARK = /[-]/

export function markScripts(text: string, runs: readonly ScriptRun[] | undefined): string {
  if (!runs?.length || !text) return text
  const scripts = scriptsOf(text, runs)
  let out = ''
  let open: Script = 'none'
  ;[...text].forEach((char, i) => {
    const script = /\s/.test(char) ? 'none' : (scripts[i] ?? 'none')
    if (script !== open) {
      if (open !== 'none') out += END
      if (script !== 'none') out += MARK[script]
      open = script
    }
    out += char
  })
  return open === 'none' ? out : out + END
}

export function scriptSegments(marked: string): { text: string; script: Script }[] {
  if (!HAS_MARK.test(marked)) return [{ text: marked, script: 'none' }]
  const parts: { text: string; script: Script }[] = []
  let script: Script = 'none'
  let text = ''
  for (const char of marked) {
    if (char === END || char === MARK.sub || char === MARK.super) {
      if (text) parts.push({ text, script })
      text = ''
      script = char === MARK.sub ? 'sub' : char === MARK.super ? 'super' : 'none'
    } else text += char
  }
  if (text) parts.push({ text, script })
  return parts
}

export const plainText = (marked: string): string => marked.replace(/[-]/g, '')

export const scriptSize = (script: Script, size: number): { size: number; shift: number } =>
  script === 'none' ? { size, shift: 0 } : { size: size * SCRIPT_SCALE, shift: size * SCRIPT_SHIFT[script] }

const AWARE = Symbol('measures marked text')
export function scriptMeasure(measure: Measure): Measure {
  if ((measure as Measure & { [AWARE]?: true })[AWARE]) return measure
  const aware: Measure = (text, size, font, bold) =>
    HAS_MARK.test(text) ? scriptSegments(text).reduce((sum, part) => sum + measure(part.text, scriptSize(part.script, size).size, font, bold), 0) : measure(text, size, font, bold)
  return Object.assign(aware, { [AWARE]: true as const })
}

export function markChartScripts(chart: ChartData): ChartData {
  const styles = chart.textStyles
  const fields = FIELDS.filter((field) => styles?.[field]?.length)
  const groups = chart.groups.some((g) => g.nameStyles?.length)
  if (fields.length === 0 && !groups) return chart
  const marked: ChartData = { ...chart, groups: groups ? chart.groups.map((g) => (g.nameStyles?.length ? { ...g, name: markScripts(g.name, g.nameStyles) } : g)) : chart.groups }
  for (const field of fields) marked[field] = markScripts(chart[field], styles?.[field])
  return marked
}

export function fillScriptText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fontFor: (size: number) => string, measure: Measure, font: string, bold?: boolean): void {
  if (!HAS_MARK.test(text)) return ctx.fillText(text, x, y)
  let at = x
  for (const part of scriptSegments(text)) {
    const look = scriptSize(part.script, size)
    ctx.font = fontFor(look.size)
    ctx.fillText(part.text, at, y + look.shift)
    at += measure(part.text, look.size, font, bold)
  }
  ctx.font = fontFor(size)
}

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const n = (value: number) => String(Math.round(value * 100) / 100)

export function scriptSpans(text: string, size: number, y: number): string | undefined {
  if (!HAS_MARK.test(text)) return undefined
  return scriptSegments(text)
    .map((part) => {
      const look = scriptSize(part.script, size)
      const own = part.script === 'none' ? '' : ` font-size="${n(look.size)}" dy="${n(look.shift)}"`
      return `<tspan y="${n(y)}"${own}>${escapeXml(part.text)}</tspan>`
    })
    .join('')
}

export function keepScripts(before: ChartData, after: ChartData): ChartData {
  let next = after
  for (const field of FIELDS) {
    const runs = after.textStyles?.[field]
    if (!runs?.length || before.textStyles?.[field] !== runs || before[field] === after[field]) continue
    next = { ...next, textStyles: { ...next.textStyles, [field]: shiftRuns(before[field], after[field], runs) } }
  }
  if (after.groups.some((g, i) => g.nameStyles?.length && g.nameStyles === before.groups[i]?.nameStyles && g.name !== before.groups[i]?.name)) {
    next = {
      ...next,
      groups: next.groups.map((g, i) => {
        const old = before.groups[i]
        return g.nameStyles?.length && old && g.nameStyles === old.nameStyles && g.name !== old.name ? { ...g, nameStyles: shiftRuns(old.name, g.name, g.nameStyles) } : g
      }),
    }
  }
  return next
}

export function shiftRuns(old: string, next: string, runs: readonly ScriptRun[]): ScriptRun[] | undefined {
  const a = [...old]
  const b = [...next]
  const scripts = scriptsOf(old, runs)
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const left = scripts[head - 1] ?? 'none'
  const right = scripts[a.length - tail] ?? 'none'
  const middle: Script = left === right ? left : 'none'
  const fresh = b.length - head - tail
  return runsOf(next, [...scripts.slice(0, head), ...Array<Script>(fresh).fill(middle), ...scripts.slice(a.length - tail)])
}
