import type { ChartData } from './chart-model'
import { minusLog10, minusLogNotes } from './chart-volcano'
import { plainSeries, type XyName, type XyPoint, type XyScene } from './chart-xy'

export type ManhattanSettings = {
  genomeWide: number
  suggestive: number
  lines: boolean
  top: number
  colors: [string, string]
}

export const MANHATTAN_DEFAULTS: ManhattanSettings = {
  genomeWide: 5e-8,
  suggestive: 1e-5,
  lines: true,
  top: 0,
  colors: ['#1F4E79', '#7EA6CC'],
}

export const manhattanSettings = (chart: Pick<ChartData, 'manhattan'>): ManhattanSettings => ({ ...MANHATTAN_DEFAULTS, ...chart.manhattan })

export function chromosomeName(n: number): string {
  return ({ 23: 'X', 24: 'Y', 25: 'XY', 26: 'MT' } as Record<number, string>)[n] ?? String(n)
}

const TOWER = 1_000_000

export function genomeLayout(chromosomes: readonly number[], lengths: ReadonlyMap<number, number>): { offset: Map<number, number>; min: number; max: number; ticks: number[]; names: string[] } {
  const total = chromosomes.reduce((sum, c) => sum + (lengths.get(c) ?? 0), 0)
  const gap = total * 0.006
  const offset = new Map<number, number>()
  const ticks: number[] = []
  const names: string[] = []
  let at = 0
  for (const c of chromosomes) {
    const length = lengths.get(c) ?? 0
    offset.set(c, at)
    ticks.push(at + length / 2)
    names.push(chromosomeName(c))
    at += length + gap
  }
  return { offset, min: -gap, max: Math.max(at, gap), ticks, names }
}

export function manhattanScene(chart: ChartData): XyScene {
  const s = manhattanSettings(chart)
  const chromosomes = chart.groups[0]?.values ?? []
  const positions = chart.groups[1]?.values ?? []
  const { values: ys, zeros, already } = minusLog10(chart.groups[2]?.values ?? [])
  const rows = Math.min(chromosomes.length, positions.length, ys.length)
  const lengths = new Map<number, number>()
  const usable: number[] = []
  for (let row = 0; row < rows; row++) {
    const c = chromosomes[row]
    const pos = positions[row]
    if (typeof c !== 'number' || !Number.isInteger(c) || c < 1 || typeof pos !== 'number' || !Number.isFinite(pos) || pos < 0 || typeof ys[row] !== 'number') continue
    usable.push(row)
    if (pos > (lengths.get(c) ?? -1)) lengths.set(c, pos)
  }
  const typed = Math.max(chromosomes.length, positions.length, chart.groups[2]?.values.length ?? 0)
  let leftOut = 0
  const pValues = chart.groups[2]?.values ?? []
  const used = new Set(usable)
  for (let row = 0; row < typed; row++) {
    if (used.has(row)) continue
    if (chromosomes[row] != null || positions[row] != null || pValues[row] != null) leftOut++
  }
  const order = [...lengths.keys()].sort((a, b) => a - b)
  const layout = genomeLayout(order, lengths)
  const place = new Map(order.map((c, i) => [c, i]))
  const xOf = (row: number) => (layout.offset.get(chromosomes[row] as number) ?? 0) + (positions[row] as number)
  const lists: [XyPoint[], XyPoint[]] = [[], []]
  for (const row of usable) lists[(place.get(chromosomes[row] as number) ?? 0) % 2]?.push({ x: xOf(row), y: ys[row] as number, row })
  const lineY = (p: number) => (p > 0 && p < 1 ? -Math.log10(p) : undefined)
  const wide = lineY(s.genomeWide)
  const suggest = lineY(s.suggestive)
  return {
    series: [plainSeries('Odd', s.colors[0], lists[0]), plainSeries('Even', s.colors[1], lists[1])],
    fits: [],
    x: { log: false, min: null, max: null, named: { min: layout.min, max: layout.max, ticks: layout.ticks, names: layout.names, log: false } },
    y: { log: false, min: chart.yMin, max: chart.yMax, extent: [0] },
    across: s.lines ? [...(suggest !== undefined ? [{ value: suggest, dashed: true, color: '#9CA3AF' }] : []), ...(wide !== undefined ? [{ value: wide, dashed: true, color: '#C0392B' }] : [])] : [],
    upright: [],
    names: topVariants(chart, s.top, usable, ys, suggest, xOf),
    notes: [...(leftOut > 0 ? [`${leftOut} ${leftOut === 1 ? 'row' : 'rows'} left out (missing or invalid chromosome, position or p value)`] : []), ...minusLogNotes({ zeros, already })],
    legend: false,
    thin: true,
    dot: 2,
    identityLine: false,
  }
}

function topVariants(chart: ChartData, top: number, usable: readonly number[], ys: readonly (number | null)[], above: number | undefined, xOf: (row: number) => number): XyName[] {
  const n = Math.max(0, Math.floor(top))
  const names = chart.rowNames ?? []
  if (n === 0 || names.length === 0) return []
  const chromosomes = chart.groups[0]?.values ?? []
  const positions = chart.groups[1]?.values ?? []
  const y = (row: number) => ys[row] ?? 0
  const pick = (pool: number[]) => {
    pool.sort((a, b) => y(b) - y(a))
    const picked: number[] = []
    for (const row of pool) {
      if (picked.length >= n) break
      if (!(names[row] ?? '').trim()) continue
      const near = picked.some((p) => chromosomes[p] === chromosomes[row] && Math.abs((positions[p] ?? 0) - (positions[row] ?? 0)) < TOWER)
      if (!near) picked.push(row)
    }
    return picked
  }
  const levels = [...(above !== undefined ? [above] : []), 4, 3, 2, 1, -Infinity].filter((level, i, all) => i === 0 || level < (all[i - 1] ?? Infinity))
  let picked: number[] = []
  for (const level of levels) {
    picked = pick(usable.filter((row) => y(row) >= level))
    if (picked.length >= n) break
  }
  return picked.map((row) => ({ x: xOf(row), y: y(row), text: (names[row] ?? '').trim() }))
}

const CHROMOSOME_MB = [248, 242, 198, 190, 181, 171, 159, 145, 138, 134, 135, 133, 114, 107, 102, 90, 83, 80, 59, 64, 47, 51]

export function manhattanStart(): Pick<ChartData, 'groups' | 'rowNames' | 'xTitle' | 'yTitle' | 'textStyles' | 'legend' | 'manhattan'> {
  let seed = 236
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const chromosomes: number[] = []
  const positions: number[] = []
  const ps: number[] = []
  const names: string[] = []
  const towers = [
    { c: 10, at: 112_998_590, top: 32, name: 'rs7903146' },
    { c: 6, at: 20_679_478, top: 11, name: 'rs7756992' },
    { c: 3, at: 12_351_626, top: 8.2, name: 'rs1801282' },
  ]
  CHROMOSOME_MB.forEach((mb, i) => {
    const c = i + 1
    const count = Math.round(mb * 0.8)
    for (let k = 0; k < count; k++) {
      chromosomes.push(c)
      positions.push(Math.round(((k + random()) / count) * mb * 1e6))
      ps.push(Number(random().toPrecision(3)))
      names.push(`rs${1_000_000 + chromosomes.length * 37}`)
    }
    for (const tower of towers.filter((t) => t.c === c)) {
      for (let k = 0; k < 40; k++) {
        const near = k === 0 ? 0 : (random() - 0.5) * 600_000
        chromosomes.push(c)
        positions.push(tower.at + Math.round(near))
        const height = k === 0 ? tower.top : tower.top * Math.max(0.15, 1 - Math.abs(near) / 300_000) * (0.7 + random() * 0.3)
        ps.push(Number((10 ** -height).toPrecision(3)))
        names.push(k === 0 ? tower.name : `rs${2_000_000 + chromosomes.length * 41}`)
      }
    }
  })
  return {
    groups: [
      { name: 'Chromosome', values: chromosomes },
      { name: 'Position', values: positions },
      { name: 'p value', values: ps },
    ],
    rowNames: names,
    xTitle: 'Chromosome',
    yTitle: '−log10 p',
    textStyles: { yTitle: [{ start: 4, end: 6, style: { script: 'sub' } }] },
    legend: false,
    manhattan: { ...MANHATTAN_DEFAULTS, top: 3, colors: [...MANHATTAN_DEFAULTS.colors] },
  }
}
