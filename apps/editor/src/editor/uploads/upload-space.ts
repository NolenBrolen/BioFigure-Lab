import { t } from '@biofigure-lab/i18n'

export const LOW_SPACE = 0.8

export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const
  let value = Math.max(0, bytes)
  let unit = 0
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit++
  }
  const text = value >= 100 || unit === 0 ? String(Math.round(value)) : String(Number(value.toPrecision(2)))
  return `${text} ${units[unit]}`
}

export type SpaceReport = {
  text: string
  bar: number
  low: boolean
  warning?: string
}

/** `used`: bytes the uploads take; `usage` and `quota`: the browser's estimate for the whole site (either may be unknown). */
export function spaceReport(used: number, usage: number | undefined, quota: number | undefined): SpaceReport {
  const known = quota !== undefined && quota > 0
  const low = known && usage !== undefined && usage / quota > LOW_SPACE
  const text = used === 0 ? t('uploads.space.none', { ns: 'canvas' }) : known ? t('uploads.space.usedOf', { ns: 'canvas', used: formatBytes(used), quota: formatBytes(quota) }) : t('uploads.space.used', { ns: 'canvas', used: formatBytes(used) })
  return {
    text,
    bar: known ? Math.min(1, used / quota) : 0,
    low,
    ...(low && { warning: t('uploads.space.low', { ns: 'canvas', usage: formatBytes(usage ?? 0), quota: formatBytes(quota ?? 0) }) }),
  }
}
