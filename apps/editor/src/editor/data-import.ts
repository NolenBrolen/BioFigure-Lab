import type { ImportChoice, ImportOrientation, ImportSheet, ImportTools } from '@biofigure-lab/ui/components/graph-panel/ImportPreview'
import { t } from '@biofigure-lab/i18n'
import Papa from 'papaparse'

import { evenRows, parseNumber, type ChartGroup } from './chart-model'

export type Table = string[][]

export type { ImportChoice, ImportOrientation, ImportSheet }

const BIG_FILE = 1_000_000

export class ImportCanceled extends Error {
  constructor() {
    super('Import canceled')
    this.name = 'ImportCanceled'
  }
}

export const isSpreadsheet = (name: string) => /\.xlsx$/i.test(name)

export function guessDelimiter(text: string): string | undefined {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '').slice(0, 30)
  if (lines.length === 0) return undefined
  return ['\t', ';'].find((mark) => lines.every((line) => line.includes(mark)))
}

export function readText(text: string): Table {
  const result = Papa.parse<string[]>(text, { delimiter: guessDelimiter(text), delimitersToGuess: [',', '\t', ';', '|'], skipEmptyLines: 'greedy' })
  return result.data.map((row) => row.map((cell) => String(cell)))
}

export async function readFile(file: File, options: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {}): Promise<ImportSheet[]> {
  const { signal, onProgress } = options
  if (signal?.aborted) throw new ImportCanceled()
  if (isSpreadsheet(file.name)) {
    const { default: readSheets } = await import('read-excel-file/universal')
    const sheets = await readSheets(file)
    if (signal?.aborted) throw new ImportCanceled()
    return sheets.map((sheet) => ({ name: sheet.sheet, rows: sheet.data.map((row) => row.map(cellText)) }))
  }
  const delimiter = guessDelimiter(await file.slice(0, 8192).text())
  const rows = await new Promise<Table>((resolve, reject) => {
    const collected: Table = []
    Papa.parse<string[]>(file, {
      delimiter,
      delimitersToGuess: [',', '\t', ';', '|'],
      skipEmptyLines: 'greedy',
      worker: file.size > BIG_FILE && Papa.WORKERS_SUPPORTED,
      chunk: (results, parser) => {
        for (const row of results.data) collected.push(row.map((cell) => String(cell)))
        if (file.size > 0) onProgress?.(Math.min(results.meta.cursor / file.size, 1))
        if (signal?.aborted) parser.abort()
      },
      complete: () => (signal?.aborted ? reject(new ImportCanceled()) : resolve(collected)),
      error: (error) => reject(error),
    })
  })
  return [{ name: file.name, rows }]
}

function cellText(cell: string | number | boolean | Date | null): string {
  if (cell === null) return ''
  if (cell instanceof Date) return cell.toISOString().slice(0, 10)
  return String(cell)
}

function padded(rows: Table): Table {
  const width = Math.max(0, ...rows.map((row) => row.length))
  return rows.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ''))
}

export function orient(rows: Table, orientation: ImportOrientation): Table {
  const even = padded(rows)
  if (orientation === 'columns') return even
  return Array.from({ length: even[0]?.length ?? 0 }, (_, c) => even.map((row) => row[c] ?? ''))
}

const isBlank = (cell: string) => cell.trim() === ''
const isText = (cell: string) => !isBlank(cell) && parseNumber(cell) === null

export function looksLikeHeader(rows: Table, orientation: ImportOrientation): boolean {
  const lines = orient(rows, orientation)
  const [first, ...rest] = lines
  if (!first || rest.length === 0) return false
  const below = (c: number) => rest.map((row) => parseNumber(row[c] ?? '')).filter((v): v is number => v !== null)
  const dataColumns = first.map((_, c) => c).filter((c) => below(c).length > 0)
  if (dataColumns.some((c) => isText(first[c] ?? ''))) return true
  if (dataColumns.length === 0 && first.some(isText)) return true
  const labels = dataColumns.map((c) => parseNumber(first[c] ?? ''))
  if (labels.length < 3 || labels.some((v) => v === null)) return false
  const numbers = labels as number[]
  if (!numbers.every((v, i) => i === 0 || v > (numbers[i - 1] ?? Infinity))) return false
  const outside = dataColumns.filter((c, i) => {
    const under = below(c)
    return under.length >= 3 && (((numbers[i] ?? 0) < Math.min(...under)) || ((numbers[i] ?? 0) > Math.max(...under)))
  })
  return outside.length * 2 >= dataColumns.length
}

export function textColumns(rows: Table, orientation: ImportOrientation, header: boolean): boolean[] {
  const lines = orient(rows, orientation).slice(header ? 1 : 0)
  const width = lines[0]?.length ?? 0
  return Array.from({ length: width }, (_, c) => !lines.some((row) => parseNumber(row[c] ?? '') !== null))
}

export const importTools: ImportTools = { orient, looksLikeHeader, textColumns }

export function buildGroups(rows: Table, choice: Pick<ImportChoice, 'header' | 'orientation' | 'leftOut'>): ChartGroup[] {
  const lines = orient(rows, choice.orientation)
  const names = choice.header ? (lines[0] ?? []) : []
  const body = choice.header ? lines.slice(1) : lines
  const groups: ChartGroup[] = []
  for (let c = 0; c < (lines[0]?.length ?? 0); c++) {
    if (choice.leftOut.includes(c)) continue
    groups.push({ name: (names[c] ?? '').trim() || `Group ${c + 1}`, values: body.map((row) => parseNumber(row[c] ?? '')) })
  }
  return trimEmptyRows(evenRows(groups))
}

function trimEmptyRows(groups: ChartGroup[]): ChartGroup[] {
  let rows = Math.max(0, ...groups.map((g) => g.values.length))
  while (rows > 0 && groups.every((g) => g.values[rows - 1] === null)) rows--
  return groups.map((g) => ({ ...g, values: g.values.slice(0, rows) }))
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function pastedName(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return t('defaults.pasted', { ns: 'canvas', when: `${date.getDate()} ${MONTHS[date.getMonth()]} ${two(date.getHours())}:${two(date.getMinutes())}` })
}
