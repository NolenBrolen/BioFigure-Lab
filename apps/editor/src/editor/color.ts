export function parseHex(text: string): string | undefined {
  const value = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(value)) return `#${value}`
  if (/^[0-9a-f]{3}$/.test(value)) return `#${[...value].map((digit) => digit + digit).join('')}`
  return undefined
}

export function toHex(color: string | undefined): string | undefined {
  if (!color) return undefined
  const hex = parseHex(color)
  if (hex) return hex
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(color)
  if (!rgb) return undefined
  return `#${rgb
    .slice(1, 4)
    .map((part) => Math.min(255, Number(part)).toString(16).padStart(2, '0'))
    .join('')}`
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseHex(hex) ?? '#000000'
  return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number]
}

export function rgbToHex(channels: readonly number[]): string {
  return `#${channels
    .slice(0, 3)
    .map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0'))
    .join('')}`
}
