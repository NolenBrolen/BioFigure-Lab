import { parseNumber, t } from '@biofigure-lab/i18n'
import { columnName } from '@biofigure-lab/ui/components/paper-preview/PaperPreviewWindow'

export type PageMm = { width: number; height: number }

export type PagePresetId = 'single' | 'one-and-half' | 'double'

export const PAGE_PRESETS: readonly { id: PagePresetId; label: string; page: PageMm }[] = [
  { id: 'single', get label() { return t('pageSize.presets.single') }, page: { width: 85, height: 60 } },
  { id: 'one-and-half', get label() { return t('pageSize.presets.one-and-half') }, page: { width: 114, height: 80 } },
  { id: 'double', get label() { return t('pageSize.presets.double') }, page: { width: 174, height: 120 } },
]

export const DEFAULT_PAGE: PageMm = { width: 174, height: 120 }

export const MIN_MM = 10
export const MAX_MM = 1000

export function defaultHeight(width: number): number {
  return PAGE_PRESETS.find((preset) => preset.page.width === width)?.page.height ?? Math.round(width * 0.69)
}

export function presetFor(page: PageMm): PagePresetId | undefined {
  return PAGE_PRESETS.find((preset) => preset.page.width === page.width && preset.page.height === page.height)?.id
}

export function sizeLabel(page: PageMm): string {
  return `${columnName(page.width)} · ${t('newFigure.sizeMm', { width: page.width, height: page.height })}`
}

export function parseMm(text: string): number | undefined {
  const value = parseNumber(text.trim().replace(/\s*(mm|мм)$/i, ''))
  if (value === null || value < 0) return undefined
  return Math.round(value * 10) / 10
}

export function mmError(text: string): string | undefined {
  const mm = parseMm(text)
  if (mm === undefined) return t('pageSize.errors.notNumber')
  if (mm < MIN_MM) return t('pageSize.errors.tooSmall', { mm: MIN_MM })
  if (mm > MAX_MM) return t('pageSize.errors.tooBig', { mm: MAX_MM })
  return undefined
}

export function cleanPage(value: unknown): PageMm {
  const page = value as Partial<PageMm> | null | undefined
  const ok = (mm: unknown): mm is number => typeof mm === 'number' && Number.isFinite(mm) && mm >= MIN_MM && mm <= MAX_MM
  return ok(page?.width) && ok(page.height) ? { width: page.width, height: page.height } : DEFAULT_PAGE
}
