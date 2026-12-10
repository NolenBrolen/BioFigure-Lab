const ACCENTS: Record<string, string> = {
  a: 'à', b: 'ƀ', c: 'ç', d: 'ď', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ľ', m: 'ɱ',
  n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ť', u: 'û', v: 'ṿ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'À', B: 'Ɓ', C: 'Ç', D: 'Ď', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ľ', M: 'Ṁ',
  N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ť', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
}

const PLACEHOLDERS = /\{\{[^}]*\}\}|\$t\([^)]*\)|<[^>]*>/g

/** "Add frame" becomes "[Àdď ƒŕàɱé ~~~]": accents, about a third longer, in brackets. `{{placeholders}}`, `$t(nesting)` and `<0>` tags stay as they are. */
export function pseudoize(text: string): string {
  const padding = '~'.repeat(Math.max(1, Math.ceil(text.replace(PLACEHOLDERS, '').length * 0.35)))
  let body = ''
  let last = 0
  for (const match of text.matchAll(PLACEHOLDERS)) {
    body += accent(text.slice(last, match.index)) + match[0]
    last = match.index + match[0].length
  }
  body += accent(text.slice(last))
  return `[${body} ${padding}]`
}

const accent = (part: string) => part.replace(/[a-zA-Z]/g, (letter) => ACCENTS[letter] ?? letter)

export type Texts = { [key: string]: string | Texts }

/** The pseudo version of a whole texts file (same keys, same nesting). */
export function pseudoizeAll(texts: Texts): Texts {
  return Object.fromEntries(
    Object.entries(texts).map(([key, value]) => [key, typeof value === 'string' ? pseudoize(value) : pseudoizeAll(value)]),
  )
}
