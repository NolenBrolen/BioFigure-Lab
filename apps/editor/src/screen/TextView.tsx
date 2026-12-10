import type { FontOption } from '@biofigure-lab/ui/components/text-controls/FontPicker'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { TextControls, type TextControlsValue } from '@biofigure-lab/ui/components/text-controls/TextControls'

import { Button } from '@biofigure-lab/ui/components/button/Button'
import { useExpandedControls } from '@biofigure-lab/ui/lib/expanded-controls'
import { useEditorPhoneLayout } from '@biofigure-lab/ui/lib/use-media-query'
import { TextCursorInput } from 'lucide-react'

import type { CanvasState, FigureCanvas } from '../editor/FigureCanvas'
import { FONTS, FONT_WEIGHTS, fontCategoryName, fontStack } from '../editor/fonts'
import type { TextStyle } from '../editor/text-style'
import { EDIT_TEXT } from './mobile-props'
import { OpacityRow, PropRow, PropRows } from './properties-pane'

const PX_PER_PT = 96 / 72

const FONT_OPTIONS: FontOption[] = FONTS.map((font) => ({ name: font.name, get category() { return fontCategoryName(font.category) }, family: fontStack(font) }))

export function TextStyleControls({ figure, style, forShapes, forCaption, stacked = false, className }: { figure: FigureCanvas | null; style: TextStyle; forShapes?: boolean; forCaption?: boolean; stacked?: boolean; className?: string }) {
  const change = (patch: Partial<TextStyle>) => void (forCaption ? figure?.setCaptionStyle(patch) : forShapes ? figure?.changeShapeText(patch) : figure?.changeText(patch))
  const value: TextControlsValue = { ...style, size: Math.round((style.size / PX_PER_PT) * 10) / 10 }
  return (
    <TextControls
      className={className}
      rows={!stacked}
      usedColors={() => figure?.usedColors() ?? []}
      value={value}
      fonts={FONT_OPTIONS}
      weights={FONT_WEIGHTS}
      onChange={({ size, ...patch }) => change({ ...patch, ...(size !== undefined && { size: size * PX_PER_PT }) })}
      onPreview={forCaption ? undefined : (change) => void figure?.previewText(change)}
      onSymbol={(symbol) => (forCaption ? figure?.addCaptionSymbol(symbol) : figure?.insertSymbol(symbol))}
    />
  )
}

export function TextView({ figure, state }: { figure: FigureCanvas | null; state: CanvasState }) {
  const { t } = useTranslation('canvas')
  const text = state.selection?.kind === 'text' ? state.selection : undefined
  const expanded = useExpandedControls()
  const phone = useEditorPhoneLayout()
  return (
    <aside aria-label={t('text.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
      {expanded && text && (
        <PropRows>
          <PropRow id={EDIT_TEXT} label={t('text.editText')}>
            <Button variant="secondary" className="h-11 w-full" onClick={() => figure?.editSelectedText()}>
              <TextCursorInput className="size-4" aria-hidden="true" />
              {t('text.editText')}
            </Button>
          </PropRow>
        </PropRows>
      )}
      <TextStyleControls figure={figure} style={state.selection?.text ?? state.newText} className="pb-1.5" />
      {!(phone && !text) && (
        <PropRows className="pt-0">
          <OpacityRow opacity={text?.opacity ?? 1} off={!text} onChange={(opacity) => figure?.change({ opacity })} />
        </PropRows>
      )}
    </aside>
  )
}
