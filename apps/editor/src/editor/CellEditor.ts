import { t } from '@biofigure-lab/i18n'
import { util, type Canvas } from 'fabric'

import { BOLD_WEIGHT, CELL_PADDING, cellBox, cellLines, cellOf, cellTextStyle, insertRow, lineHeight, moveCell, parseCells, pasteCells, rowCount, setText, type Move } from './table-model'
import type { TableObject } from './TableObject'

const MENU_CLOSE_MS = 500

export class CellEditor {
  private box: HTMLTextAreaElement | undefined
  private table: TableObject | undefined
  private cell = { r: 0, c: 0 }
  private heldUntil = 0
  private before = ''
  private readonly place = ({ ctx }: { ctx: CanvasRenderingContext2D }) => {
    if (ctx === this.canvas.getContext()) this.layout()
  }

  private readonly canvas: Canvas
  private readonly onCommit: () => void
  private readonly onFinish: () => void

  constructor(canvas: Canvas, onCommit: () => void, onFinish: () => void) {
    this.canvas = canvas
    this.onCommit = onCommit
    this.onFinish = onFinish
  }

  get editing(): TableObject | undefined {
    return this.table
  }

  get editingCell(): { r: number; c: number } | undefined {
    return this.table && { ...this.cell }
  }

  start(table: TableObject, cell: { r: number; c: number }, selectAll = false): void {
    if (this.table && this.table !== table) this.finish()
    else this.save()
    this.table = table
    this.cell = cell
    this.before = cellOf(table.table, cell.r, cell.c).text
    table.editingCell = cell
    table.cellRange = { r0: cell.r, c0: cell.c, r1: cell.r, c1: cell.c }
    const box = this.box ?? this.makeBox()
    box.value = this.before
    this.layout()
    box.focus({ preventScroll: true })
    if (selectAll) box.select()
    else box.setSelectionRange(box.value.length, box.value.length)
    this.canvas.requestRenderAll()
  }

  holdFocus(): void {
    this.heldUntil = performance.now() + MENU_CLOSE_MS
  }

  finish(): void {
    const table = this.table
    if (!table) return
    this.save()
    table.editingCell = undefined
    this.table = undefined
    this.canvas.off('after:render', this.place)
    this.box?.remove()
    this.box = undefined
    this.canvas.requestRenderAll()
    this.onFinish()
  }

  private save(): void {
    if (!this.table) return
    const now = this.table.table.cells[this.cell.r]?.[this.cell.c]?.text ?? ''
    if (now === this.before) return
    this.before = now
    this.onCommit()
  }

  private makeBox(): HTMLTextAreaElement {
    const box = document.createElement('textarea')
    box.setAttribute('aria-label', t('cellEditor.cellText', { ns: 'canvas' }))
    box.dataset.cellText = ''
    box.spellcheck = false
    box.rows = 1
    Object.assign(box.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      margin: '0',
      border: '0',
      outline: 'none',
      background: 'transparent',
      resize: 'none',
      overflow: 'hidden',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
      userSelect: 'text',
      transformOrigin: '0 0',
      boxSizing: 'border-box',
      zIndex: '1',
    } satisfies Partial<CSSStyleDeclaration>)
    box.addEventListener('input', () => this.typed())
    box.addEventListener('keydown', (event) => this.onKeyDown(event))
    box.addEventListener('paste', (event) => this.onPaste(event))
    box.addEventListener('blur', (event) => {
      const menu = event.relatedTarget instanceof Element && event.relatedTarget.closest('[role="menu"]')
      if (menu && performance.now() < this.heldUntil) return queueMicrotask(() => this.box?.focus({ preventScroll: true }))
      this.finish()
    })
    // Fabric cancels every text selection that starts on its canvas; in this box, Ctrl+A and dragging must select.
    box.addEventListener('selectstart', (event) => event.stopPropagation())
    box.addEventListener('keyup', (event) => event.stopPropagation())
    this.canvas.wrapperEl.append(box)
    this.canvas.on('after:render', this.place)
    this.box = box
    return box
  }

  private layout(): void {
    const { table, box } = this
    if (!table || !box) return
    const cellArea = cellBox(table.table, this.cell.r, this.cell.c)
    const style = cellTextStyle(table.table, this.cell.r, this.cell.c)
    const line = lineHeight(style.size)
    const above = Math.max(0, (cellArea.height - cellLines(table.table, this.cell.r, this.cell.c).length * line) / 2)
    const toScreen = util.multiplyTransformMatrices(table.getViewportTransform(), table.calcTransformMatrix())
    const [a, b, c, d, e, f] = util.multiplyTransformMatrices(toScreen, [1, 0, 0, 1, cellArea.x - table.width / 2, cellArea.y - table.height / 2])
    Object.assign(box.style, {
      // The font shorthand resets the line height, so it goes first.
      font: `${style.bold ? BOLD_WEIGHT : 400} ${style.size}px ${style.font}`,
      width: `${cellArea.width}px`,
      height: `${cellArea.height}px`,
      lineHeight: `${line}px`,
      padding: `${above}px ${CELL_PADDING}px 0`,
      color: style.color,
      textAlign: style.align,
      transform: `matrix(${[a, b, c, d, e, f].join(',')})`,
    } satisfies Partial<CSSStyleDeclaration>)
    box.scrollTop = 0
  }

  private typed(): void {
    const { table, box } = this
    if (!table || !box) return
    table.setTable(setText(table.table, this.cell.r, this.cell.c, box.value.replace(/\r?\n/g, ' ')))
    this.layout()
    this.canvas.requestRenderAll()
  }

  private move(move: Move): void {
    const table = this.table
    if (!table) return
    let to = moveCell(table.table, this.cell.r, this.cell.c, move)
    if (!to && move === 'next') {
      this.save()
      table.setTable(insertRow(table.table, rowCount(table.table)))
      this.onCommit()
      to = { r: rowCount(table.table) - 1, c: 0 }
    }
    if (to) this.start(table, to, true)
  }

  private onKeyDown(event: KeyboardEvent): void {
    event.stopPropagation()
    const box = this.box!
    const atStart = box.selectionStart === 0 && box.selectionEnd === 0
    const atEnd = box.selectionStart === box.value.length && box.selectionEnd === box.value.length
    const moves: Partial<Record<string, Move | false>> = {
      Tab: event.shiftKey ? 'previous' : 'next',
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: atStart && 'left',
      ArrowRight: atEnd && 'right',
    }
    if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault()
      const table = this.table
      const below = event.key === 'Enter' && table ? moveCell(table.table, this.cell.r, this.cell.c, 'down') : undefined
      if (table && below) table.cellRange = { r0: below.r, c0: below.c, r1: below.r, c1: below.c }
      this.finish()
      return
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    this.move(move)
  }

  private onPaste(event: ClipboardEvent): void {
    const table = this.table
    const block = parseCells(event.clipboardData?.getData('text/plain') ?? '')
    if (!table || !block) return
    event.preventDefault()
    const only = block.length === 1 && block[0]?.length === 1 ? block[0][0] : undefined
    if (only !== undefined) {
      const box = this.box!
      box.setRangeText(only, box.selectionStart, box.selectionEnd, 'end')
      return this.typed()
    }
    this.save()
    table.setTable(pasteCells(table.table, this.cell.r, this.cell.c, block))
    table.cellRange = { r0: this.cell.r, c0: this.cell.c, r1: this.cell.r + block.length - 1, c1: this.cell.c + Math.max(...block.map((row) => row.length)) - 1 }
    this.before = cellOf(table.table, this.cell.r, this.cell.c).text
    this.box!.value = this.before
    this.onCommit()
    this.canvas.requestRenderAll()
  }
}
