import { FUZZ } from '@biofigure-lab/uploads/fuzz-settings'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { cellsText, colCount, createTable, fullRange, parseCells, pasteCells, rowCount, runTableCommand, type CellRange, type TableCommand, type TableData } from './table-model'

const typed = fc.oneof(
  { arbitrary: fc.constantFrom('', 'A', '12.5', '"quoted"', '"', 'say "hi"', '  spaced  ', 'Größe', 'μg/ml', '=SUM(A1)', '😀', '"a', 'b"'), weight: 3 },
  { arbitrary: fc.string({ maxLength: 8 }).map((s) => s.replace(/[\t\r\n]/g, '')), weight: 1 },
)

const clipboardText = fc.oneof(
  fc
    .record({ rows: fc.array(fc.array(typed, { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 4 }), end: fc.constantFrom('', '\n', '\r\n', '\r'), lineEnd: fc.constantFrom('\n', '\r\n', '\r') })
    .map(({ rows, end, lineEnd }) => rows.map((row) => row.join('\t')).join(lineEnd) + end),
  fc.string({ maxLength: 40 }),
  fc.string({ unit: fc.constantFrom('a', '"', '\t', '\n', '\r', ' ', '""'), maxLength: 30 }),
)

const at = fc.record({ r: fc.nat({ max: 5 }), c: fc.nat({ max: 5 }) })

type Step = { kind: 'paste'; text: string; r: number; c: number } | { kind: 'command'; command: TableCommand; range: CellRange }

const COMMANDS: TableCommand[] = ['row-above', 'row-below', 'col-left', 'col-right', 'delete-rows', 'delete-cols', 'merge', 'unmerge', 'even-rows', 'even-cols']

const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ kind: fc.constant('paste' as const), text: clipboardText, r: fc.nat({ max: 6 }), c: fc.nat({ max: 6 }) }),
  fc.record({ kind: fc.constant('command' as const), command: fc.constantFrom(...COMMANDS), range: fc.record({ r0: fc.nat({ max: 6 }), c0: fc.nat({ max: 6 }), r1: fc.nat({ max: 6 }), c1: fc.nat({ max: 6 }) }) }),
)

const inside = (t: TableData, range: CellRange): CellRange => ({
  r0: Math.min(range.r0, rowCount(t) - 1),
  r1: Math.min(range.r1, rowCount(t) - 1),
  c0: Math.min(range.c0, colCount(t) - 1),
  c1: Math.min(range.c1, colCount(t) - 1),
})

function apply(t: TableData, s: Step): TableData {
  if (s.kind === 'command') return runTableCommand(t, inside(t, s.range), s.command).table
  const block = parseCells(s.text) ?? [[s.text]]
  const { r0, c0 } = inside(t, { r0: s.r, c0: s.c, r1: s.r, c1: s.c })
  return pasteCells(t, r0, c0, block)
}

function expectWellFormed(t: TableData) {
  const rows = rowCount(t)
  const cols = colCount(t)
  expect(rows).toBeGreaterThan(0)
  expect(cols).toBeGreaterThan(0)
  expect(t.cells).toHaveLength(rows)
  for (const row of t.cells) expect(row).toHaveLength(cols)
  for (const size of [...t.rowHeights, ...t.colWidths]) expect(Number.isFinite(size) && size > 0, `size ${size}`).toBe(true)
  const taken = new Set<string>()
  for (const m of t.merges) {
    expect(m.rows * m.cols, `merge ${JSON.stringify(m)}`).toBeGreaterThan(1)
    expect(m.r >= 0 && m.c >= 0 && m.r + m.rows <= rows && m.c + m.cols <= cols, `merge ${JSON.stringify(m)} in a ${rows}x${cols} table`).toBe(true)
    for (let r = m.r; r < m.r + m.rows; r++)
      for (let c = m.c; c < m.c + m.cols; c++) {
        expect(taken.has(`${r},${c}`), `two merges hold cell ${r},${c}`).toBe(false)
        taken.add(`${r},${c}`)
      }
  }
}

describe('tables with random pastes and commands', () => {
  it('reads any clipboard text as rows of cells without a line break in any cell', () => {
    fc.assert(
      fc.property(clipboardText, (text) => {
        const block = parseCells(text)
        if (block === undefined) {
          expect(text).not.toMatch(/[\t\n]/)
          return
        }
        expect(block.length).toBeGreaterThan(0)
        for (const row of block) for (const cell of row) expect(cell).not.toMatch(/[\r\n]/)
      }),
      FUZZ,
    )
  })

  it('reads a block exactly as Excel puts it on the clipboard back cell for cell', () => {
    const excelCell = fc.oneof(typed, typed.map((text) => `${text}\t${text}`), typed.map((text) => `${text}\r\n${text}`))
    fc.assert(
      fc.property(fc.array(fc.array(excelCell, { minLength: 2, maxLength: 4 }), { minLength: 1, maxLength: 4 }), (rows) => {
        const quote = (value: string) => (/^"|[\t\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
        const width = rows[0]!.length
        const even = rows.map((row) => Array.from({ length: width }, (_, c) => row[c] ?? ''))
        const clipboard = `${even.map((row) => row.map(quote).join('\t')).join('\r\n')}\r\n`
        const lineAsSpace = (value: string) => value.replace(/ *[\r\n]+ */g, ' ').trim()
        expect(parseCells(clipboard)).toEqual(even.map((row) => row.map((value) => (/[\r\n]/.test(value) ? lineAsSpace(value) : value))))
      }),
      FUZZ,
    )
  })

  it('stays well-formed through any mix of pastes and table commands, and holds each pasted block where it landed', () => {
    fc.assert(
      fc.property(fc.record({ rows: fc.integer({ min: 1, max: 4 }), cols: fc.integer({ min: 1, max: 4 }) }), fc.array(step, { maxLength: 8 }), ({ rows, cols }, steps) => {
        let table = createTable(rows, cols)
        for (const s of steps) {
          const before = table
          table = apply(table, s)
          expectWellFormed(table)
          if (s.kind === 'paste') {
            const block = parseCells(s.text) ?? [[s.text]]
            const { r0, c0 } = inside(before, { r0: s.r, c0: s.c, r1: s.r, c1: s.c })
            block.forEach((row, i) => row.forEach((text, j) => expect(table.cells[r0 + i]?.[c0 + j]?.text).toBe(text)))
          }
        }
      }),
      FUZZ,
    )
  })

  it('gives back the same cells when copied cells are pasted, over cells that already hold text', () => {
    fc.assert(
      fc.property(fc.array(fc.array(typed, { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 4 }), at, (texts, where) => {
        const width = Math.max(...texts.map((row) => row.length))
        let source = createTable(texts.length, width)
        texts.forEach((row, r) => row.forEach((text, c) => (source = pasteCells(source, r, c, [[text]]))))
        const range = fullRange(source, { r0: 0, c0: 0, r1: texts.length - 1, c1: width - 1 })
        const copied = cellsText(source, range)
        const back = parseCells(copied) ?? [[copied]]
        const full = pasteCells(createTable(1, 1), 0, 0, Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => 'old')))
        const target = pasteCells(full, where.r, where.c, back)
        const got = Array.from({ length: texts.length }, (_, r) => Array.from({ length: width }, (_, c) => target.cells[where.r + r]?.[where.c + c]?.text))
        const want = Array.from({ length: texts.length }, (_, r) => Array.from({ length: width }, (_, c) => source.cells[r]?.[c]?.text))
        expect(got).toEqual(want)
      }),
      FUZZ,
    )
  })
})
