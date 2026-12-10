import { useTranslation } from '@biofigure-lab/i18n/react'
import { ArrowsPanel } from '@biofigure-lab/ui/components/arrows-panel/ArrowsPanel'
import { ShapePicture, ShapesPanel } from '@biofigure-lab/ui/components/shapes-panel/ShapesPanel'
import { ARROW_PRESETS, DOUBLE_BRACKETS, type ArrowLook, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'
import { useState, type ReactNode } from 'react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { DEFAULT_ARROW, type DrawChoice, type Tool } from '../editor/shapes'
import { ArrowProperties } from './ArrowProperties'
import { PropertiesHeader } from './properties-pane'
import { ShapeProperties } from './ShapeProperties'

type Props = { figure: FigureCanvas | null; tool: Tool }
type ArrowsProps = Props & {
  arrow?: SelectionInfo
}
type ShowsProperties = {
  open: boolean
  onBack: () => void
}

const LINE_PRESET = 'line'

const presetOf = (look: ArrowLook) => ARROW_PRESETS.find((preset) => preset.start === look.start && preset.end === look.end && preset.mid === look.mid)?.id

export function ArrowsView({ figure, tool, arrow }: ArrowsProps) {
  const { t } = useTranslation()
  const look = figure?.drawChoice.look ?? DEFAULT_ARROW
  const [route, setRoute] = useState(look.route)
  const [line, setLine] = useState(look.line)
  const [picked, setPicked] = useState(presetOf(look))
  const own = arrow?.arrowLook ?? arrow?.plainLine
  return (
    <aside aria-label={t('drawPanels.arrows')} className="flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
      <ArrowsPanel
        className="p-3"
        route={own?.route ?? route}
        line={own?.line ?? line}
        onRouteChange={(value) => {
          setRoute(value)
          figure?.setDrawChoice({ look: { route: value } }, true)
        }}
        onLineChange={(value) => {
          setLine(value)
          figure?.setDrawChoice({ look: { line: value } }, true)
        }}
        picked={own ? presetOf(own) : tool === 'arrow' || arrow ? picked : tool === 'line' ? LINE_PRESET : undefined}
        onPick={(preset) => {
          setPicked(preset.id)
          const restyled = figure?.setDrawChoice({ look: { start: preset.start, end: preset.end, mid: preset.mid } }, true)
          if (!restyled) figure?.setTool('arrow')
        }}
      />
      {arrow && <ArrowProperties arrow={arrow} usedColors={() => figure?.usedColors() ?? []} onChange={(patch) => figure?.change(patch)} onBend={(bend) => figure?.setArrowBend(bend)} onStyle={(change) => figure?.setArrowStyle(change)} />}
    </aside>
  )
}

const OWN_TOOLS: Partial<Record<ShapeKind, Tool>> = { rectangle: 'rectangle', ellipse: 'ellipse' }

type ShapesProps = Props & ShowsProperties & {
  shape?: SelectionInfo
  next: DrawChoice
  textControls?: ReactNode
}

export function ShapesView({ figure, tool, shape, next, open, onBack, textControls }: ShapesProps) {
  const { t } = useTranslation()
  const [bracket, setBracket] = useState<ShapeKind>('brace')
  const [doubleBracket, setDoubleBracket] = useState<ShapeKind>('double-brace')
  const pickedTool = OWN_TOOLS[next.shape] ?? 'shape'
  const shown = tool === 'rectangle' || tool === 'ellipse' ? tool : tool === pickedTool ? next.shape : undefined
  return (
    <aside aria-label={t('drawPanels.shapes')} className="flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
      {!(open && shape) ? (
        <ShapesPanel
          className="p-3"
          picked={shown}
          onPick={(picked) => {
            const kind = picked === 'bracket' ? bracket : picked === 'double-bracket' ? doubleBracket : picked
            figure?.setDrawChoice({ shape: kind })
            figure?.setTool(OWN_TOOLS[kind] ?? 'shape')
          }}
        />
      ) : (
        <>
          <PropertiesHeader backLabel={t('drawPanels.backToShapes')} picture={shape.shapeKind && <ShapePicture shape={shape.shapeKind} />} name={shape.name} onBack={onBack} />
          <ShapeProperties
            shape={shape}
            next={next}
            textControls={textControls}
            usedColors={() => figure?.usedColors() ?? []}
            onStyle={(patch) => {
              if (shape) figure?.change(patch)
              figure?.setDrawChoice({ style: patch })
            }}
            onTextFit={(fit) => {
              if (shape) figure?.setTextFit(fit)
              figure?.setDrawChoice({ style: { textFit: fit } })
            }}
            onTextSide={(textSide) => {
              if (shape) figure?.setTextSide(textSide)
              figure?.setDrawChoice({ style: { textSide } })
            }}
            onTextColor={(color) => void figure?.changeShapeText({ color })}
            onBracketStyle={(kind) => {
              if (DOUBLE_BRACKETS.has(kind)) setDoubleBracket(kind)
              else setBracket(kind)
              figure?.setBracketStyle(kind)
            }}
            onShapeKind={(kind) => {
              if (shape) return figure?.setShapeKind(kind)
              figure?.setDrawChoice({ shape: kind })
              figure?.setTool(OWN_TOOLS[kind] ?? 'shape')
            }}
            onCornerRadius={(radius) => figure?.setCornerRadius(radius)}
            onTextTab={() => setTimeout(() => figure?.typeInSelectedShape())}
            onTypeText={() => figure?.typeInSelectedShape()}
          />
        </>
      )}
    </aside>
  )
}
