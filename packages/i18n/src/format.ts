import { currentLocale } from './i18n'

/** Dates, times and numbers in the current language. Use these (or `currentLocale()`) instead of a hard-coded 'en'. */
export const formatDate = (value: Date | number | string, options?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(currentLocale(), options).format(new Date(value))

export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(currentLocale(), options).format(value)

const MINUS = /^[−‒–﹣]/
const GROUPED = (mark: string) => new RegExp(String.raw`^\d{1,3}(?:[${mark}]\d{3})+$`)

/**
 * A number typed or pasted by a person, in any language's way of writing it,
 * or null when it isn't one. The same rules everywhere, whatever the language:
 * - "3.5" and "3,5" are both three and a half.
 * - With a point and a comma, the last one is the decimal mark and the other a
 *   thousands separator: "1.234,5" and "1,234.5" are both 1234.5.
 * - A separator that repeats is a thousands separator, in groups of three:
 *   "1,234,567" and "1.234.567" are 1234567. "1,23,456" is not a number.
 * - A single comma or point is always the decimal mark, so "1,234" is 1.234.
 *   Number fields here hold measurements, not money, where that is the
 *   likelier meaning; and a person who means one thousand two hundred and
 *   thirty-four types "1234" or "1 234".
 * - Spaces (also no-break and narrow no-break) anywhere are thousands
 *   separators; a leading "+", "-" or a real minus sign (U+2212) is fine; so is
 *   a power of ten ("1e-3", "1,5e3").
 */
export function parseNumber(text: string): number | null {
  const compact = text.replace(/\s/g, '').replace(MINUS, '-')
  const [, sign = '', body = '', power] = /^([+-]?)([\d.,]+)(?:[eE]([+-]?\d+))?$/.exec(compact) ?? []
  if (!body || !/\d/.test(body)) return null
  const commas = body.split(',').length - 1
  const points = body.split('.').length - 1
  let plain: string
  if (commas > 0 && points > 0) {
    const decimal = body.lastIndexOf(',') > body.lastIndexOf('.') ? ',' : '.'
    const group = decimal === ',' ? '.' : ','
    const at = body.lastIndexOf(decimal)
    const whole = body.slice(0, at)
    const fraction = body.slice(at + 1)
    if (body.split(decimal).length !== 2 || !GROUPED(group).test(whole) || !/^\d*$/.test(fraction)) return null
    plain = `${whole.split(group).join('')}.${fraction}`
  } else if (commas + points > 1) {
    const mark = commas > 0 ? ',' : '.'
    if (!GROUPED(mark).test(body)) return null
    plain = body.split(mark).join('')
  } else {
    plain = body.replace(',', '.')
  }
  const value = Number(`${sign}${plain}${power ? `e${power}` : ''}`)
  return Number.isFinite(value) ? value : null
}
