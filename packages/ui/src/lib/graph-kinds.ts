
export type UprightKind = 'bar' | 'line' | 'scatter' | 'point' | 'slope' | 'dots-bars' | 'before-after' | 'dots-spread' | 'dots-box' | 'dots-violin' | 'floating' | 'box' | 'violin' | 'heatmap' | 'xy' | 'xy-line' | 'bar-line' | 'bar-grouped' | 'bar-stacked' | 'histogram' | 'ecdf' | 'ridgeline' | 'raincloud' | 'estimation' | 'volcano' | 'manhattan' | 'bland-altman' | 'survival' | 'forest' | 'pie' | 'donut' | 'area-stacked' | 'venn' | 'raster' | 'sankey' | 'dot-plot' | 'ellipses'

export type LyingKind = 'bar-h' | 'point-h' | 'floating-h' | 'box-h' | 'violin-h' | 'raincloud-h'

export type ChartKind = UprightKind | LyingKind

/** Whether a graph lies down: groups run down the side and the values along the bottom. */
export const isHorizontal = (kind: ChartKind): kind is LyingKind => kind.endsWith('-h')

/** The upright graph a lying-down one is drawn from (an upright graph is its own). */
export const uprightKind = (kind: ChartKind): UprightKind => (isHorizontal(kind) ? (kind.slice(0, -2) as UprightKind) : kind)

const WITH_ERROR_BARS: UprightKind[] = ['bar', 'line', 'scatter', 'point', 'slope', 'dots-bars', 'dots-spread', 'bar-line', 'bar-grouped', 'bar-stacked']
export const usesErrorBars = (kind: ChartKind) => WITH_ERROR_BARS.includes(uprightKind(kind))

const WITH_DOTS: UprightKind[] = ['scatter', 'dots-bars', 'before-after', 'dots-spread', 'dots-box', 'dots-violin', 'raincloud']
export const showsDots = (kind: ChartKind) => WITH_DOTS.includes(uprightKind(kind))

/** Graphs that depend on the whole spread of values (their range reaches the axis), not only the mean. */
export const usesSpread = (kind: ChartKind) => showsDots(kind) || ['floating', 'box', 'violin'].includes(uprightKind(kind))

/** Graphs whose bars grow from zero, so their axis always includes it. */
export const startsAtZero = (kind: ChartKind) => ['bar', 'dots-bars', 'bar-line', 'bar-grouped', 'bar-stacked'].includes(uprightKind(kind))

/** A heatmap: a matrix of colored cells (rows and columns named), not groups of replicates; no axes, error bars or tests. */
export const isHeatmap = (kind: ChartKind) => kind === 'heatmap'

/** An XY chart: the first column holds the x values and every other column is a series of y values, drawn as dots at real numeric x (joined by a line for `xy-line`). */
export const isXy = (kind: ChartKind) => kind === 'xy' || kind === 'xy-line'

/**
 * Grouped bars (BIO-224) and stacked bars (BIO-225): each group holds a set of replicates per sub-group (the "Grouped"
 * data layout: groups × sub-groups), drawn side by side or stacked into one bar.
 */
export const isGrouped = (kind: ChartKind) => kind === 'bar-grouped' || kind === 'bar-stacked'

/** Stacked bars (BIO-225): each group's sub-groups (its parts) stacked into one bar. */
export const isStacked = (kind: ChartKind) => kind === 'bar-stacked'

/**
 * A distribution chart: each group's values drawn as a whole distribution along a numeric value axis at the bottom
 * (histogram, cumulative distribution, ridgeline; chart-dist-plots). No error bars or brackets.
 */
export const isDistributionPlot = (kind: ChartKind) => kind === 'histogram' || kind === 'ecdf' || kind === 'ridgeline'

/**
 * An estimation plot (BIO-234): every value as a dot plus each group's mean difference from the first group, with its
 * bootstrap 95% CI and distribution (chart-estimation). No error bars or brackets; the first group is the control.
 */
export const isEstimation = (kind: ChartKind) => kind === 'estimation'

/**
 * The XY presets (BIO-235..237): charts with their own data columns (a p value, a chromosome, two methods) that are worked
 * out into x and y and drawn by the XY chart's code, with their own lines, colors and names on top.
 */
export type XyPresetKind = 'volcano' | 'manhattan' | 'bland-altman' | 'dot-plot' | 'ellipses'
export const isXyPreset = (kind: ChartKind): kind is XyPresetKind => kind === 'volcano' || kind === 'manhattan' || kind === 'bland-altman' || kind === 'dot-plot' || kind === 'ellipses'

/** A Kaplan–Meier survival chart: the first column holds each subject's time, every other column is a group coded 1 (died) or 0 (censored), drawn as falling staircases. */
export const isSurvival = (kind: ChartKind) => kind === 'survival'

/** A forest plot: one row per study (its name, estimate, lower and upper end, and an optional weight), squares on interval lines, a no-effect line and an overall diamond. */
export const isForest = (kind: ChartKind) => kind === 'forest'

/** Graphs whose data table names its rows (the heatmap's rows, the volcano plot's genes, the Manhattan plot's variants, the forest plot's studies, the dot plot's rows, each sample's group on a group ellipse chart). */
export const usesRowNames = (kind: ChartKind) => kind === 'heatmap' || kind === 'volcano' || kind === 'manhattan' || kind === 'forest' || kind === 'dot-plot' || kind === 'ellipses'

/** A pie or donut chart: each group is a slice, sized by its share of the whole; no axes, error bars or tests. */
export const isPie = (kind: ChartKind) => kind === 'pie' || kind === 'donut'

/** A stacked area chart: data shaped like an XY chart's (first column x, every other column a layer), the layers piled up over a real numeric x. */
export const isStackedArea = (kind: ChartKind) => kind === 'area-stacked'

/** Charts whose first data column holds the x values rather than a group: XY charts and stacked areas. */
export const hasXColumn = (kind: ChartKind) => isXy(kind) || isStackedArea(kind)

/** A Venn diagram: two or three overlapping circles with a count per region; its sets are the first groups (names and colors), its counts or lists live in `venn`. */
export const isVenn = (kind: ChartKind) => kind === 'venn'

/** A raster event plot: each column is one row (a trial or neuron) of event times, drawn as ticks along a time axis. */
export const isRaster = (kind: ChartKind) => kind === 'raster'

/** A Sankey diagram: rows of from, to and amount, drawn as bands flowing between nodes in columns; no axes, error bars or tests. */
export const isSankey = (kind: ChartKind) => kind === 'sankey'
