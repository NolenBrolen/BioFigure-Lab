import { cleanSvg, type CleanSvg } from './svg-clean'
import type { Refusal } from './types'

/** Matplotlib writes the creator into the first few kilobytes, before any drawing. */
const HEAD = 8192

export function isMatplotlibSvg(text: string): boolean {
  const head = text.slice(0, HEAD)
  if (!/<svg[\s>]/i.test(head)) return false
  const metadata = /<metadata[\s>][\s\S]*?<\/metadata>/i.exec(head)?.[0]
  if (metadata && /matplotlib/i.test(metadata)) return true
  return /<!--\s*Created with matplotlib/i.test(head)
}

/** The plain SVG 1.1 DOCTYPE line matplotlib writes, nothing else (no `[` internal subset, no entities). */
const STANDARD_DOCTYPE = /<!DOCTYPE\s+svg\s+PUBLIC\s+"-\/\/W3C\/\/DTD SVG 1\.[01]\/\/EN"\s+"http:\/\/www\.w3\.org\/Graphics\/SVG\/1\.[01]\/DTD\/svg1[01]\.dtd"\s*>/i

export function withoutStandardDoctype(text: string): string {
  return text.replace(STANDARD_DOCTYPE, '')
}

/**
 * How the text of a chart was saved. `text`: real `<text>` elements (`svg.fonttype = 'none'`), so it can be
 * edited. `outlined`: the default, letters drawn as paths through `<use>`, which can't be edited as text.
 * `none`: a chart with no text at all.
 */
export type MatplotlibText = 'text' | 'outlined' | 'none'

export function textModeOf(svg: string): MatplotlibText {
  if (/<text[\s>]/i.test(svg)) return 'text'
  // Glyph mode: groups named text_1, text_2... draw each letter with a `<use>` of a glyph path.
  return /id="text_\d+"/.test(svg) ? 'outlined' : 'none'
}

export type CleanMatplotlib = CleanSvg & { text: MatplotlibText }

export function cleanMatplotlibSvg(text: string): CleanMatplotlib | Refusal {
  const result = cleanSvg(withoutStandardDoctype(text))
  return result.ok ? { ...result, text: textModeOf(result.svg) } : result
}
