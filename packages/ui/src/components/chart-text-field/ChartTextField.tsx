import { useTranslation } from '@biofigure-lab/i18n/react'
import { Omega } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { useExpandedControls } from '../../lib/expanded-controls'
import { runsOf, SCRIPT_SCALE, SCRIPT_SHIFT, scriptsOf, type Script, type ScriptRun } from '../../lib/script-runs'
import { IconButton } from '../icon-button/IconButton'
import { Popover } from '../popover/Popover'
import { SYMBOLS, symbolName } from '../text-controls/TextControls'
import { inputBoxClass } from '../text-field/TextField'
import { Tooltip } from '../tooltip/Tooltip'

export type ScriptText = { text: string; runs?: ScriptRun[] }

export type ChartTextFieldProps = {
  value: ScriptText
  /** Every change while typing. */
  onChange: (value: ScriptText) => void
  /** Typing finished: the field (and its popup) was left, or Enter pressed. */
  onDone?: () => void
  /** For screen readers, e.g. "Chart name". */
  label: string
  placeholder?: string
  /** Several lines: Enter starts a new line, Ctrl/⌘+Enter finishes. */
  multiline?: boolean
  /** Height of a multiline field, in lines; longer text scrolls. */
  rows?: number
  className?: string
}

type On = Exclude<Script, 'none'>
type Range = { start: number; end: number }
type Entry = { value: ScriptText; selection: Range }
type EditKind = 'type' | 'delete' | 'other'

const UNDO_PAUSE = 1000
const HIGHLIGHT = 'chart-text-kept'
const SHORTCUT = { sub: 'Mod+=', super: 'Mod+Shift+=' }

const CAP_HEIGHT = 0.73
const BASELINE_BELOW_MIDDLE = 0.36
const ABOVE_BASELINE = 0.8

export const scriptStyle = (script: On) => ({ fontSize: `${SCRIPT_SCALE}em`, verticalAlign: `${(-SCRIPT_SHIFT[script] / SCRIPT_SCALE).toFixed(3)}em` })

const sameText = (a: ScriptText, b: ScriptText) => a.text === b.text && JSON.stringify(a.runs ?? []) === JSON.stringify(b.runs ?? [])

function textNodes(root: HTMLElement): { node: Text; script: Script }[] {
  const out: { node: Text; script: Script }[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const script = (node.parentElement?.closest('[data-script]') as HTMLElement | null)?.dataset.script
    out.push({ node: node as Text, script: script === 'sub' || script === 'super' ? script : 'none' })
  }
  return out
}

function readBox(root: HTMLElement, multiline: boolean): { chars: string[]; scripts: Script[] } {
  const chars: string[] = []
  const scripts: Script[] = []
  for (const { node, script } of textNodes(root)) {
    for (const char of node.data) {
      if (char === '\n' && !multiline) continue
      chars.push(char)
      scripts.push(char === '\n' ? 'none' : script)
    }
  }
  return { chars, scripts }
}

const codePoints = (text: string) => [...text].length

function indexOf(root: HTMLElement, container: Node, offset: number): number {
  let index = 0
  for (const { node } of textNodes(root)) {
    if (node === container) return index + codePoints(node.data.slice(0, offset))
    if (container !== node && container.contains(node)) {
      const position = container.childNodes[offset]
      if (position && (position === node || position.contains(node) || (position.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)) return index
    }
    index += codePoints(node.data)
  }
  return index
}

function readSelection(root: HTMLElement): Range | undefined {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return undefined
  const range = selection.getRangeAt(0)
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return undefined
  return { start: indexOf(root, range.startContainer, range.startOffset), end: indexOf(root, range.endContainer, range.endOffset) }
}

function pointAt(root: HTMLElement, index: number): [Node, number] {
  let left = index
  const nodes = textNodes(root)
  for (const { node } of nodes) {
    const chars = [...node.data]
    if (left <= chars.length) return [node, chars.slice(0, left).join('').length]
    left -= chars.length
  }
  const last = nodes.at(-1)?.node
  return last ? [last, last.data.length] : [root, 0]
}

function domRange(root: HTMLElement, range: Range): globalThis.Range {
  const [startNode, startOffset] = pointAt(root, Math.min(range.start, range.end))
  const [endNode, endOffset] = pointAt(root, Math.max(range.start, range.end))
  const next = document.createRange()
  next.setStart(startNode, startOffset)
  next.setEnd(endNode, endOffset)
  return next
}

function writeSelection(root: HTMLElement, range: Range): void {
  const selection = window.getSelection()
  if (!selection) return
  selection.removeAllRanges()
  selection.addRange(domRange(root, range))
}

function keepCaretInView(root: HTMLElement): void {
  const selection = window.getSelection()
  const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : undefined
  if (!range || typeof range.getBoundingClientRect !== 'function') return
  const caret = range.getBoundingClientRect()
  if (caret.width === 0 && caret.height === 0) return
  const box = root.getBoundingClientRect()
  const room = 4
  if (caret.right > box.right - room) root.scrollLeft += caret.right - box.right + room
  else if (caret.left < box.left + room) root.scrollLeft -= box.left + room - caret.left
  if (caret.bottom > box.bottom) root.scrollTop += caret.bottom - box.bottom
  else if (caret.top < box.top) root.scrollTop -= box.top - caret.top
}

function render(root: HTMLElement, chars: readonly string[], scripts: readonly Script[], multiline: boolean): void {
  root.replaceChildren()
  let i = 0
  while (i < chars.length) {
    const script = scripts[i] ?? 'none'
    let j = i
    while (j < chars.length && (scripts[j] ?? 'none') === script) j++
    const part = document.createElement('span')
    part.dataset.script = script
    if (script !== 'none') Object.assign(part.style, scriptStyle(script))
    part.textContent = chars.slice(i, j).join('')
    root.append(part)
    i = j
  }
  if (multiline && chars.at(-1) === '\n') root.append(document.createElement('br'))
}

function markKept(root: HTMLElement | null, range: Range | undefined): void {
  const highlights = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights
  const Highlight = (globalThis as { Highlight?: new (...ranges: globalThis.Range[]) => unknown }).Highlight
  if (!highlights || !Highlight) return
  if (!root || !range || range.start === range.end) highlights.delete(HIGHLIGHT)
  else highlights.set(HIGHLIGHT, new Highlight(domRange(root, range)))
}

function PopupButton({ label, shortcut, pressed, onPress, children, className, named = false }: { label: string; shortcut?: string; pressed?: boolean; onPress: () => void; children: ReactNode; className?: string; named?: boolean }) {
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button
        type="button"
        aria-label={named ? undefined : label}
        aria-pressed={pressed}
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
        onClick={onPress}
        className={cn(
          'grid shrink-0 place-items-center rounded-sm text-foreground transition-colors duration-(--duration-instant) hover:bg-muted',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
          pressed && 'bg-primary-subtle text-primary-subtle-foreground hover:bg-primary-subtle-hover',
          className,
        )}
      >
        {children}
      </button>
    </Tooltip>
  )
}

export function ChartTextField({ value, onChange, onDone, label, placeholder, multiline = false, rows = 3, className }: ChartTextFieldProps) {
  const { t } = useTranslation('ui')
  const wrapper = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const selection = useRef<Range>({ start: 0, end: 0 })
  const [pending, setPending] = useState<Script | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [tick, redraw] = useState(0)
  const [focused, setFocused] = useState(false)
  const [modeCaret, setModeCaret] = useState<{ left: number; top: number; height: number } | undefined>(undefined)
  const composing = useRef(false)
  const restore = useRef(false)
  const history = useRef<{ undo: Entry[]; redo: Entry[]; last: ScriptText; kind: EditKind; at: number }>({ undo: [], redo: [], last: value, kind: 'other', at: 0 })
  const expanded = useExpandedControls()
  const chars = [...value.text]
  const scripts = scriptsOf(value.text, value.runs)

  useLayoutEffect(() => {
    const root = box.current
    if (!root || composing.current) return
    if (!sameText(value, history.current.last)) history.current = { undo: [], redo: [], last: value, kind: 'other', at: 0 }
    const want = { chars: [...value.text], scripts: scriptsOf(value.text, value.runs) }
    const has = readBox(root, multiline)
    const same = has.chars.join('') === want.chars.join('') && has.scripts.every((s, i) => s === want.scripts[i]) && (!multiline || value.text.at(-1) !== '\n' || root.lastChild?.nodeName === 'BR')
    if (!same) {
      render(root, want.chars, want.scripts, multiline)
      if (document.activeElement === root) {
        writeSelection(root, selection.current)
        keepCaretInView(root)
      }
    }
    if (open) markKept(root, selection.current)
  }, [value, multiline, open])

  useEffect(() => () => markKept(null, undefined), [])

  const noteSelection = useCallback(() => {
    const root = box.current
    if (!root || document.activeElement !== root) return
    const range = readSelection(root)
    if (!range) return
    const moved = range.start !== selection.current.start || range.end !== selection.current.end
    selection.current = range
    keepCaretInView(root)
    if (moved) redraw((n) => n + 1)
  }, [])
  useEffect(() => {
    document.addEventListener('selectionchange', noteSelection)
    return () => document.removeEventListener('selectionchange', noteSelection)
  }, [noteSelection])

  const live = () => {
    noteSelection()
    const { start, end } = selection.current
    const length = chars.length
    return { lo: Math.min(Math.min(start, end), length), hi: Math.min(Math.max(start, end), length) }
  }

  const emit = (nextChars: readonly string[], nextScripts: readonly Script[], range: Range, kind: EditKind) => {
    const text = nextChars.join('')
    const next: ScriptText = { text, runs: runsOf(text, nextScripts) }
    const before: Entry = { value, selection: selection.current }
    selection.current = range
    if (sameText(next, value)) return redraw((n) => n + 1)
    const h = history.current
    const now = Date.now()
    if (!(kind !== 'other' && kind === h.kind && now - h.at < UNDO_PAUSE)) h.undo.push(before)
    h.redo = []
    h.kind = kind
    h.at = now
    h.last = next
    onChange(next)
  }

  const travel = (from: 'undo' | 'redo') => {
    const h = history.current
    const entry = h[from].pop()
    if (!entry) return
    h[from === 'undo' ? 'redo' : 'undo'].push({ value, selection: selection.current })
    h.kind = 'other'
    h.last = entry.value
    selection.current = entry.selection
    onChange(entry.value)
  }

  const { start, end } = selection.current
  const lo = Math.min(start, end)
  const hi = Math.max(start, end)
  const active: Script = pending ?? (hi > lo ? (scripts.slice(lo, hi).every((s) => s === scripts[lo]) ? (scripts[lo] ?? 'none') : 'none') : chars[lo - 1] === '\n' ? 'none' : (scripts[lo - 1] ?? 'none'))

  const collapsed = selection.current.start === selection.current.end
  useLayoutEffect(() => {
    const root = box.current
    const outer = root?.parentElement
    if (!root || !outer || !focused || active === 'none' || !collapsed) return setModeCaret(undefined)
    const base = Number.parseFloat(getComputedStyle(root).fontSize) || 13
    const range = domRange(root, selection.current)
    const rect = typeof range.getClientRects === 'function' ? range.getClientRects()[0] : undefined
    const field = root.getBoundingClientRect()
    const frame = outer.getBoundingClientRect()
    const x = rect && (rect.left || rect.height) ? rect.left : field.left
    const beside = scriptsOf(value.text, value.runs)[Math.max(selection.current.start - 1, 0)] ?? 'none'
    const middle = field.top + (multiline ? base * 0.75 : field.height / 2)
    const baseline = rect?.height ? rect.top + rect.height * ABOVE_BASELINE - (beside === 'none' ? 0 : base * SCRIPT_SHIFT[beside]) : middle + base * BASELINE_BELOW_MIDDLE
    const height = base * SCRIPT_SCALE * CAP_HEIGHT
    const next = { left: x - frame.left - outer.clientLeft, top: baseline + base * SCRIPT_SHIFT[active] - height - frame.top - outer.clientTop, height }
    setModeCaret((was) => (was && was.left === next.left && was.top === next.top && was.height === next.height ? was : next))
  }, [active, collapsed, focused, multiline, tick, value])

  const insert = (text: string, kind: EditKind) => {
    const { lo, hi } = live()
    const added = [...(multiline ? text.replace(/\r\n?/g, '\n') : text.replace(/[\r\n]+/g, ' '))]
    const look = pending ?? (chars[lo - 1] === '\n' ? 'none' : (scripts[lo - 1] ?? 'none'))
    setPending(undefined)
    const at = lo + added.length
    emit([...chars.slice(0, lo), ...added, ...chars.slice(hi)], [...scripts.slice(0, lo), ...added.map((c) => (c === '\n' ? 'none' : look)), ...scripts.slice(hi)], { start: at, end: at }, kind)
  }

  const toggle = (script: On, fromPopup = false) => {
    const { lo, hi } = live()
    if (hi === lo) {
      const current = pending ?? (chars[lo - 1] === '\n' ? 'none' : (scripts[lo - 1] ?? 'none'))
      setPending(current === script ? 'none' : script)
    } else {
      const next: Script = scripts.slice(lo, hi).every((s) => s === script) ? 'none' : script
      emit(chars, scripts.map((s, i) => (i >= lo && i < hi && chars[i] !== '\n' ? next : s)), { start: lo, end: hi }, 'other')
    }
    if (fromPopup) backToField()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation()
    const mod = (event.ctrlKey || event.metaKey) && !event.altKey
    const key = event.key.toLowerCase()
    if (mod && (key === '=' || key === '+' || event.code === 'Equal')) {
      event.preventDefault()
      return toggle(event.shiftKey || key === '+' ? 'super' : 'sub')
    }
    if (mod && (key === 'z' || key === 'y')) {
      event.preventDefault()
      return travel(key === 'y' || event.shiftKey ? 'redo' : 'undo')
    }
    if (event.key === 'Enter' && (!multiline || mod)) {
      event.preventDefault()
      return box.current?.blur()
    }
    if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') setPending(undefined)
  }

  const onBeforeInput = (event: InputEvent) => {
    const type = event.inputType
    if (type === 'insertText' && event.data) {
      event.preventDefault()
      insert(event.data, 'type')
    } else if (type === 'insertParagraph' || type === 'insertLineBreak') {
      event.preventDefault()
      if (multiline) insert('\n', 'other')
    } else if (type.startsWith('insertFrom')) {
      event.preventDefault()
      insert(event.dataTransfer?.getData('text/plain') ?? event.data ?? '', 'other')
    } else if (type === 'historyUndo' || type === 'historyRedo') {
      event.preventDefault()
      travel(type === 'historyUndo' ? 'undo' : 'redo')
    } else if (type.startsWith('format')) event.preventDefault()
  }

  const readBack = () => {
    const root = box.current
    if (!root || composing.current) return
    const { chars: nextChars, scripts: nextScripts } = readBox(root, multiline)
    emit(nextChars, nextScripts, readSelection(root) ?? { start: nextChars.length, end: nextChars.length }, 'delete')
  }

  // React's onBeforeInput doesn't carry inputType, so it's listened to directly.
  const beforeInput = useRef(onBeforeInput)
  beforeInput.current = onBeforeInput
  useEffect(() => {
    const root = box.current
    if (!root) return
    const listener = (event: Event) => beforeInput.current(event as InputEvent)
    root.addEventListener('beforeinput', listener)
    return () => root.removeEventListener('beforeinput', listener)
  }, [])

  const onBlur = (event: FocusEvent) => {
    const to = event.relatedTarget as Node | null
    if (open || (to && wrapper.current?.contains(to))) return
    setPending(undefined)
    onDone?.()
  }

  const onOpenChange = (next: boolean) => {
    if (next) {
      noteSelection()
      markKept(box.current, selection.current)
    } else {
      restore.current = false
      markKept(null, undefined)
      if (document.activeElement !== box.current) onDone?.()
    }
    setOpen(next)
  }

  const onPopupKey = (event: KeyboardEvent) => {
    if (open) event.stopPropagation()
  }
  const closeRef = useRef(() => {})
  function backToField() {
    onOpenChange(false)
    restore.current = true
    requestAnimationFrame(() => box.current?.focus())
  }
  closeRef.current = backToField
  useEffect(() => {
    if (!open) return
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || (event.target instanceof Node && box.current?.contains(event.target))) return
      event.stopPropagation()
      event.preventDefault()
      closeRef.current()
    }
    window.addEventListener('keydown', onEscape, true)
    return () => window.removeEventListener('keydown', onEscape, true)
  }, [open])

  const lineHeight = 1.45
  return (
    <div ref={wrapper} onBlur={onBlur} onKeyDown={onPopupKey} className={cn('flex min-w-0 gap-1.5', multiline ? 'items-start' : 'items-center', expanded && 'flex-wrap', className)}>
      <div
        className={cn(inputBoxClass, 'relative min-w-0 flex-1', multiline && 'h-auto items-start py-1', expanded && !multiline && 'h-11 px-3')}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            event.preventDefault()
            box.current?.focus()
          }
        }}
      >
        <div
          ref={box}
          role="textbox"
          aria-label={label}
          aria-multiline={multiline}
          aria-placeholder={placeholder}
          contentEditable
          suppressContentEditableWarning
          tabIndex={0}
          spellCheck={false}
          onKeyDown={onKeyDown}
          onKeyUp={noteSelection}
          onMouseUp={noteSelection}
          onInput={readBack}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => {
            composing.current = false
            readBack()
          }}
          onMouseDown={() => setPending(undefined)}
          onBlur={() => setFocused(false)}
          onFocus={() => {
            setFocused(true)
            markKept(null, undefined)
            const root = box.current
            if (restore.current && root) {
              restore.current = false
              writeSelection(root, selection.current)
            }
            requestAnimationFrame(noteSelection)
          }}
          style={{ ...(multiline ? { lineHeight, height: `${rows * lineHeight}em` } : {}), ...(modeCaret ? { caretColor: 'transparent' } : {}) }}
          className={cn(
            'min-w-0 flex-1 text-foreground outline-none [scrollbar-width:none]',
            multiline ? 'overflow-y-auto break-words whitespace-pre-wrap' : 'h-full overflow-hidden leading-(--control-height) whitespace-pre',
            expanded && !multiline && 'leading-11',
          )}
        />
        {modeCaret && <span aria-hidden="true" data-mode-caret={active} className="pointer-events-none absolute w-px bg-foreground" style={modeCaret} />}
        {!value.text && <span className={cn('pointer-events-none absolute left-2 text-muted-foreground', multiline ? 'top-1' : 'right-2 truncate', expanded && 'left-3')}>{placeholder}</span>}
      </div>
      <Popover
        title={t('chartTextField.formatAndSymbols')}
        side="right"
        align="start"
        className="w-76"
        open={open}
        onOpenChange={onOpenChange}
        finalFocus={false}
        trigger={<IconButton icon={Omega} label={t('chartTextField.formatFor', { label: label.toLowerCase() })} pressed={open} />}
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-1.5">
            <PopupButton label={t('chartTextField.subscript')} shortcut={SHORTCUT.sub} pressed={active === 'sub'} onPress={() => toggle('sub', true)} named className="h-14 flex-col gap-1 border text-xs">
              {/* eslint-disable-next-line i18next/no-literal-string -- a sample formula in a picture, not interface text */}
              <span aria-hidden="true" className="text-base">
                x<span style={scriptStyle('sub')}>2</span>
              </span>
              {t('chartTextField.subscript')}
            </PopupButton>
            <PopupButton label={t('chartTextField.superscript')} shortcut={SHORTCUT.super} pressed={active === 'super'} onPress={() => toggle('super', true)} named className="h-14 flex-col gap-1 border text-xs">
              {/* eslint-disable-next-line i18next/no-literal-string -- a sample formula in a picture, not interface text */}
              <span aria-hidden="true" className="text-base">
                x<span style={scriptStyle('super')}>2</span>
              </span>
              {t('chartTextField.superscript')}
            </PopupButton>
          </div>
          <div role="group" aria-label={t('chartTextField.symbols')} className="grid grid-cols-10 gap-0.5">
            {SYMBOLS.map(([char, id]) => (
              <PopupButton key={char} label={symbolName(t, id)} onPress={() => insert(char, 'other')} className="h-7 text-sm">
                {char}
              </PopupButton>
            ))}
          </div>
        </div>
      </Popover>
    </div>
  )
}
