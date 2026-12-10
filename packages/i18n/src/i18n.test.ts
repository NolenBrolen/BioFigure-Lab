import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n, initialLanguage, LANGUAGE_KEY, pickLanguage, PSEUDO_LANGUAGE, pseudoize, registerTexts, setLanguage, SUPPORTED_LANGUAGES, t } from './index'
import type { Texts } from './pseudo'

// Every language's files, read through the build (no disk access): { 'en/editor': {...}, 'de/editor': {...} }.
const files = import.meta.glob<Texts>('../locales/*/*.json', { eager: true, import: 'default' })

// The private namespaces' files (website, account screens, server errors, private UI folders). The public release
// leaves those folders out, so there this list is empty and the test below has nothing to check.
const privateFiles = import.meta.glob<Texts>(
  ['../../../apps/*/src/**/locales/*/*.json', '../../sync/locales/*/*.json', '../../ui/src/components/*/locales/*/*.json'],
  { eager: true, import: 'default' },
)

const keysOf = (texts: Texts, prefix = ''): string[] =>
  Object.entries(texts).flatMap(([key, value]) => (typeof value === 'string' ? [prefix + key] : keysOf(value, `${prefix}${key}.`)))

/**
 * The keys a language's file must have, from the English ones. Only plural pairs differ: an English `x_one` / `x_other`
 * pair becomes that language's own plural forms (German one/other, Ukrainian one/few/many/other). Everything else must match exactly.
 */
const expectedKeys = (english: string[], language: string): string[] => {
  const forms = new Intl.PluralRules(language).resolvedOptions().pluralCategories
  const all = new Set(english)
  return english.flatMap((key) => {
    const one = /^(.*)_one$/.exec(key)?.[1]
    if (one !== undefined && all.has(`${one}_other`)) return forms.map((form) => `${one}_${form}`)
    const other = /^(.*)_other$/.exec(key)?.[1]
    return other !== undefined && all.has(`${other}_one`) ? [] : [key]
  })
}

const fileFor = (language: string, namespace: string) => files[`../locales/${language}/${namespace}.json`]

describe('translation files', () => {
  it('give every language exactly the keys of the English file, with its own plural forms', () => {
    const namespaces = Object.keys(files)
      .filter((path) => path.includes('/en/'))
      .map((path) => path.split('/').pop()!.replace('.json', ''))
    expect(namespaces).toContain('editor')
    for (const language of (SUPPORTED_LANGUAGES as readonly string[]).filter((code) => code !== 'en')) {
      for (const namespace of namespaces) {
        const other = fileFor(language, namespace)
        expect(other, `${language}/${namespace}.json is missing`).toBeDefined()
        expect(keysOf(other!).sort(), `${language}/${namespace}.json`).toEqual(expectedKeys(keysOf(fileFor('en', namespace)!), language).sort())
      }
    }
  })

  it('give every private namespace exactly the keys of its English file in every language', () => {
    const languages = (SUPPORTED_LANGUAGES as readonly string[]).filter((code) => code !== 'en')
    for (const path of Object.keys(privateFiles).filter((file) => file.includes('/locales/en/'))) {
      for (const language of languages) {
        const other = privateFiles[path.replace('/locales/en/', `/locales/${language}/`)]
        expect(other, `${path} has no ${language} file`).toBeDefined()
        expect(keysOf(other!).sort(), `${path} in ${language}`).toEqual(expectedKeys(keysOf(privateFiles[path]!), language).sort())
      }
    }
  })

  it('expect Ukrainian plural pairs as four forms and German ones as two', () => {
    const english = ['a_one', 'a_other', 'b']
    expect(expectedKeys(english, 'de').sort()).toEqual(['a_one', 'a_other', 'b'])
    expect(expectedKeys(english, 'uk').sort()).toEqual(['a_few', 'a_many', 'a_one', 'a_other', 'b'])
    expect(expectedKeys(english, 'ru').sort()).toEqual(['a_few', 'a_many', 'a_one', 'a_other', 'b'])
    expect(expectedKeys(english, 'es').sort()).toEqual(['a_many', 'a_one', 'a_other', 'b'])
  })

  it('make the pseudo language change every text and keep its {{placeholders}}', () => {
    const english = keysOf(fileFor('en', 'editor')!)
    expect(english.length).toBeGreaterThan(20)
    const raw = JSON.stringify(fileFor('en', 'editor'))
    for (const placeholder of raw.match(/\{\{\w+\}\}/g) ?? []) {
      expect(pseudoize(`Say ${placeholder} now`)).toContain(placeholder)
    }
    expect(pseudoize('Add frame')).toMatch(/^\[.+~+\]$/)
    expect(pseudoize('Add frame')).not.toContain('Add frame')
    // Longer than the English, about a third.
    expect(pseudoize('A'.repeat(30)).length).toBeGreaterThan(40)
  })
})

// A key that is not in the English file is a type error (checked by `npm run typecheck`).
export const missingKeyIsATypeError = () => {
  // @ts-expect-error not a key of the editor texts
  return t('start.noSuchText')
}

describe('the language', () => {
  afterEach(() => setLanguage('en'))

  it('is the first supported one of the browser languages, else English', () => {
    expect(pickLanguage(['en-GB', 'de'])).toBe('en')
    expect(pickLanguage(['xx-YY', 'en-US'])).toBe('en')
    expect(pickLanguage(['xx-YY'])).toBe('en')
    expect(pickLanguage(undefined)).toBe('en')
    expect(pickLanguage(['uk-UA', 'en'])).toBe('uk')
    expect(pickLanguage(['pt-BR', 'en'])).toBe('pt')
    expect(pickLanguage(['ru', 'uk'])).toBe('ru')
    expect(pickLanguage(['es-MX'])).toBe('es')
    expect(pickLanguage(['fr-CA'])).toBe('fr')
  })

  it('picks the right Ukrainian plural form for 1, 2, 5 and 1.5', async () => {
    registerTexts('plural-demo-uk', {
      uk: { figures_one: '{{count}} рисунок', figures_few: '{{count}} рисунки', figures_many: '{{count}} рисунків', figures_other: '{{count}} рисунка' },
    })
    const loose = i18n.t as unknown as (key: string, options: object) => string
    await setLanguage('uk')
    const count = (n: number) => loose('figures', { ns: 'plural-demo-uk', count: n })
    expect([count(1), count(2), count(5), count(1.5), count(21), count(11)]).toEqual(['1 рисунок', '2 рисунки', '5 рисунків', '1.5 рисунка', '21 рисунок', '11 рисунків'])
  })

  it('switches at runtime, with plural forms and without a reload', async () => {
    registerTexts('plural-demo', { en: { figures_one: '{{count}} figure', figures_other: '{{count}} figures' } })
    const loose = i18n.t as unknown as (key: string, options: object) => string
    const count = (n: number) => loose('figures', { ns: 'plural-demo', count: n })
    expect([count(1), count(3)]).toEqual(['1 figure', '3 figures'])

    expect(t('start.newFigure')).toBe('New figure')
    await setLanguage(PSEUDO_LANGUAGE)
    expect(t('start.newFigure')).toMatch(/^\[.*~+\]$/)
    expect(t('start.card.moreOptions', { name: 'Ana' })).toContain('Ana')
    expect(count(3)).toMatch(/^\[.*3.*~+\]$/)
    await setLanguage('en')
    expect(t('start.newFigure')).toBe('New figure')
  })
})

describe('the language to start in', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('is the one picked on this device, before the browser language', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB'])
    expect(initialLanguage()).toBe('en')
    localStorage.setItem(LANGUAGE_KEY, 'de')
    expect(initialLanguage()).toBe('de')
    localStorage.setItem(LANGUAGE_KEY, 'uk')
    expect(initialLanguage()).toBe('uk')
    // An unknown saved value is ignored.
    localStorage.setItem(LANGUAGE_KEY, 'xx')
    expect(initialLanguage()).toBe('en')
  })

  it('still starts when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-AT'])
    expect(initialLanguage()).toBe('de')
  })
})
