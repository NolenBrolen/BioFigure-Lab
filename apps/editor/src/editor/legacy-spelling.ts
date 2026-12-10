const BRITISH_PIECES: readonly (readonly [RegExp, string])[] = [
  [/centred/g, 'centered'],
  [/Centred/g, 'Centered'],
  [/centre/g, 'center'],
  [/Centre/g, 'Center'],
  [/colour/g, 'color'],
  [/Colour/g, 'Color'],
  [/grey/g, 'gray'],
  [/Grey/g, 'Gray'],
  [/labelled/g, 'labeled'],
  [/Labelled/g, 'Labeled'],
  [/cancelled/g, 'canceled'],
  [/licence/g, 'license'],
  [/tumour/g, 'tumor'],
  [/fibre/g, 'fiber'],
  [/signalling/g, 'signaling'],
]

const PERSON_TYPED = /text|title|name|caption|note|unit|header/i
const CODE_NAME = /^[a-z][A-Za-z0-9]*$/
const CODE_VALUE = /^[a-z][A-Za-z0-9/-]*$/
const HAS_BRITISH = /centre|centred|colour|grey|labelled|cancelled|licence|tumour|fibre|signalling/i

export const americanWord = (word: string): string => BRITISH_PIECES.reduce((out, [from, to]) => out.replace(from, to), word)

const americanKey = (key: string): string => (CODE_NAME.test(key) && HAS_BRITISH.test(key) ? americanWord(key) : key)

const americanValue = (key: string, value: unknown): unknown => {
  if (typeof value === 'string') return !PERSON_TYPED.test(key) && CODE_VALUE.test(value) && HAS_BRITISH.test(value) ? americanWord(value) : value
  return americanize(value)
}

export const americanize = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map((item: unknown) => (typeof item === 'string' ? item : americanize(item)))
  if (!value || typeof value !== 'object') return value
  const out: Record<string, unknown> = {}
  const entries = Object.entries(value as Record<string, unknown>)
  for (const [key, item] of entries) {
    const next = americanKey(key)
    if (next !== key && next in value) continue
    out[next] = americanValue(next, item)
  }
  return out
}

export const parseAmerican = (json: string): unknown => {
  const parsed: unknown = JSON.parse(json)
  return HAS_BRITISH.test(json) ? americanize(parsed) : parsed
}
