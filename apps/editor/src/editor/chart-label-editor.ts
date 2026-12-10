import { IText, Point, util, type Canvas } from 'fabric'

import { textBox, TITLE_WEIGHT, type ChartData, type ChartText, type TextRole } from './chart-model'
import type { ChartTextField, ScriptRun } from './chart-text'
import { measureText, type ChartObject } from './ChartObject'
import { applyRuns, runsOfBox } from './script-text'

const FIELD_ROLES: readonly ChartTextField[] = ['title', 'xTitle', 'yTitle', 'caption']
const fieldOf = (role: TextRole): ChartTextField | undefined => FIELD_ROLES.find((field) => field === role.kind)

export function renameChartText(chart: ChartData, text: ChartText, value: string, styles?: { runs: ScriptRun[] | undefined }): ChartData | undefined {
  const role = text.role
  if (role.kind === 'group') {
    return { ...chart, groups: chart.groups.map((g, i) => (i !== role.index ? g : styles ? { ...g, name: value, nameStyles: styles.runs } : { ...g, name: value })) }
  }
  if (role.kind === 'reference') return { ...chart, referenceLines: chart.referenceLines.map((r, i) => (i === role.index ? { ...r, label: value } : r)) }
  const field = fieldOf(role)
  if (!field) return undefined
  return { ...chart, [field]: value, ...(styles ? { textStyles: { ...chart.textStyles, [field]: styles.runs } } : {}) }
}

function startingText(chart: ChartData, role: TextRole): { value: string; runs: ScriptRun[] | undefined } | undefined {
  if (role.kind === 'group') {
    const group = chart.groups[role.index]
    return group && { value: group.name, runs: group.nameStyles }
  }
  if (role.kind === 'reference') {
    const line = chart.referenceLines[role.index]
    return line && { value: line.label, runs: undefined }
  }
  const field = fieldOf(role)
  return field && { value: chart[field], runs: chart.textStyles?.[field] }
}

const indexOf = (role: TextRole) => ('index' in role ? role.index : undefined)
const sameRole = (a: TextRole, b: TextRole) => a.kind === b.kind && indexOf(a) === indexOf(b)

export class ChartLabelEditor {
  private editing: { chart: ChartObject; role: TextRole; box: IText; value: string; runs: ScriptRun[] | undefined } | undefined
  private readonly canvas: Canvas
  private readonly onApply: (chart: ChartObject, data: ChartData) => void

  constructor(canvas: Canvas, onApply: (chart: ChartObject, data: ChartData) => void) {
    this.canvas = canvas
    this.onApply = onApply
  }

  get chart(): ChartObject | undefined {
    return this.editing?.chart
  }

  start(chart: ChartObject, text: ChartText): IText | undefined {
    this.finish()
    const start = startingText(chart.chart, text.role)
    if (!start) return undefined
    const caption = text.role.kind === 'caption'
    const boxes = chart.drawing().texts.filter((t) => sameRole(t.role, text.role)).map((t) => textBox(t, measureText))
    const left = Math.min(...boxes.map((b) => b.x))
    const top = Math.min(...boxes.map((b) => b.y))
    const right = Math.max(...boxes.map((b) => b.x + b.width))
    const bottom = Math.max(...boxes.map((b) => b.y + b.height))
    const middle = util.transformPoint(new Point((left + right) / 2 - chart.width / 2, (top + bottom) / 2 - chart.height / 2), chart.calcTransformMatrix())
    const box = new IText(start.value, {
      left: middle.x,
      top: middle.y,
      originX: 'center',
      originY: 'center',
      fontFamily: text.font,
      fontSize: text.size * Math.abs(chart.scaleY || 1),
      fontWeight: text.bold ? TITLE_WEIGHT : 400,
      fill: text.color,
      backgroundColor: '#ffffff',
      textAlign: caption ? 'left' : 'center',
      angle: chart.getTotalAngle(),
      hasControls: false,
      lockMovementX: true,
      lockMovementY: true,
      lockScalingX: true,
      lockScalingY: true,
      lockRotation: true,
      borderDashArray: [3, 3],
      excludeFromExport: true,
    })
    Object.assign(box, { shapeTextBox: true })
    applyRuns(box, start.runs)
    const fabricKeyDown = box.onKeyDown.bind(box)
    box.onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || (event.key === 'Enter' && (!caption || event.ctrlKey || event.metaKey))) {
        event.preventDefault()
        event.stopPropagation()
        return this.finish()
      }
      fabricKeyDown(event)
    }
    box.on('editing:exited', () => this.finish())
    this.editing = { chart, role: text.role, box, ...start }
    chart.editingText = text.role
    chart.set('dirty', true)
    this.canvas.add(box)
    this.canvas.setActiveObject(box)
    box.enterEditing()
    box.selectAll()
    box._updateTextarea()
    this.canvas.requestRenderAll()
    return box
  }

  finish(keep = true): void {
    const editing = this.editing
    if (!editing) return
    this.editing = undefined
    const { chart, role, box, value, runs } = editing
    if (box.isEditing) box.exitEditing()
    chart.editingText = undefined
    chart.set('dirty', true)
    const nextRuns = runsOfBox(box)
    const changed = box.text !== value || JSON.stringify(nextRuns ?? []) !== JSON.stringify(runs ?? [])
    const next = keep && changed ? renameChartText(chart.chart, { role } as ChartText, box.text, { runs: nextRuns }) : undefined
    if (next) this.onApply(chart, next)
    // Fabric is still busy with the text box (it ends typing while handling a click), so it goes once Fabric is done.
    setTimeout(() => {
      const reselect = this.canvas.getActiveObject() === box
      this.canvas.remove(box)
      if (reselect && this.canvas.getObjects().includes(chart)) this.canvas.setActiveObject(chart)
      this.canvas.requestRenderAll()
    })
    this.canvas.requestRenderAll()
  }
}
