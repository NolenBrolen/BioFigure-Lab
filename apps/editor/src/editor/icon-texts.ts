export type IconTexts = {
  categories?: Record<string, string>
  names?: Record<string, string>
  keywords?: Record<string, string[]>
}

export const categoryTitle = (category: string) => category.charAt(0).toUpperCase() + category.slice(1)

const loaders = import.meta.glob<IconTexts>('../../../../icons/locales/*.json', { import: 'default' })
const languageOf = (path: string) => path.replace(/^.*\//, '').replace(/\.json$/, '')
const loaderOf = new Map(Object.entries(loaders).map(([path, load]) => [languageOf(path), load]))

const cache = new Map<string, IconTexts | null>()
const loading = new Map<string, Promise<IconTexts | undefined>>()

/** A language's icon texts, loaded once and cached. Undefined for English and for a language without a file. */
export function loadIconTexts(language: string): Promise<IconTexts | undefined> {
  const done = cache.get(language)
  if (done !== undefined) return Promise.resolve(done ?? undefined)
  const load = loaderOf.get(language)
  if (!load) return Promise.resolve(undefined)
  let pending = loading.get(language)
  if (!pending) {
    pending = load().then(
      (texts) => {
        cache.set(language, texts)
        return texts
      },
      () => {
        loading.delete(language)
        return undefined
      },
    )
    loading.set(language, pending)
  }
  return pending
}

export const cachedIconTexts = (language: string): IconTexts | undefined => cache.get(language) ?? undefined

export const shownName = (icon: { name: string }, texts?: IconTexts): string => texts?.names?.[icon.name] ?? icon.name

export const shownCategory = (category: string, texts?: IconTexts): string => texts?.categories?.[category] ?? categoryTitle(category)

export function searchWords(icon: { keywords: readonly string[] }, texts?: IconTexts): string[] {
  if (!texts) return []
  return icon.keywords.flatMap((keyword) => [...(texts.keywords?.[keyword] ?? []), ...(texts.names?.[keyword] ? [texts.names[keyword]] : [])])
}
