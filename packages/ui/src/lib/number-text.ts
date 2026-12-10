import { parseNumber } from '@biofigure-lab/i18n'

/**
 * What of a typed text can be part of a number: digits, one decimal point or
 * comma and a leading minus. With `exponent`, also one power of ten (1e-3).
 * A whole number pasted with thousands separators ("1.234,5", "1 234 567") is
 * turned into its plain form first, so it isn't misread as 1.234.
 */
export function numberText(text: string, exponent = false): string {
  const separators = text.match(/[.,\s]/g)?.length ?? 0
  if (separators >= 2 && /^\s*[+\-−–]?\d[\d.,\s]*$/.test(text)) {
    const value = parseNumber(text)
    if (value !== null) return String(value)
  }
  let kept = ''
  for (const char of text.replace(/[−–]/g, '-')) {
    const power = kept.search(/e/i)
    if (/\d/.test(char)) kept += char
    else if (char === '.' || char === ',') {
      if (power < 0 && !/[.,]/.test(kept)) kept += char
    } else if (char === '-') {
      if (kept === '' || /e$/i.test(kept)) kept += char
    } else if (exponent && /e/i.test(char) && power < 0 && /\d/.test(kept)) kept += char
  }
  return kept
}
