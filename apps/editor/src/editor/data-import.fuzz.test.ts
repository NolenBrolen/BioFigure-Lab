import { FUZZ } from '@biofigure-lab/uploads/fuzz-settings'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { createChart, parseNumber, parsePasted, pasteInto, type ChartGroup } from './chart-model'
import { buildGroups, looksLikeHeader, orient, readText, textColumns } from './data-import'

const CELLS = [
  '1', '-2.5', '3,5', '1.234,5', '1,234.5', '1 234', '12%', '"7"', '“8”', '1e3', '1,5e3', '1e999', '-1e999', '1e-400',
  'NaN', 'Infinity', '-0', '0x10', ' 4 ', '', ' ', 'abc', 'Größe', 'Drug A', '½', '٣', '--5', '5-', '.', ',', '1,2,3',
  '1,23,456', '"a,b"', '"multi\nline"', '"unclosed', '−3', '+4', '#N/A', '=SUM(A1:A2)', ' ', 'μg/ml',
]

const cell = fc.oneof({ arbitrary: fc.constantFrom(...CELLS), weight: 4 }, { arbitrary: fc.double().map(String), weight: 1 }, { arbitrary: fc.string({ maxLength: 6 }), weight: 1 })

const tableText = fc
  .record({
    rows: fc.array(fc.array(cell, { maxLength: 6 }), { maxLength: 8 }),
    separator: fc.constantFrom('\t', ',', ';', '|', '  '),
    lineEnd: fc.constantFrom('\n', '\r\n', '\r'),
    endsWithLine: fc.boolean(),
  })
  .map(({ rows, separator, lineEnd, endsWithLine }) => rows.map((row) => row.join(separator)).join(lineEnd) + (endsWithLine ? lineEnd : ''))

const anyText = fc.oneof({ arbitrary: tableText, weight: 6 }, { arbitrary: fc.string({ maxLength: 60 }), weight: 1 }, { arbitrary: fc.string({ unit: 'binary', maxLength: 60 }), weight: 1 })

function expectChartReady(groups: ChartGroup[]) {
  const lengths = new Set(groups.map((g) => g.values.length))
  expect(lengths.size, `group lengths ${[...lengths].join(', ')}`).toBeLessThanOrEqual(1)
  for (const group of groups) {
    expect(group.name.trim(), 'a group without a name').not.toBe('')
    for (const value of group.values) expect(value === null || Number.isFinite(value), `value ${value}`).toBe(true)
  }
}

describe('chart data from random text', () => {
  it('reads any cell as a real number or a blank', () => {
    fc.assert(
      fc.property(fc.oneof(cell, fc.string({ unit: 'binary', maxLength: 20 })), (text) => {
        const value = parseNumber(text)
        expect(value === null || Number.isFinite(value)).toBe(true)
      }),
      FUZZ,
    )
  })

  it('imports any text file into evenly long, named groups, whatever the preview options', () => {
    fc.assert(
      fc.property(anyText, fc.boolean(), fc.constantFrom('columns' as const, 'rows' as const), fc.array(fc.nat({ max: 7 }), { maxLength: 3 }), (text, header, orientation, leftOut) => {
        const rows = readText(text)
        for (const row of rows) for (const value of row) expect(typeof value).toBe('string')
        const width = orient(rows, orientation)[0]?.length ?? 0
        expect(typeof looksLikeHeader(rows, orientation)).toBe('boolean')
        expect(textColumns(rows, orientation, header).length).toBeLessThanOrEqual(width)
        const groups = buildGroups(rows, { header, orientation, leftOut })
        expect(groups.length).toBe(width - new Set(leftOut.filter((c) => c < width)).size)
        expectChartReady(groups)
      }),
      FUZZ,
    )
  })

  it('pastes any text into the chart table, in whichever cell it lands', () => {
    fc.assert(
      fc.property(anyText, fc.nat({ max: 4 }), fc.nat({ max: 1 }), (text, r, c) => {
        expectChartReady(parsePasted(text))
        const chart = { ...createChart('bar', 'sd'), groups: [{ name: 'A', values: [1, 2] }, { name: 'B', values: [3, null] }] }
        const pasted = pasteInto(chart, text, { r, c })
        expectChartReady(pasted.groups)
        expect(pasted.groups.length).toBeGreaterThanOrEqual(1)
      }),
      FUZZ,
    )
  })
})
