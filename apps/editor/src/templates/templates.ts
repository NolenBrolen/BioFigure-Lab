import type { PageMm } from '../editor/page-size'

export type FigureFile = {
  name: string
  page: PageMm
  slides: { id: string; canvas?: string; thumbnail?: string }[]
  thumbnail?: string
}

export type Template = {
  id: string
  name: string
  detail: string
  load: () => Promise<FigureFile>
}

const read = async (file: Promise<{ default: string }>): Promise<FigureFile> => JSON.parse((await file).default) as FigureFile

export const EXAMPLE_NAME = 'Example figure'
export const loadExample = () => read(import('./example.figure.json?raw'))

export const TEMPLATES: readonly Template[] = [
  { id: 'cell-culture', name: 'Cell culture workflow', detail: 'Step cards, method note, bar chart', load: () => read(import('./cell-culture.figure.json?raw')) },
  { id: 'signaling-pathway', name: 'Signaling pathway', detail: 'Pathway from receptor to nucleus, chart', load: () => read(import('./signaling-pathway.figure.json?raw')) },
  { id: 'vaccine-study', name: 'Study timeline', detail: 'Experiment timeline, immune cells, chart', load: () => read(import('./vaccine-study.figure.json?raw')) },
  { id: 'multi-panel', name: 'Multi-panel results', detail: 'Graph layout A, B, C', load: () => read(import('./multi-panel.figure.json?raw')) },
  { id: 'gene-to-protein', name: 'Gene to protein', detail: 'DNA, mRNA, protein in their compartments', load: () => read(import('./gene-to-protein.figure.json?raw')) },
  { id: 'graphical-abstract', name: 'Graphical abstract', detail: 'Problem, method and finding, with a chart', load: () => read(import('./graphical-abstract.figure.json?raw')) },
  { id: 'control-vs-treatment', name: 'Control vs treatment', detail: 'Two matching sides and a result chart', load: () => read(import('./control-vs-treatment.figure.json?raw')) },
  { id: 'dose-response-plate', name: 'Dose-response plate', detail: '96-well plate map, key and dose curve', load: () => read(import('./dose-response-plate.figure.json?raw')) },
  { id: 'microscopy', name: 'Microscopy figure', detail: 'Zoom inset, scale bar and a labeled cell', load: () => read(import('./microscopy.figure.json?raw')) },
  { id: 'cell-cycle', name: 'Cell cycle', detail: 'G1, S, G2 and M round a ring', load: () => read(import('./cell-cycle.figure.json?raw')) },
]
