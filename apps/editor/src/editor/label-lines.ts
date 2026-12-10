export const MAX_LABEL_LINES = 4

export function lineCount(text: string): number {
  return text.split('\n').length
}

export function limitLines(text: string, lines = MAX_LABEL_LINES): string {
  const all = text.split('\n')
  if (all.length <= lines) return text
  return [...all.slice(0, lines - 1), all.slice(lines - 1).filter((line) => line.trim() !== '').join(' ')].join('\n')
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

export function wrapIntoLines(text: string, lines: number): string {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const wanted = Math.max(1, Math.floor(lines))
  const count = Math.min(wanted, words.length)
  const width = (from: number, to: number) => words.slice(from, to).join(' ').length
  const table = (fill: number) => Array.from({ length: count + 1 }, () => Array<number>(words.length + 1).fill(fill))
  const best = table(Infinity)
  const cut = table(0)
  const at = (grid: number[][], k: number, i: number) => grid[k]?.[i] ?? 0
  best[0] = best[0]?.map((_, i) => (i === 0 ? 0 : Infinity)) ?? []
  for (let k = 1; k <= count; k++) {
    for (let i = k; i <= words.length; i++) {
      for (let j = k - 1; j < i; j++) {
        const longest = Math.max(at(best, k - 1, j), width(j, i))
        if (longest < at(best, k, i)) {
          const row = best[k]
          const cutRow = cut[k]
          if (row && cutRow) {
            row[i] = longest
            cutRow[i] = j
          }
        }
      }
    }
  }
  const result: string[] = []
  let end = words.length
  for (let k = count; k >= 1; k--) {
    const start = at(cut, k, end)
    result.unshift(words.slice(start, end).join(' '))
    end = start
  }
  const spare = wanted - count
  const above = Math.floor(spare / 2)
  return [...Array<string>(above).fill(''), ...result, ...Array<string>(spare - above).fill('')].join('\n')
}

export function addLines(text: string, lines: number): string {
  const result = text.split('\n')
  while (result.length < lines) result.push('')
  return result.map((line, i) => (line.trim() === '' ? `Line ${i + 1}` : line)).join('\n')
}

function withoutPlaceholders(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/^Line \d+$/.test(line.trim()))
    .join('\n')
}

export type LineMemory = { texts: Map<number, string>; last: string }

export const newLineMemory = (): LineMemory => ({ texts: new Map(), last: '' })

export function changeLineCount(text: string, lines: number, memory: LineMemory): string {
  if (text !== memory.last) {
    memory.texts.clear()
    memory.texts.set(lineCount(text), text)
  }
  const current = lineCount(text)
  let result = memory.texts.get(lines)
  if (result === undefined) {
    if (lines === current) result = text
    else if (lines > current) result = addLines(text, lines)
    else result = addLines(wrapIntoLines(withoutPlaceholders(text), lines), lines)
  }
  memory.texts.set(lines, result)
  memory.last = result
  return result
}
