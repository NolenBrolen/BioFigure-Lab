import { tFor } from '@biofigure-lab/i18n'
import { familyName } from '@biofigure-lab/export/outline-text'

const tc = tFor('canvas')

export type FontCategory = 'Sans serif' | 'Serif' | 'Monospace'

export const fontCategoryName = (category: FontCategory): string => tc(category === 'Sans serif' ? 'fontCategories.sansSerif' : category === 'Serif' ? 'fontCategories.serif' : 'fontCategories.monospace')

export type FontInfo = {
  name: string
  category: FontCategory
  family: string
  files: string
  generic: 'sans-serif' | 'serif' | 'monospace'
}

export const DEFAULT_FONT: FontInfo = { name: 'Inter', category: 'Sans serif', family: 'Inter Variable', files: 'inter', generic: 'sans-serif' }

export const FONTS: readonly FontInfo[] = [
  DEFAULT_FONT,
  { name: 'Source Sans 3', category: 'Sans serif', family: 'Source Sans 3', files: 'source-sans-3', generic: 'sans-serif' },
  { name: 'Open Sans', category: 'Sans serif', family: 'Open Sans', files: 'open-sans', generic: 'sans-serif' },
  { name: 'Source Serif 4', category: 'Serif', family: 'Source Serif 4', files: 'source-serif-4', generic: 'serif' },
  { name: 'Merriweather', category: 'Serif', family: 'Merriweather', files: 'merriweather', generic: 'serif' },
  { name: 'JetBrains Mono', category: 'Monospace', family: 'JetBrains Mono', files: 'jetbrains-mono', generic: 'monospace' },
]

export const FONT_WEIGHTS = [300, 400, 500, 600, 700] as const

export const MATH_FAMILY = 'Noto Sans Math'

export function fontStack(font: FontInfo): string {
  const families = [font.family, DEFAULT_FONT.family, MATH_FAMILY].filter((family, i, all) => all.indexOf(family) === i)
  return [...families.map((family) => `'${family}'`), font.generic].join(', ')
}

export function fontOf(stack: string | undefined): FontInfo {
  const family = stack ? familyName(stack) : ''
  return FONTS.find((font) => font.family === family || font.name === family) ?? DEFAULT_FONT
}

export const fontByName = (name: string): FontInfo | undefined => FONTS.find((font) => font.name === name)

export const nearestWeight = (weight: number): number =>
  FONT_WEIGHTS.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), 400)

export async function loadFontFace(font: FontInfo, weight: number, italic: boolean): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  await Promise.all([
    document.fonts.load(`${italic ? 'italic ' : ''}${weight} 16px '${font.family}'`),
    document.fonts.load(`16px '${MATH_FAMILY}'`, '⇌'),
  ]).catch(() => undefined)
}
