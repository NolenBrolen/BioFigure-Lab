
export const MATPLOTLIB_VERSION = 'v3.11.2'

/** matplotlib's default category cycle ("C0" to "C9"). Has a red and a green, so it is not color-blind safe. */
export const TAB10: readonly string[] = [
  '#1f77b4',
  '#ff7f0e',
  '#2ca02c',
  '#d62728',
  '#9467bd',
  '#8c564b',
  '#e377c2',
  '#7f7f7f',
  '#bcbd22',
  '#17becf',
]

/** tab10 with a lighter partner after each color. */
export const TAB20: readonly string[] = [
  '#1f77b4',
  '#aec7e8',
  '#ff7f0e',
  '#ffbb78',
  '#2ca02c',
  '#98df8a',
  '#d62728',
  '#ff9896',
  '#9467bd',
  '#c5b0d5',
  '#8c564b',
  '#c49c94',
  '#e377c2',
  '#f7b6d2',
  '#7f7f7f',
  '#c7c7c7',
  '#bcbd22',
  '#dbdb8d',
  '#17becf',
  '#9edae5',
]

export type MatplotlibMapId = 'viridis' | 'cividis' | 'plasma' | 'inferno' | 'magma'

/** The color-blind-friendly continuous maps, low to high, 11 steps each. */
export const MATPLOTLIB_MAPS: Readonly<Record<MatplotlibMapId, readonly string[]>> = {
  viridis: ['#440154', '#482576', '#414487', '#355f8d', '#2a788e', '#21918c', '#22a884', '#42be71', '#7ad151', '#bddf26', '#fde725'],
  cividis: ['#00224e', '#0c3470', '#35456c', '#4f576c', '#666970', '#7d7c78', '#948e77', '#ada272', '#c8b866', '#e5cf52', '#fee838'],
  plasma: ['#0d0887', '#43039e', '#6a00a8', '#8f0da4', '#b12a90', '#cc4778', '#e16462', '#f1834c', '#fca636', '#fcce25', '#f0f921'],
  inferno: ['#000004', '#180c3c', '#420a68', '#6a176e', '#932667', '#bc3754', '#dd513a', '#f3761b', '#fca50a', '#f6d746', '#fcffa4'],
  magma: ['#000004', '#150e38', '#3b0f70', '#641a80', '#8c2981', '#b73779', '#de4968', '#f66e5c', '#fe9f6d', '#fecf92', '#fcfdbf'],
}
