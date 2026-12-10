import { americanWord } from './legacy-spelling'

export function matchesSearch(query: string, texts: string[]): boolean {
  const words = query.toLowerCase().split(/[\s-]+/).filter(Boolean)
  if (words.length === 0) return true
  const itemWords = texts.flatMap((text) => text.toLowerCase().split(/[\s-]+/))
  const found = (word: string) => itemWords.some((itemWord) => itemWord.startsWith(word))
  return words.every((word) => found(word) || found(americanWord(word)))
}
