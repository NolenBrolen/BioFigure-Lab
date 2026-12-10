import { tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Callout } from '@biofigure-lab/ui/components/callout/Callout'
import { ChartTextField, type ScriptText } from '@biofigure-lab/ui/components/chart-text-field/ChartTextField'
import { ColorInput, ColorMenu } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { ReferenceLines } from '@biofigure-lab/ui/components/reference-lines/ReferenceLines'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Select } from '@biofigure-lab/ui/components/select/Select'
import { Slider } from '@biofigure-lab/ui/components/slider/Slider'
import { FontPicker, type FontOption } from '@biofigure-lab/ui/components/text-controls/FontPicker'
import { TextField } from '@biofigure-lab/ui/components/text-field/TextField'
import { Tooltip } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'
import { dataSummary } from '@biofigure-lab/ui/components/graph-panel/ChartDataSection'
import { ErrorBarPicker, errorBarInfo } from '@biofigure-lab/ui/components/graph-panel/ErrorBarPicker'
import { GraphTypePicker, graphType, usesErrorBars } from '@biofigure-lab/ui/components/graph-panel/GraphTypePicker'
import { isDistributionPlot, isEstimation, isForest, isGrouped, isHeatmap, isPie, isRaster, isSankey, isStacked, isStackedArea, isSurvival, isVenn, isXy, isXyPreset, uprightKind } from '@biofigure-lab/ui/lib/graph-kinds'
import { Tabs } from '@biofigure-lab/ui/components/tabs/Tabs'
import { MATPLOTLIB_MAPS, TAB10, TAB20 } from '@biofigure-lab/ui/lib/matplotlib-colors'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { ExpandedControls, useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useSheetTitleEnd } from '@biofigure-lab/ui/lib/sheet-title'
import { Activity, Ban, ChartNoAxesCombined, ChartScatter, ChartSpline, Columns2, Crosshair, Flag, Grid2x2, ListOrdered, Link2, MoveHorizontal, Repeat, Rows3, Target, TrendingUp, Waves, Waypoints, ArrowDownUp } from 'lucide-react'
import { AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, Asterisk, Captions, ChartColumn, ChartColumnDecreasing, ChartColumnIncreasing, ChevronRight, Palette, RotateCcw, Ruler, Search, SlidersHorizontal, Table2, Type, X, type LucideIcon } from 'lucide-react'
import { useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { measureText } from '../editor/ChartObject'
import { framePatch, hiddenOnLog } from '../editor/chart-axis-style'
import { usePanelTab } from './panel-tab'
import { FrameBoxIcon, FrameNoneIcon, FrameOpenIcon, GridDashedIcon, GridDottedIcon, GridNoneIcon, GridSolidIcon, ScaleLinearIcon, ScaleLogIcon } from './chart-frame-icons'
import { COLOR_BLIND_SAFE, drawChart, groupColor, parseNumber, sampleGradient, valueSpans, yAxis, type ChartData, type TextAlign } from '../editor/chart-model'
import { allowsBreak, breakProblem, orderedBreak, suggestBreak } from '../editor/chart-axis-break'
import type { ChartTextField as ChartTextKey } from '../editor/chart-text'
import { CORRECTED_TESTS, CORRECTIONS, defaultCorrection, STAT_TESTS, VALUE_TESTS, PAIRED_TESTS } from '../editor/chart-stats'
import { FONTS, fontCategoryName, fontStack } from '../editor/fonts'
import { NumberField as SizeField } from './fields'
import { comboOf, isCombo, lineChart, type ComboLine } from '../editor/chart-combo'
import { coloredCount, groupedOf, offersTest, showsErrorBars, subgroupLabel, subgroupNames, testFor } from '../editor/chart-grouped'
import { distSettings, distValueAxis } from '../editor/chart-dist-plots'
import { estimationValueAxis } from '../editor/chart-estimation'
import { HeatmapColorRows, HeatmapLabelRows, LiveField, ScaleSummary } from './HeatmapProperties'
import { bandEdges, bandNames, byLines, colorsByLines, sortsBars } from '../editor/chart-waterfall'
import { hiddenOnXyLog, replicatesOf, xyAxes, xyColumns } from '../editor/chart-xy'
import { ErrorStyleRow, showsErrorStyle } from './ErrorStyleRow'
import { presetPanel, PresetSwatches } from './PresetProperties'
import { sceneAxes } from '../editor/chart-xy-presets'
import { DotsSummary, fitSummary, XyColorByRows, XyDotRows, XyFitRows, XyPlotRows, XyRangeRows, XyReplicatesRow, XySizeByRows } from './XyProperties'
import { DistKindRows, KsTestRows } from './DistProperties'
import { survivalAxes, survivalSettings } from '../editor/chart-survival'
import { SurvivalPlotRows, SurvivalStatsRows } from './SurvivalProperties'
import { forestAxis } from '../editor/chart-forest'
import { ForestPlotRows } from './ForestProperties'
import { PieRows } from './PieProperties'
import { AreaColorRows, AreaRows } from './AreaProperties'
import { areaAxes } from '../editor/chart-area'
import { useVennSummary, VennDataRows } from './VennProperties'
import { RasterColorRows, RasterRangeRows, RasterStimulusRows, TicksSummary } from './RasterProperties'
import { eventCount } from '../editor/chart-raster'
import { NodesSummary, SankeyColorRows, SankeyNodeRows } from './SankeyProperties'
import { sankeyFlows, sankeyNodeNames } from '../editor/chart-sankey'
import { OpacityRow, PropNote, PropRow, PropRows, PropertiesHeader, SizeRow, type SizeChange } from './properties-pane'

const tp = tFor('properties')

const ID_FONTSIZE = 'fontSize'

const FONT_OPTIONS: FontOption[] = FONTS.map((font) => ({ name: font.name, get category() { return fontCategoryName(font.category) }, family: fontStack(font) }))

export const Y_UNITS = ['%', 'mM', 'µM', 'nM', 'pM', 'mg/mL', 'µg/mL', 'ng/mL', 'pg/mL', 'cells/mL', 'CFU/mL', 'AU', 'RFU', 'RLU', 'OD₆₀₀', 'kDa', 'bp', 's', 'min', 'h', 'days', '°C', 'mmHg', 'mg/kg'] as const
const NO_UNIT = 'none'
const CUSTOM_UNIT = 'custom'

const ALIGNS = [
  { align: 'left', icon: AlignLeft, get label() { return tp('chart.alignLeft') } },
  { align: 'center', icon: AlignCenter, get label() { return tp('chart.alignCenter') } },
  { align: 'right', icon: AlignRight, get label() { return tp('chart.alignRight') } },
] as const

function AlignButtons({ what, compact = false, value, onChange }: { what: string; compact?: boolean; value: TextAlign; onChange: (align: TextAlign) => void }) {
  const { t } = useTranslation('properties')
  const expanded = useExpandedControls()
  if (expanded) {
    const bar = <Segmented label={what} compact={compact} value={value} options={ALIGNS.map(({ align, icon, label }) => ({ id: align, name: label, icon }))} onChange={onChange} />
    return compact ? <div className="w-[7.5rem] shrink-0">{bar}</div> : bar
  }
  return (
    <div className="flex gap-1">
      {ALIGNS.map(({ align, icon, label }) => (
        <IconButton key={align} icon={icon} label={t('chart.whatLabel', { what, label })} pressed={value === align} onClick={() => onChange(align)} />
      ))}
    </div>
  )
}

export function Segmented<T extends string>({ label, compact = false, value, options, onChange }: { label: string; compact?: boolean; value: T; options: { id: T; name: string; hint?: string; icon?: ComponentType<{ className?: string }> }[]; onChange: (value: T) => void }) {
  const expanded = useExpandedControls()
  return (
    <div role="radiogroup" aria-label={label} className={cn('grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1', expanded && 'w-full')}>
      {options.map((option) => {
        const button = (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={value === option.id}
            aria-label={option.icon ? option.name : undefined}
            onClick={() => onChange(option.id)}
            className={cn(
              'flex items-center justify-center rounded-md',
              expanded ? (compact ? 'h-9 text-sm' : 'h-10 text-sm') : 'h-7 text-xs',
              value === option.id ? 'bg-panel text-foreground shadow-(--elevation-sm)' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.icon ? <option.icon className="size-5" aria-hidden="true" /> : option.name}
          </button>
        )
        return option.hint && !expanded ? (
          <Tooltip key={option.id} label={option.hint}>
            {button}
          </Tooltip>
        ) : (
          button
        )
      })}
    </div>
  )
}

function NumberField({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const shown = String(Number(value.toPrecision(6)))
  const [commits, setCommits] = useState(0)
  return (
    <TextField
      key={`${shown}:${commits}`}
      label={label}
      hideLabel
      inputMode="decimal"
      exponent
      defaultValue={shown}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      onBlur={(event) => {
        const next = parseNumber(event.target.value)
        if (next !== null && next !== value) {
          onCommit(next)
          setCommits((n) => n + 1)
        } else event.target.value = shown
      }}
    />
  )
}

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean, mergeKey?: string) => void
  onSave: () => void
  onShowData: () => void
  dataSection?: ReactNode
  data?: ReactNode
  size: { width: number; height: number }
  opacity: number
  onResize: (change: SizeChange, keepProportions: boolean) => void
  onOpacity: (opacity: number) => void
  usedColors?: () => readonly string[]
  header?: { backLabel: string; picture: ReactNode; name: string; onBack: () => void }
}

const TEST_ICONS: Record<string, LucideIcon> = {
  none: Ban, ttest: Columns2, anova: ChartColumn, mannwhitney: ArrowDownUp, paired: Link2, control: Target, kruskal: ListOrdered, wilcoxon: Waypoints,
  rmanova: Repeat, welchanova: Waves, friedman: Rows3, pearson: TrendingUp, spearman: ChartSpline, regression: ChartScatter, onesample: Crosshair,
  onesamplewilcoxon: Flag, trend: ChartNoAxesCombined, shapiro: Activity, brownforsythe: MoveHorizontal, twoway: Grid2x2,
}

export function ChartProperties({ chart, onChange, onSave, onShowData, dataSection, data, size, opacity, onResize, onOpacity, usedColors, header }: Props) {
  const { t } = useTranslation('properties')
  const [open, setOpen] = useState<ChartSection | null>(null)
  usePanelTab((tab) => (tab === 'chart-colors' ? setOpen('Colors') : tab === 'chart-data' && setOpen('Data')))
  const [axisTab, setAxisTab] = useState<'y' | 'x' | 'line'>('y')
  const expanded = useExpandedControls()
  const rich = (key: ChartTextKey) => ({
    value: { text: chart[key], runs: chart.textStyles?.[key] },
    onChange: (next: ScriptText) => onChange({ [key]: next.text, textStyles: { ...chart.textStyles, [key]: next.runs } }, false),
    onDone: onSave,
  })
  const listedUnit = chart.yUnit === '' || (Y_UNITS as readonly string[]).includes(chart.yUnit)
  const [customUnit, setCustomUnit] = useState(!listedUnit)
  const unitChoice = customUnit || !listedUnit ? CUSTOM_UNIT : chart.yUnit || NO_UNIT
  const customRange = chart.yMin !== null || chart.yMax !== null
  const xy = isXy(chart.kind)
  const dist = isDistributionPlot(chart.kind)
  const estimation = isEstimation(chart.kind)
  const preset = isXyPreset(chart.kind) ? presetPanel({ chart, onChange, onSave, usedColors }) : undefined
  const survival = isSurvival(chart.kind)
  const forest = isForest(chart.kind)
  const area = isStackedArea(chart.kind)
  const axis = survival ? survivalAxes(chart).y : xy ? xyAxes(chart).y : area ? areaAxes(chart).y : preset ? sceneAxes(chart).y : dist ? distValueAxis(chart) : estimation ? estimationValueAxis(chart) : yAxis(chart)
  const breakNote = xy ? undefined : breakProblem(chart, axis)
  const toasts = useToast()
  const grouped = isGrouped(chart.kind)
  const bands = byLines(chart) ? bandNames(bandEdges(chart)) : undefined
  const colored = bands ?? (grouped ? subgroupNames(chart).map((_, j) => subgroupLabel(chart, j)) : survival || area ? chart.groups.slice(1).map((g) => g.name) : forest ? [t('forest.studies'), t('forest.overall')] : chart.groups.map((g) => g.name))
  const setColor = (i: number, color: string) => {
    const colors = colored.map((_, j) => groupColor(chart, j))
    colors[i] = color
    onChange({ colors })
  }

  const stacked = isStacked(chart.kind)
  const withBars = (usesErrorBars(chart.kind) && showsErrorBars(chart)) || (xy && replicatesOf(chart) > 1)
  const pie = isPie(chart.kind)
  const phoneInside = expanded && uprightKind(chart.kind) === 'bar' && chart.errorBars !== 'none'
  const kindRows = (
    <>
      <PropRow id="Kind" label={t('chart.kind')} top wide={!expanded}>
        <div className="min-w-0 flex-1">
          <GraphTypePicker value={chart.kind} onChange={(kind) => onChange({ kind })} />
        </div>
      </PropRow>
      {xy && <XyReplicatesRow chart={chart} onChange={onChange} />}
      {withBars && (
      <>
      <PropRow id="Error bars" label={t('chart.errorBars')} top wide={!expanded} hideLabel={phoneInside}>
        <div className={cn('min-w-0 flex-1', phoneInside && 'pt-3')}>
          {phoneInside ? (
            <PhoneCaption text={t('chart.errorBars')}>
              <ErrorBarPicker value={chart.errorBars} onChange={(errorBars) => onChange({ errorBars })} />
            </PhoneCaption>
          ) : (
            <ErrorBarPicker value={chart.errorBars} onChange={(errorBars) => onChange({ errorBars })} />
          )}
        </div>
        {phoneInside && (
          <div className="w-[6.5rem] shrink-0 pt-3">
            <PhoneCaption text={t('chart.insideBar')}>
            <Segmented
              label={t('chart.errorBarInsideThe')}
              value={chart.errorInside ? 'inside' : 'outside'}
              options={[
                { id: 'outside', name: t('chart.errorBarOnTop'), icon: ERROR_BAR_OUTSIDE },
                { id: 'inside', name: t('chart.errorBarAlsoInside'), icon: ERROR_BAR_INSIDE },
              ]}
              onChange={(choice) => onChange({ errorInside: choice === 'inside' })}
            />
            </PhoneCaption>
          </div>
        )}
      </PropRow>
      {!expanded && uprightKind(chart.kind) === 'bar' && chart.errorBars !== 'none' && (
        <PropRow id="Inside bar" label={t('chart.insideBar')}>
          <Toggle label={t('chart.errorBarAlsoInside')} hideLabel checked={chart.errorInside} onCheckedChange={(errorInside) => onChange({ errorInside })} />
        </PropRow>
      )}
      {showsErrorStyle(chart) && <ErrorStyleRow chart={chart} onChange={onChange} />}
      </>
      )}
      {stacked && (
        <PropRow id="Show as %" label={t('chart.showAsPercent')}>
          <Toggle label={t('chart.eachBarAsPercent')} hideLabel checked={groupedOf(chart).percent} onCheckedChange={(percent) => onChange({ grouped: { ...chart.grouped, percent } })} />
        </PropRow>
      )}
      {sortsBars(chart.kind) && (
        <PropRow id="Sort bars" label={t('chart.sortBars')}>
          <div className="min-w-0 flex-1">
            <Segmented
              label={t('chart.sortBars')}
              value={chart.sortBars ?? 'entered'}
              options={[
                { id: 'entered', name: t('chart.asEntered'), hint: t('chart.asEntered'), icon: ChartColumn },
                { id: 'high', name: t('chart.highToLow'), hint: t('chart.highToLow'), icon: ChartColumnDecreasing },
                { id: 'low', name: t('chart.lowToHigh'), hint: t('chart.lowToHigh'), icon: ChartColumnIncreasing },
              ]}
              onChange={(sortBars) => onChange({ sortBars })}
            />
          </div>
        </PropRow>
      )}
      {grouped && !stacked && (
        <PropRow id="Dots" label={t('chart.dots')}>
          <Toggle label={t('chart.everyValueAsDot')} hideLabel checked={groupedOf(chart).dots} onCheckedChange={(dots) => onChange({ grouped: { ...chart.grouped, dots } })} />
        </PropRow>
      )}
      {dist && <DistKindRows chart={chart} onChange={onChange} />}
      {pie && <PieRows chart={chart} onChange={onChange} />}
      {area && <AreaRows chart={chart} onChange={onChange} />}
    </>
  )
  const hidden = xy ? hiddenOnXyLog(chart) : dist || estimation || preset || area ? 0 : hiddenOnLog(chart)
  const frameRows = (
    <>
      <PropRow id="Frame" label={t('chart.frame')} top>
        <SegmentedToggle
          label={t('chart.frameRoundThePlot')}
          stacked
          className="w-full"
          value={chart.frame}
          options={[
            { value: 'open', label: t('chart.open'), icon: FrameOpenIcon },
            { value: 'box', label: t('chart.box'), icon: FrameBoxIcon },
            { value: 'none', label: t('chart.none'), icon: FrameNoneIcon },
          ]}
          onValueChange={(frame) => onChange(framePatch(frame))}
        />
      </PropRow>
      <PropRow id="Grid" label={t('chart.grid')} top>
        <SegmentedToggle
          label={t('chart.gridLines')}
          stacked
          className="w-full"
          value={chart.grid === 'none' ? 'none' : chart.gridStyle}
          options={[
            { value: 'none', label: t('chart.none'), icon: GridNoneIcon },
            { value: 'solid', label: t('chart.solid'), icon: GridSolidIcon },
            { value: 'dotted', label: t('chart.dotted'), icon: GridDottedIcon },
            { value: 'dashed', label: t('chart.dashed'), icon: GridDashedIcon },
          ]}
          onValueChange={(choice) => onChange(choice === 'none' ? { grid: 'none' } : { grid: 'lines', gridStyle: choice })}
        />
      </PropRow>
      <PropRow id="Ticks" label={t('chart.ticks')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('chart.tickMarks')}
            value={chart.ticks}
            options={[
              { id: 'out', name: t('chart.out'), hint: t('chart.tickMarksPointOut') },
              { id: 'in', name: t('chart.in'), hint: t('chart.tickMarksPointInto') },
            ]}
            onChange={(ticks) => onChange({ ticks })}
          />
        </div>
      </PropRow>
      {!dist && !estimation && !preset && !survival && !forest && !area && !isRaster(chart.kind) && (
      <PropRow id={xy ? 'Y scale' : 'Scale'} label={xy ? t('chart.yScale') : t('chart.scale')} top>
        <SegmentedToggle
          label={xy ? t('chart.yAxisScale') : t('chart.valueAxisScale')}
          stacked
          className="w-full"
          value={chart.yScale}
          options={[
            { value: 'linear', label: t('chart.linear'), icon: ScaleLinearIcon },
            { value: 'log', label: t('chart.log'), icon: ScaleLogIcon, unavailable: stacked ? t('chart.logNotForStacked') : undefined },
          ]}
          onValueChange={(yScale) => onChange(yScale === 'log' && ((chart.yMin ?? 1) <= 0 || (chart.yMax ?? 1) <= 0) ? { yScale, yMin: null, yMax: null } : { yScale })}
        />
      </PropRow>
      )}
      {xy && <XyPlotRows chart={chart} onChange={onChange} />}
      {survival && <SurvivalPlotRows chart={chart} onChange={onChange} />}
      {forest && <ForestPlotRows chart={chart} onChange={onChange} />}
      {hidden > 0 && <PropNote>{t('chart.hiddenOnLog', { count: hidden })}</PropNote>}
    </>
  )
  const nameRows = (
    <>
      <PropRow id="Name" label={t('chart.name')}>
        <div className="min-w-0 flex-1">
          <ChartTextField label={t('chart.chartName')} placeholder={t('chart.none')} {...rich('title')} />
        </div>
        {expanded && chart.title.trim() && <AlignButtons compact what={t('chart.alignTheName')} value={chart.titleAlign} onChange={(titleAlign) => onChange({ titleAlign })} />}
      </PropRow>
      {chart.title.trim() && expanded && (
        <PropRow label="">
          <Segmented
            compact
            label={t('chart.nameAboveOrBelow')}
            value={chart.titlePosition}
            options={[
              { id: 'top', name: t('chart.aboveTheChart') },
              { id: 'bottom', name: t('chart.belowTheChart') },
            ]}
            onChange={(titlePosition) => onChange({ titlePosition })}
          />
        </PropRow>
      )}
      {chart.title.trim() && !expanded && (
        <PropRow label="">
          <IconButton icon={ArrowUpToLine} label={t('chart.nameAboveTheChart')} pressed={chart.titlePosition === 'top'} onClick={() => onChange({ titlePosition: 'top' })} />
          <IconButton icon={ArrowDownToLine} label={t('chart.nameBelowTheChart')} pressed={chart.titlePosition === 'bottom'} onClick={() => onChange({ titlePosition: 'bottom' })} />
          <div className="ml-auto">
            <AlignButtons what={t('chart.alignTheName')} value={chart.titleAlign} onChange={(titleAlign) => onChange({ titleAlign })} />
          </div>
        </PropRow>
      )}
    </>
  )
  const yTitleRows = (
    <>
      {!expanded && <AxisHeading text={t('chart.yAxis')} />}
      <PropRow id={expanded ? 'Title' : 'Label'} label={expanded ? t('chart.title') : t('chart.label')}>
        <div className="min-w-0 flex-1">
          <ChartTextField label={t('chart.yAxisTitle')} placeholder={t('chart.eGConcentration')} {...rich('yTitle')} />
        </div>
        {expanded && <AlignButtons compact what={t('chart.placeTheYAxis')} value={chart.yTitleAlign} onChange={(yTitleAlign) => onChange({ yTitleAlign })} />}
      </PropRow>
      {!expanded && (
        <PropRow label="">
          <AlignButtons what={t('chart.placeTheYAxis')} value={chart.yTitleAlign} onChange={(yTitleAlign) => onChange({ yTitleAlign })} />
        </PropRow>
      )}
    </>
  )
  const yAxisRows = (
    <>
      {yTitleRows}
      <PropRow id="Unit" label={t('chart.unit')} top={expanded}>
        {expanded ? (
          <UnitPicker
            value={chart.yUnit}
            onChange={(yUnit) => {
              setCustomUnit(false)
              onChange({ yUnit })
            }}
          />
        ) : (
          <Select
            label={t('chart.yAxisUnit')}
            hideLabel
            className="min-w-0 flex-1"
            options={[{ value: NO_UNIT, label: t('chart.noUnit') }, ...UNIT_KINDS.flatMap((kind) => kind.units.map((unit) => ({ value: unit, label: unit, group: kind.name }))), { value: CUSTOM_UNIT, label: t('chart.custom') }]}
            value={unitChoice}
            onValueChange={(choice) => {
              setCustomUnit(choice === CUSTOM_UNIT)
              if (choice !== CUSTOM_UNIT) onChange({ yUnit: choice === NO_UNIT ? '' : choice })
            }}
          />
        )}
      </PropRow>
      {unitChoice === CUSTOM_UNIT && !expanded && (
        <PropRow label="">
          <ChartTextField label={t('chart.customYAxisUnit')} placeholder={t('chart.eGCopiesL')} className="flex-1" {...rich('yUnit')} />
        </PropRow>
      )}
      <PropRow id="Range" label={t('chart.range')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('chart.yAxisRange')}
            value={customRange ? 'custom' : 'auto'}
            options={[
              { id: 'auto', name: t('chart.auto'), hint: t('chart.workedOutFromThe') },
              { id: 'custom', name: t('chart.custom2'), hint: t('chart.typeWhereTheY') },
            ]}
            onChange={(choice) => onChange(choice === 'auto' ? { yMin: null, yMax: null } : { yMin: axis.min, yMax: axis.max })}
          />
        </div>
      </PropRow>
      {customRange && (
        <PropRow label="">
          <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
            <NumberField label={t('chart.yAxisFrom')} value={axis.min} onCommit={(yMin) => onChange({ yMin })} />
            <NumberField label={t('chart.yAxisTo')} value={axis.max} onCommit={(yMax) => onChange({ yMax })} />
          </div>
        </PropRow>
      )}
      {allowsBreak(chart.kind) && (
        <PropRow id="Break" label={t('chart.axisBreak')}>
          <Toggle
            label={t('chart.axisBreakHint')}
            hideLabel
            checked={!!chart.axisBreak}
            onCheckedChange={(on) => onChange(on ? { axisBreak: chart.breakKept ?? suggestBreak(valueSpans(chart), axis) } : { axisBreak: null, breakKept: chart.axisBreak ?? chart.breakKept })}
          />
        </PropRow>
      )}
      {allowsBreak(chart.kind) && chart.axisBreak && (
        <PropRow label="">
          <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
            <NumberField label={t('chart.breakFrom')} value={chart.axisBreak.from} onCommit={(from) => chart.axisBreak && onChange({ axisBreak: orderedBreak({ ...chart.axisBreak, from }) })} />
            <NumberField label={t('chart.breakTo')} value={chart.axisBreak.to} onCommit={(to) => chart.axisBreak && onChange({ axisBreak: orderedBreak({ ...chart.axisBreak, to }) })} />
          </div>
        </PropRow>
      )}
      {breakNote && <PropNote>{t(breakNote === 'log' ? 'chart.breakOnLog' : breakNote === 'order' ? 'chart.breakOrder' : 'chart.breakOutside')}</PropNote>}
      <PropRow id="Reference lines" label={t('chart.referenceLines')} top wide>
        <ReferenceLines
          lines={chart.referenceLines}
          newValue={axis.ticks[Math.floor(axis.ticks.length / 2)] ?? axis.min}
          parseValue={parseNumber}
          onChange={(referenceLines, typing) => onChange({ referenceLines }, typing ? false : undefined)}
          onTypingDone={onSave}
          onRemove={(_index, line) => {
            const before = chart.referenceLines
            const id = toasts.add({
              title: line.label.trim() ? t('chart.removedLineNamed', { name: line.label.trim() }) : t('chart.removedLineAt', { value: Number(line.value.toPrecision(6)) }),
              actionProps: {
                children: t('chart.undo'),
                onClick: () => {
                  toasts.close(id)
                  onChange({ referenceLines: before })
                },
              },
            })
          }}
        />
      </PropRow>
    </>
  )
  const combo = isCombo(chart.kind) ? comboOf(chart) : undefined
  const setCombo = (patch: Partial<ComboLine>, save?: boolean) => combo && onChange({ combo: { ...combo, ...patch } }, save)
  const lineAxis = combo && yAxis(lineChart(chart))
  const lineAxisRows = combo && lineAxis && (
    <>
      {!expanded && <AxisHeading text={t('chart.line')} second />}
      <PropRow id="Title" label={t('chart.title')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('chart.lineTitle')} placeholder={t('chart.eGViability')} value={combo.title} onType={(title) => setCombo({ title }, false)} onDone={onSave} />
        </div>
      </PropRow>
      <PropRow id="Unit" label={t('chart.unit')}>
        <div className="min-w-0 flex-1">
          <LiveField label={t('chart.lineUnit')} placeholder={t('chart.none')} value={combo.unit} onType={(unit) => setCombo({ unit }, false)} onDone={onSave} />
        </div>
      </PropRow>
      <PropRow id="Color" label={t('chart.color')}>
        <ColorInput label={t('chart.lineColor')} value={combo.color.toLowerCase()} onChange={(color) => color && setCombo({ color })} used={usedColors} className="min-w-0 flex-1" />
      </PropRow>
      <PropRow id="Right axis" label={t('chart.rightAxis')}>
        <Toggle label={t('chart.lineOnItsOwn')} hideLabel checked={combo.rightAxis} onCheckedChange={(rightAxis) => setCombo({ rightAxis })} />
      </PropRow>
      {combo.rightAxis && (
        <PropRow id="Range" label={t('chart.range')}>
          <div className="min-w-0 flex-1">
            <Segmented
              label={t('chart.rightAxisRange')}
              value={combo.min !== null || combo.max !== null ? 'custom' : 'auto'}
              options={[
                { id: 'auto', name: t('chart.auto'), hint: t('chart.workedOutFromThe2') },
                { id: 'custom', name: t('chart.custom2'), hint: t('chart.typeWhereTheRight') },
              ]}
              onChange={(choice) => setCombo(choice === 'auto' ? { min: null, max: null } : { min: lineAxis.min, max: lineAxis.max })}
            />
          </div>
        </PropRow>
      )}
      {combo.rightAxis && (combo.min !== null || combo.max !== null) && (
        <PropRow label="">
          <div className={cn('grid min-w-0 flex-1 grid-cols-2', expanded ? 'gap-2' : 'gap-1')}>
            <NumberField label={t('chart.rightAxisFrom')} value={lineAxis.min} onCommit={(min) => setCombo({ min })} />
            <NumberField label={t('chart.rightAxisTo')} value={lineAxis.max} onCommit={(max) => setCombo({ max })} />
          </div>
        </PropRow>
      )}
    </>
  )
  const xAxisRows = (
    <>
      {!expanded && <AxisHeading text={t('chart.xAxis')} second />}
      <PropRow id={expanded ? 'Title' : 'Label'} label={expanded ? t('chart.title') : t('chart.label')}>
        <ChartTextField label={t('chart.xAxisTitle')} placeholder={t('chart.none')} className="flex-1" {...rich('xTitle')} />
      </PropRow>
      {xy && <XyRangeRows chart={chart} onChange={onChange} />}
      {preset?.xRange && <XyRangeRows chart={chart} onChange={onChange} axis={sceneAxes(chart).x} />}
      {survival && <XyRangeRows chart={chart} onChange={onChange} axis={survivalAxes(chart).x} />}
      {forest && <XyRangeRows chart={chart} onChange={onChange} axis={forestAxis(chart)} />}
      {isRaster(chart.kind) && <RasterRangeRows chart={chart} onChange={onChange} />}
      <PropRow id="Tick labels" label={t('chart.tickLabels')}>
        <Toggle label={t('chart.tickLabels')} hideLabel checked={chart.tickLabels} onCheckedChange={(tickLabels) => onChange({ tickLabels })} />
      </PropRow>
    </>
  )
  const axisRows = expanded ? (
    <>
      <PropRow id="Axis" label={t('chart.axis')} hideLabel>
        <div className="min-w-0 flex-1">
        <Tabs
          label={t('chart.axis')}
          value={axisTab}
          onValueChange={(next) => setAxisTab(next === 'x' || next === 'line' ? next : 'y')}
          tabs={[
            { value: 'y', label: t('chart.yAxis') },
            ...(lineAxisRows ? [{ value: 'line', label: t('chart.line') }] : []),
            { value: 'x', label: t('chart.xAxis') },
          ]}
          className="w-full [&_[role=tablist]]:h-11 [&_[role=tablist]]:px-0"
        />
        </div>
        <IconButton
          icon={RotateCcw}
          label={t('chart.resetTheAxes')}
          onClick={() => {
            setCustomUnit(false)
            onChange({ yUnit: '', yMin: null, yMax: null, yTitleAlign: 'center', tickLabels: true })
          }}
        />
      </PropRow>
      {axisTab === 'x' ? xAxisRows : axisTab === 'line' && lineAxisRows ? lineAxisRows : yAxisRows}
    </>
  ) : (
    <>
      {yAxisRows}
      {lineAxisRows}
      {xAxisRows}
    </>
  )
  const namesOnChart = estimation || chart.kind === 'ridgeline'
  const legendRow = namesOnChart ? null : (
    <PropRow id="Legend" label={t('chart.legend')}>
      <Toggle label={t('chart.legend')} hideLabel checked={chart.legend} onCheckedChange={(legend) => onChange({ legend })} />
    </PropRow>
  )
  const lineColorRows = colorsByLines(chart.kind) && (
    <>
      <PropRow id="Color by lines" label={t('chart.colorByLines')}>
        <Toggle label={t('chart.colorByLinesHint')} hideLabel checked={!!chart.lineColors} onCheckedChange={(lineColors) => onChange({ lineColors })} />
      </PropRow>
      {chart.lineColors && !bands && <PropNote>{t('chart.colorByLinesNone')}</PropNote>}
    </>
  )
  const colorsRow = xy ? (
    <XyDotRows chart={chart} onChange={onChange} usedColors={usedColors} />
  ) : preset ? (
    preset.colors
  ) : area ? (
    <AreaColorRows chart={chart} onChange={onChange} usedColors={usedColors} />
  ) : (
    <PropRow id="Colors" label={t('chart.colors')} wide={!expanded} hideLabel={!expanded}>
      {expanded ? (
        <GroupColors chart={chart} names={colored} onColor={setColor} onReset={() => onChange({ colors: [...COLOR_BLIND_SAFE] })} />
      ) : (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {colored.map((groupName, i) => {
            const name = groupName || t('chart.groupNLower', { n: i + 1 })
            return (
              <ColorMenu
                key={i}
                label={t('chart.colorOf', { name })}
                value={groupColor(chart, i).toLowerCase()}
                used={usedColors}
                onChange={(color) => color && setColor(i, color)}
                trigger={
                  <button
                    type="button"
                    aria-label={t('chart.colorOf', { name })}
                    title={groupName}
                    style={{ background: groupColor(chart, i) }}
                    className="size-6 cursor-pointer rounded-sm ring-1 ring-border-strong ring-inset focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  />
                }
              />
            )
          })}
          <button type="button" onClick={() => onChange({ colors: [...COLOR_BLIND_SAFE] })} className="h-6 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
            {t('chart.reset')}
          </button>
        </div>
      )}
    </PropRow>
  )
  const templatesRow = (
    <PropRow label={xy ? t('chart.palettes') : t('chart.templates')} id="Templates" wide hideLabel={!expanded && !xy}>
      <ColorTemplates chart={chart} onPick={(colors, colorGradient) => onChange({ colors, colorGradient })} />
    </PropRow>
  )
  const dataRow = (
    <PropRow id="Data" label={t('chart.data')} top={expanded && data !== undefined}>
      {expanded && data !== undefined ? (
        data
      ) : (
        <button type="button" onClick={onShowData} className="h-(--control-height) rounded-md border border-border-strong px-2.5 text-xs hover:bg-muted">
          {t('chart.editData')}
        </button>
      )}
    </PropRow>
  )
  const sizeRow = (
    <PropRow id="Text size" label={t('chart.textSize')}>
      {expanded ? (
        <Slider look="bar" label={t('chart.chartTextSize')} hideLabel value={chart.fontSize} min={5} max={24} step={0.5} unit={t('chart.pt')} onValueChange={(fontSize) => onChange({ fontSize }, true, ID_FONTSIZE)} className="min-w-0 flex-1" />
      ) : (
        <SizeField label={t('chart.chartTextSize')} suffix={t('chart.pt')} min={5} max={24} value={chart.fontSize} onCommit={(fontSize) => onChange({ fontSize })} className="ml-auto w-24" />
      )}
    </PropRow>
  )
  const fontRows = expanded ? (
    <>
      <PropRow id="Font" label={t('chart.font')}>
        <div className="min-w-0 flex-1">
          <FontPicker fonts={FONT_OPTIONS} value={chart.fontFamily} onValueChange={(fontFamily) => onChange({ fontFamily })} />
        </div>
      </PropRow>
      {sizeRow}
    </>
  ) : (
    <>
      {sizeRow}
      <div aria-hidden="true" className="col-span-2 h-2" />
      <PropRow id="Font" label={t('chart.font')} wide hideLabel>
        <ExpandedControls.Provider value>
          <FontPicker fonts={FONT_OPTIONS} value={chart.fontFamily} onValueChange={(fontFamily) => onChange({ fontFamily })} />
        </ExpandedControls.Provider>
      </PropRow>
    </>
  )
  const captionRow = (
    <PropRow id="Under chart" label={t('chart.underChart')} top>
      <div className={cn('flex min-w-0 flex-1 gap-1', expanded ? 'items-start gap-2' : 'flex-col')}>
        <ChartTextField label={t('chart.textUnderTheChart')} placeholder={t('chart.eGPrimersGAPDH')} multiline rows={2} className="w-full" {...rich('caption')} />
        <div className={cn(!expanded && 'self-end')}>
          <AlignButtons compact={expanded} what={t('chart.alignTheTextUnder')} value={chart.captionAlign} onChange={(captionAlign) => onChange({ captionAlign })} />
        </div>
      </div>
    </PropRow>
  )
  const crowded = useMemo(() => chart.test !== 'none' && drawChart(chart, measureText).crowded, [chart])
  const ecdfStats = chart.kind === 'ecdf'
  const noStats = xy || stacked || forest || area || (dist && !ecdfStats)
  const statsRows = ecdfStats ? (
    <KsTestRows chart={chart} onChange={onChange} />
  ) : estimation ? (
    <>
      <PropRow id="Test note" label={t('chart.testNote')}>
        <Toggle label={t('estimation.noteToggle')} hideLabel checked={chart.testNote} onCheckedChange={(testNote) => onChange({ testNote })} />
      </PropRow>
      <PropNote>{t('estimation.about')}</PropNote>
    </>
  ) : (
    <>
      {crowded && (
        <Callout className="col-span-2">
          {t('chart.bracketsDontFit', { options: [chart.test !== 'control' && !VALUE_TESTS.has(chart.test) && t('chart.aNOVADunnettEachGroup'), chart.showNs && t('chart.turningOffShowNs'), t('chart.makingTheChartTaller')].filter(Boolean).join(t('chart.or')) })}
        </Callout>
      )}
      <PropRow id="Test" label={t('chart.test')} wide={!expanded} hideLabel={!expanded}>
        <ExpandedControls.Provider value>
          <Select label={t('chart.significanceTest')} hideLabel searchable className="min-w-0 flex-1" options={STAT_TESTS.filter((t) => offersTest(chart.kind, t.id)).map((t) => { const Icon = TEST_ICONS[t.id]; return { value: t.id, label: t.name, detail: t.hint, icon: Icon && <Icon aria-hidden="true" /> } })} value={testFor(chart.kind, chart.test)} onValueChange={(test) => onChange({ test })} />
        </ExpandedControls.Provider>
      </PropRow>
      {testFor(chart.kind, chart.test) !== 'none' && (
        <>
          {PAIRED_TESTS.has(chart.test) && <PropNote>{t('chart.row1OfEvery')}</PropNote>}
          {chart.test === 'ttest' && (
            <PropRow id="Welch’s" label={t('chart.welchS')}>
              <Toggle label={t('chart.welchSVersionGroups')} hideLabel checked={chart.welch} onCheckedChange={(welch) => onChange({ welch })} />
            </PropRow>
          )}
          {VALUE_TESTS.has(chart.test) && (
            <PropRow id="Against" label={t('chart.against')}>
              <NumberField label={t('chart.valueEachGroupIs')} value={chart.testValue} onCommit={(testValue) => onChange({ testValue })} />
            </PropRow>
          )}
          {CORRECTED_TESTS.has(chart.test) && (
            <PropRow id="Correction" label={t('chart.correction')}>
              <ExpandedControls.Provider value>
                <Select label={t('chart.correctionForSeveralComparisons')} hideLabel className="min-w-0 flex-1" options={CORRECTIONS.map((c) => ({ value: c.id, label: c.name }))} value={chart.correction ?? defaultCorrection(chart.test)} onValueChange={(correction) => onChange({ correction })} />
              </ExpandedControls.Provider>
            </PropRow>
          )}
          <PropRow id="Colored" label={t('chart.colored')}>
            <Toggle label={t('chart.coloredBrackets')} hideLabel checked={chart.coloredBrackets} onCheckedChange={(coloredBrackets) => onChange({ coloredBrackets })} />
          </PropRow>
          <PropRow id="Effect size" label={t('chart.effectSize')}>
            <Toggle label={t('chart.effectSizeInThe')} hideLabel checked={chart.effectSize} onCheckedChange={(effectSize) => onChange({ effectSize })} />
          </PropRow>
          <PropRow id="Show ns" label={t('chart.showNs')}>
            <Toggle label={t('chart.showNsNotSignificant')} hideLabel checked={chart.showNs} onCheckedChange={(showNs) => onChange({ showNs })} />
          </PropRow>
          <PropRow id="Test note" label={t('chart.testNote')}>
            <Toggle label={t('chart.sayWhichTestUnder')} hideLabel checked={chart.testNote} onCheckedChange={(testNote) => onChange({ testNote })} />
          </PropRow>
        </>
      )}
    </>
  )
  const sizeRows = (
    <>
      <SizeRow width={size.width} height={size.height} onResize={onResize} />
      <OpacityRow opacity={opacity} onChange={onOpacity} />
    </>
  )

  const heatmap = isHeatmap(chart.kind) ? { colors: <HeatmapColorRows chart={chart} onChange={onChange} onSave={onSave} />, labels: <HeatmapLabelRows chart={chart} onChange={onChange} onSave={onSave} /> } : undefined

  const venn = isVenn(chart.kind) ? <VennDataRows chart={chart} onChange={onChange} onSave={onSave} /> : undefined
  const vennSummary = useVennSummary(chart)
  if (expanded && venn) {
    return (
      <PropRows>
        {kindRows}
        {venn}
        {colorsRow}
        {templatesRow}
        {nameRows}
        {captionRow}
        {fontRows}
        {sizeRows}
      </PropRows>
    )
  }

  const raster = isRaster(chart.kind)
    ? {
        colors: <RasterColorRows chart={chart} onChange={onChange} onSave={onSave} rowColors={colorsRow} usedColors={usedColors} />,
        axes: (
          <>
            {yTitleRows}
            {xAxisRows}
            <RasterStimulusRows chart={chart} onChange={onChange} onSave={onSave} usedColors={usedColors} />
          </>
        ),
      }
    : undefined

  const sankey = isSankey(chart.kind) ? { colors: <SankeyColorRows chart={chart} onChange={onChange} usedColors={usedColors} />, nodes: <SankeyNodeRows chart={chart} onChange={onChange} /> } : undefined
  if (expanded && sankey) {
    return (
      <PropRows>
        {kindRows}
        {dataRow}
        {sankey.colors}
        {sankey.nodes}
        {nameRows}
        {captionRow}
        {fontRows}
        {sizeRows}
      </PropRows>
    )
  }
  if (expanded && raster) {
    return (
      <PropRows>
        {kindRows}
        {frameRows}
        {dataRow}
        {raster.colors}
        {raster.axes}
        {nameRows}
        {captionRow}
        {fontRows}
        {sizeRows}
      </PropRows>
    )
  }
  if (expanded && heatmap) {
    return (
      <PropRows>
        {kindRows}
        {dataRow}
        {heatmap.colors}
        {heatmap.labels}
        {nameRows}
        {captionRow}
        {fontRows}
        {sizeRows}
      </PropRows>
    )
  }
  if (expanded && pie) {
    return (
      <PropRows>
        {kindRows}
        {dataRow}
        {colorsRow}
        {templatesRow}
        {nameRows}
        {captionRow}
        {legendRow}
        {fontRows}
        {sizeRows}
      </PropRows>
    )
  }
  const divider = <div aria-hidden="true" className="col-span-2 border-t" />
  const colorByRows = xy && replicatesOf(chart) === 1 ? (
    <>
      {divider}
      <XyColorByRows chart={chart} onChange={onChange} />
      {divider}
      <XySizeByRows chart={chart} onChange={onChange} />
      {divider}
    </>
  ) : xy ? (
    <PropNote>{t('chart.colorSizeReplicates')}</PropNote>
  ) : null
  if (expanded) {
    return (
      <PropRows>
        {kindRows}
        {frameRows}
        {dataRow}
        {lineColorRows}
        {colorsRow}
        {colorByRows}
        {!preset && templatesRow}
        {axisRows}
        {nameRows}
        {captionRow}
        {legendRow}
        {fontRows}
        {survival ? <SurvivalStatsRows chart={chart} onChange={onChange} /> : xy ? <XyFitRows chart={chart} onChange={onChange} /> : preset ? preset.stats : !noStats && statsRows}
        {sizeRows}
      </PropRows>
    )
  }

  const sections: { id: ChartSection; icon: LucideIcon; summary: ReactNode; rows: ReactNode }[] = [
    { id: 'Graph', icon: ChartColumn, summary: usesErrorBars(chart.kind) ? `${graphType(chart.kind)?.name ?? ''}, ${chart.errorBars === 'none' ? t('chart.noErrorBars') : (errorBarInfo(chart.errorBars)?.name ?? chart.errorBars)}` : (graphType(chart.kind)?.name ?? ''), rows: <>{kindRows}{!heatmap && !pie && !sankey && frameRows}</> },
    { id: 'Data', icon: Table2, summary: chart.source?.name ?? dataSummary(chart.groups, xyColumns(chart)), rows: dataSection },
    { id: 'Title & caption', icon: Captions, summary: [chart.title.trim() || t('chart.noTitle'), chart.legend && !namesOnChart ? t('chart.legendLower') : ''].filter(Boolean).join(' · '), rows: <>{nameRows}{captionRow}{legendRow}</> },
    {
      id: 'Colors',
      icon: Palette,
      summary: (
        <span className="flex gap-1">
          {Array.from({ length: Math.min(colored.length, 6) }, (_, i) => (
            <span key={i} className="size-3.5 rounded-sm ring-1 ring-border-strong ring-inset" style={{ background: groupColor(chart, i) }} />
          ))}
        </span>
      ),
      rows: <>{lineColorRows}{colorsRow}{colorByRows}{templatesRow}</>,
    },
    { id: 'Y/X-Axis', icon: Ruler, summary: [chart.yTitle || t('chart.noYTitle'), chart.yUnit].filter(Boolean).join(' · '), rows: axisRows },
    { id: 'Font', icon: Type, summary: t('chart.fontSummary', { font: FONTS.find((f) => fontStack(f) === chart.fontFamily)?.name ?? chart.fontFamily, size: chart.fontSize }), rows: fontRows },
    { id: 'Statistics', icon: Asterisk, summary: ecdfStats ? (distSettings(chart).ksTest ? t('dist.ksName') : (STAT_TESTS.find((test) => test.id === 'none')?.name ?? '')) : estimation ? t('estimation.summary') : (STAT_TESTS.find((t) => t.id === testFor(chart.kind, chart.test))?.name ?? ''), rows: statsRows },
    { id: 'Properties', icon: SlidersHorizontal, summary: t('chart.opacitySummary', { value: Math.round(opacity * 100) }), rows: sizeRows },
  ]
  const flowCount = sankey ? sankeyFlows(chart) : []
  const listed = sankey
    ? sections
        .filter((s) => s.id !== 'Statistics')
        .map((s) =>
          s.id === 'Colors' ? { ...s, summary: <NodesSummary chart={chart} />, rows: sankey.colors }
          : s.id === 'Y/X-Axis' ? { ...s, id: 'Nodes' as const, summary: chart.tickLabels ? t('chart.namesShown') : t('chart.noNames'), rows: sankey.nodes }
          : s.id === 'Title & caption' ? { ...s, summary: chart.title.trim() || t('chart.noTitle'), rows: <>{nameRows}{captionRow}</> }
          : s.id === 'Data' && !chart.source ? { ...s, summary: t('sankey.dataSummary', { flows: flowCount.length, nodes: sankeyNodeNames(flowCount).length }) }
          : s,
        )
    : raster
    ? sections
        .filter((s) => s.id !== 'Statistics')
        .map((s) =>
          s.id === 'Colors' ? { ...s, summary: <TicksSummary chart={chart} />, rows: raster.colors }
          : s.id === 'Y/X-Axis' ? { ...s, summary: [chart.yTitle, chart.xTitle].filter(Boolean).join(' · ') || t('chart.noYTitle'), rows: raster.axes }
          : s.id === 'Title & caption' ? { ...s, summary: chart.title.trim() || t('chart.noTitle'), rows: <>{nameRows}{captionRow}</> }
          : s.id === 'Data' && !chart.source ? { ...s, summary: t('raster.dataSummary', { rows: chart.groups.length, events: eventCount(chart) }) }
          : s,
        )
    : survival
    ? sections.map((s) => (s.id === 'Statistics' ? { ...s, summary: survivalSettings(chart).logRank ? t('survival.logRank') : t('survival.noTest'), rows: <SurvivalStatsRows chart={chart} onChange={onChange} /> } : s))
    : forest
    ? sections.filter((s) => s.id !== 'Statistics')
    : xy
    ? sections.map((s) => (s.id === 'Colors' ? { ...s, summary: <DotsSummary chart={chart} /> } : s.id === 'Statistics' ? { ...s, summary: fitSummary(chart), rows: <XyFitRows chart={chart} onChange={onChange} /> } : s))
    : preset
    ? sections.map((s) =>
        s.id === 'Colors' ? { ...s, summary: <PresetSwatches colors={preset.swatches} />, rows: preset.colors }
        : s.id === 'Statistics' ? { ...s, summary: preset.statsSummary, rows: preset.stats }
        : s,
      )
    : venn
    ? sections
        .filter((s) => s.id !== 'Statistics' && s.id !== 'Y/X-Axis')
        .map((s) =>
          s.id === 'Graph' ? { ...s, rows: kindRows }
          : s.id === 'Data' ? { ...s, summary: vennSummary, rows: venn }
          : s.id === 'Title & caption' ? { ...s, summary: chart.title.trim() || t('chart.noTitle'), rows: <>{nameRows}{captionRow}</> }
          : s,
        )
    : heatmap
    ? sections
        .filter((s) => s.id !== 'Statistics')
        .map((s) =>
          s.id === 'Colors' ? { ...s, summary: <ScaleSummary chart={chart} />, rows: heatmap.colors }
          : s.id === 'Y/X-Axis' ? { ...s, id: 'Rows and columns' as const, summary: [chart.yTitle, chart.xTitle].filter(Boolean).join(' · ') || (chart.tickLabels ? t('chart.namesShown') : t('chart.noNames')), rows: heatmap.labels }
          : s.id === 'Title & caption' ? { ...s, summary: chart.title.trim() || t('chart.noTitle'), rows: <>{nameRows}{captionRow}</> }
          : s,
        )
    : noStats
    ? sections.filter((s) => s.id !== 'Statistics')
    : pie
    ? sections.filter((s) => s.id !== 'Statistics' && s.id !== 'Y/X-Axis')
    : sections
  const current = listed.find((s) => s.id === open)
  const head = current ? (
    <PropertiesHeader backLabel={t('chart.backToAllChart')} picture={<current.icon className="size-5" />} name={SECTION_TITLES[current.id]} onBack={() => setOpen(null)} />
  ) : (
    header && <PropertiesHeader {...header} />
  )
  if (current) {
    return (
      <div>
        {head}
        {current.id === 'Data' && !venn ? current.rows : <PropRows>{current.rows}</PropRows>}
      </div>
    )
  }
  return (
    <>
      {head}
    <ul aria-label={t('chart.chartSettings')} className="divide-y">
      {listed.map(({ id, icon: Icon, summary }) => (
        <li key={id}>
          <button type="button" onClick={() => setOpen(id)} data-feature-tip={id === 'Data' ? 'chart-data' : undefined} className="flex h-14 w-full items-center gap-3 px-4 text-left hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
            <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="w-28 shrink-0 text-sm font-medium whitespace-nowrap">{SECTION_TITLES[id]}</span>
            <span className="flex min-w-0 flex-1 justify-end truncate text-xs text-muted-foreground">{summary}</span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
    </>
  )
}

type ChartSection = 'Graph' | 'Data' | 'Colors' | 'Y/X-Axis' | 'Rows and columns' | 'Nodes' | 'Title & caption' | 'Font' | 'Statistics' | 'Properties'

const SECTION_TITLES: Record<ChartSection, string> = {
  get Graph() { return tp('chart.sectionGraph') },
  get Data() { return tp('chart.sectionData') },
  get Colors() { return tp('chart.sectionColors') },
  get 'Y/X-Axis'() { return tp('chart.sectionAxis') },
  get 'Rows and columns'() { return tp('chart.sectionRowsAndColumns') },
  get Nodes() { return tp('sankey.sectionNodes') },
  get 'Title & caption'() { return tp('chart.sectionTitleAndCaption') },
  get Font() { return tp('chart.sectionFont') },
  get Statistics() { return tp('chart.sectionStatistics') },
  get Properties() { return tp('chart.sectionProperties') },
}

function GroupColors({ chart, names, onColor, onReset }: { chart: ChartData; names: string[]; onColor: (group: number, color: string) => void; onReset: () => void }) {
  const { t } = useTranslation('properties')
  const [picked, setPicked] = useState(0)
  const own = useRef<HTMLDivElement>(null)
  const titleEnd = useSheetTitleEnd(own)
  const reset = <IconButton icon={RotateCcw} label={t('chart.resetAllColors')} onClick={onReset} />
  const at = Math.min(picked, names.length - 1)
  const name = (i: number) => names[i] || t('chart.groupN', { n: i + 1 })
  return (
    <div ref={own} className="flex w-full min-w-0 flex-col gap-3">
      <div role="radiogroup" aria-label={t('chart.group')} className="flex flex-wrap gap-1.5">
        {names.map((_, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={i === at}
            onClick={() => setPicked(i)}
            className={cn(
              'flex h-11 max-w-full min-w-0 items-center gap-2 rounded-full pr-3.5 pl-1.5 text-sm ring-1 ring-border ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring',
              i === at && 'bg-primary-subtle text-primary-subtle-foreground ring-2 ring-primary',
            )}
          >
            <span className="size-8 shrink-0 rounded-full ring-1 ring-border-strong ring-inset" style={{ background: groupColor(chart, i) }} />
            <span className="truncate">{name(i)}</span>
          </button>
        ))}
      </div>
      {titleEnd && createPortal(reset, titleEnd)}
      {at >= 0 && (
        <ColorInput
          label={t('chart.colorOf', { name: name(at) })}
          value={groupColor(chart, at).toLowerCase()}
          onChange={(color) => color && onColor(at, color)}
          end={titleEnd ? undefined : reset}
        />
      )}
    </div>
  )
}

function errorBarPicture(inside: boolean) {
  return function ErrorBarInBar({ className }: { className?: string }) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
        <rect x="6" y="10" width="12" height="12" rx="1" fill="currentColor" fillOpacity={0.3} stroke="none" />
        <path d={inside ? 'M12 3v13M9.5 3h5M9.5 16h5' : 'M12 3v7M9.5 3h5'} />
      </svg>
    )
  }
}
const ERROR_BAR_OUTSIDE = errorBarPicture(false)
const ERROR_BAR_INSIDE = errorBarPicture(true)

const UNIT_KINDS: readonly { name: string; units: readonly string[] }[] = [
  { name: 'Concentration', units: ['mM', 'µM', 'nM', 'pM'] },
  { name: 'Mass / volume', units: ['mg/mL', 'µg/mL', 'ng/mL', 'pg/mL'] },
  { name: 'Counts', units: ['cells/mL', 'CFU/mL'] },
  { name: 'Signal', units: ['AU', 'RFU', 'RLU', 'OD₆₀₀'] },
  { name: 'Size', units: ['kDa', 'bp'] },
  { name: 'Time', units: ['s', 'min', 'h', 'days'] },
  { name: 'Other', units: ['%', '°C', 'mmHg', 'mg/kg'] },
]
const UNIT_MEANING: Record<string, string> = {
  mM: 'millimolar', µM: 'micromolar', nM: 'nanomolar', pM: 'picomolar', AU: 'arbitrary units', RFU: 'relative fluorescence units', RLU: 'relative light units',
  'OD₆₀₀': 'optical density 600 nm', kDa: 'kilodalton', bp: 'base pairs', 'CFU/mL': 'colony-forming units', 'cells/mL': 'cell density', s: 'seconds',
  min: 'minutes', h: 'hours', '%': 'percent', '°C': 'degrees celsius', mmHg: 'pressure', 'mg/kg': 'dose per body weight',
}
const looseUnit = (text: string) => text.toLowerCase().replace(/[µμ]/g, 'u').replace(/₆₀₀/g, '600').replace(/°/g, '').replace(/\s+/g, '')
const NO_KIND = 'None'
const OWN_KIND = 'Own'
const KIND_TITLES: Record<string, string> = {
  get None() { return tp('chart.kindNone') },
  get Own() { return tp('chart.kindOwn') },
  get Concentration() { return tp('chart.kindConcentration') },
  get 'Mass / volume'() { return tp('chart.kindMassVolume') },
  get Counts() { return tp('chart.kindCounts') },
  get Signal() { return tp('chart.kindSignal') },
  get Size() { return tp('chart.kindSize') },
  get Time() { return tp('chart.kindTime') },
  get Other() { return tp('chart.kindOther') },
}

function UnitPicker({ value, onChange }: { value: string; onChange: (unit: string) => void }) {
  const { t } = useTranslation('properties')
  const listed = UNIT_KINDS.find((kind) => kind.units.includes(value))
  const own = value !== '' && !listed
  const [kind, setKind] = useState(value === '' ? NO_KIND : own ? OWN_KIND : (listed?.name ?? NO_KIND))
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const all = UNIT_KINDS.flatMap((each) => each.units)
  const q = looseUnit(query.trim())
  const found = all.filter((unit) => !q || looseUnit(unit).includes(q) || looseUnit(UNIT_MEANING[unit] ?? '').includes(q))
  const exact = all.some((unit) => looseUnit(unit) === q)
  const closeSearch = () => {
    setSearching(false)
    setQuery('')
  }
  const pick = (unit: string) => {
    onChange(unit)
    setSearching(false)
    setQuery('')
    const into = UNIT_KINDS.find((each) => each.units.includes(unit))
    setKind(unit === '' ? NO_KIND : (into?.name ?? OWN_KIND))
  }
  const chip = (unit: string, label = unit || t('chart.none'), dashed = false) => (
    <button
      key={label}
      type="button"
      role="radio"
      aria-checked={unit === value && !dashed}
      onClick={() => pick(unit)}
      className={cn(
        'h-9 shrink-0 rounded-full px-3.5 text-sm whitespace-nowrap ring-1 ring-border ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring',
        unit === value && !dashed && 'bg-primary-subtle text-primary-subtle-foreground ring-2 ring-primary',
        dashed && 'border border-dashed border-primary text-primary-subtle-foreground ring-0',
      )}
    >
      {label}
    </button>
  )
  const row = 'flex gap-1.5 overflow-x-auto overscroll-x-contain py-0.5 [scrollbar-width:none]'

  if (searching) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-2">
        <TextField
          label={t('chart.searchUnits')}
          hideLabel
          autoFocus
          value={query}
          placeholder={t('chart.searchUnits')}
          prefix={<Search aria-hidden="true" />}
          suffix={<IconButton icon={X} label={t('chart.closeSearch')} size="sm" onClick={closeSearch} />}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && query.trim()) pick(found.length === 1 && found[0] ? found[0] : query.trim())
            if (event.key === 'Escape') closeSearch()
          }}
        />
        <div role="radiogroup" aria-label={t('chart.yAxisUnit')} className={row}>
          {found.map((unit) => chip(unit))}
          {q && !exact && chip(query.trim(), t('chart.useQuery', { query: query.trim() }), true)}
          {!found.length && !q && <span className="py-2 text-sm text-muted-foreground">{t('chart.noUnitsMatch')}</span>}
        </div>
      </div>
    )
  }
  const kinds = [NO_KIND, ...UNIT_KINDS.map((each) => each.name), ...(own ? [OWN_KIND] : [])]
  const units = kind === NO_KIND ? [''] : kind === OWN_KIND ? [value] : (UNIT_KINDS.find((each) => each.name === kind)?.units ?? [])
  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div role="tablist" aria-label={t('chart.kindOfUnit')} className="flex gap-4 overflow-x-auto border-b [scrollbar-width:none]">
        {kinds.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={name === kind}
            onClick={() => setKind(name)}
            className={cn(
              'relative h-9 shrink-0 text-sm whitespace-nowrap text-muted-foreground outline-none focus-visible:text-foreground',
              name === kind && 'font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary',
            )}
          >
            {KIND_TITLES[name] ?? name}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label={t('chart.yAxisUnit')} className={row}>
        <button
          type="button"
          aria-label={t('chart.searchUnits')}
          onClick={() => setSearching(true)}
          className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground ring-1 ring-border ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="size-4" aria-hidden="true" />
        </button>
        {units.map((unit) => chip(unit))}
      </div>
    </div>
  )
}

function AxisHeading({ text, second = false }: { text: string; second?: boolean }) {
  return <h4 className={cn('col-span-2 text-sm font-semibold', second && 'mt-3 border-t pt-4')}>{text}</h4>
}

export function PhoneCaption({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground">{text}</span>
      {children}
    </div>
  )
}

type Template = { name: string; colors: readonly string[]; gradient?: boolean }
const TEMPLATE_GROUPS: { title: string; templates: Template[] }[] = [
  {
    get title() { return tp('chart.distinctColors') },
    templates: [
      { get name() { return tp('chart.colorBlindSafe') }, colors: COLOR_BLIND_SAFE },
      { get name() { return tp('chart.muted') }, colors: ['#332288', '#88ccee', '#44aa99', '#999933', '#ddcc77', '#cc6677', '#882255', '#aa4499'] },
      { get name() { return tp('chart.highContrast') }, colors: ['#004488', '#ddaa33', '#bb5566', '#000000'] },
      { get name() { return tp('chart.pastel') }, colors: ['#80b8d8', '#f2cf80', '#80ceb9', '#e6bcd3', '#abdaf4', '#eaae80', '#9990c3', '#f8f2a0'] },
    ],
  },
  {
    get title() { return tp('chart.matplotlib') },
    templates: [
      { name: 'tab10', colors: TAB10 },
      { name: 'tab20', colors: TAB20 },
    ],
  },
  {
    get title() { return tp('chart.gradients') },
    templates: [
      { name: 'Viridis', gradient: true, colors: MATPLOTLIB_MAPS.viridis },
      { name: 'Cividis', gradient: true, colors: MATPLOTLIB_MAPS.cividis },
      { name: 'Plasma', gradient: true, colors: MATPLOTLIB_MAPS.plasma },
      { name: 'Inferno', gradient: true, colors: MATPLOTLIB_MAPS.inferno },
      { name: 'Magma', gradient: true, colors: MATPLOTLIB_MAPS.magma },
      { name: 'Blues', gradient: true, colors: ['#08306b', '#2171b5', '#6baed6', '#c6dbef'] },
      { name: 'Oranges', gradient: true, colors: ['#7f2704', '#d94801', '#fd8d3c', '#fdd0a2'] },
      { name: 'Grayscale', gradient: true, colors: ['#18181b', '#52525b', '#a1a1aa', '#d4d4d8'] },
    ],
  },
]

const templateColors = (template: Template, groups: number) => (template.gradient ? sampleGradient(template.colors, Math.max(groups, 2)) : [...template.colors])

function ColorTemplates({ chart, onPick }: { chart: ChartData; onPick: (colors: string[], gradient: string[] | undefined) => void }) {
  const groups = coloredCount(chart)
  const current = Array.from({ length: groups }, (_, i) => groupColor(chart, i).toLowerCase())
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      {TEMPLATE_GROUPS.map((group) => (
        <div key={group.title} className="flex flex-col gap-1 not-first:border-t not-first:pt-3">
          {group.templates.map((template) => {
            const colors = templateColors(template, groups)
            const picked = current.length > 0 && Array.from({ length: current.length }, (_, i) => colors[i % colors.length]?.toLowerCase()).every((c, i) => c === current[i])
            return (
              <button
                key={template.name}
                type="button"
                aria-pressed={picked}
                onClick={() => onPick(colors, template.gradient ? [...template.colors] : undefined)}
                className={cn(
                  'flex h-11 items-center justify-between gap-3 rounded-md px-3 text-left text-sm ring-1 ring-border ring-inset outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
                  picked && 'bg-primary-subtle text-primary-subtle-foreground ring-2 ring-primary hover:bg-primary-subtle',
                )}
              >
                <span className="truncate">{template.name}</span>
                <span className="flex shrink-0 overflow-hidden rounded-sm ring-1 ring-border-strong ring-inset">
                  {(template.gradient ? sampleGradient(template.colors, 8) : template.colors.slice(0, 8)).map((c, i) => (
                    <span key={i} className="h-5 w-4" style={{ background: c }} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
