import { FabricText, IText, loadSVGFromString, type FabricObject } from 'fabric'

import { toHex } from '../color'
import { DEFAULT_FONT, fontStack, loadFontFace } from '../fonts'
import { cleanMatplotlibSvg, type MatplotlibText } from './matplotlib-svg'
import type { Refusal } from './types'

export type MatplotlibChart = {
  ok: true
  objects: FabricObject[]
  width: number
  height: number
  text: MatplotlibText
}

const TEXT_KEEPS = ['left', 'top', 'originX', 'originY', 'angle', 'scaleX', 'scaleY', 'skewX', 'skewY', 'flipX', 'flipY', 'fill', 'stroke', 'strokeWidth', 'opacity', 'fontSize', 'fontWeight', 'fontStyle', 'textAlign', 'lineHeight', 'charSpacing', 'underline', 'linethrough', 'clipPath'] as const

/** `instanceof` alone gives Fabric's `any` text type; this keeps the usual one. */
const isParsedText = (object: FabricObject): object is FabricText => object instanceof FabricText

/** Fabric reads `bold` or a number; the app keeps numbers. */
const isBold = (weight: string | number): boolean => weight === 'bold' || Number(weight) >= 600

function ownText(parsed: FabricText): IText {
  const kept = Object.fromEntries(TEXT_KEEPS.map((key) => [key, parsed[key]]))
  const scale = parsed.scaleY || 1
  const fill = typeof parsed.fill === 'string' ? (toHex(parsed.fill) ?? parsed.fill) : parsed.fill
  return new IText(parsed.text, {
    ...kept,
    fill,
    fontSize: Math.round(parsed.fontSize * scale * 100) / 100,
    scaleX: (parsed.scaleX || 1) / scale,
    scaleY: 1,
    fontFamily: fontStack(DEFAULT_FONT),
    fontWeight: isBold(parsed.fontWeight) ? 700 : 400,
  })
}

export async function readMatplotlibChart(source: string, signal?: AbortSignal): Promise<MatplotlibChart | Refusal> {
  const cleaned = cleanMatplotlibSvg(source)
  if (!cleaned.ok) return cleaned
  await loadFontFace(DEFAULT_FONT, 400, false)
  const { objects } = await loadSVGFromString(cleaned.svg, undefined, { signal })
  const parts = objects.filter((object): object is FabricObject => object !== null).map((object) => (isParsedText(object) ? ownText(object) : object))
  return { ok: true, objects: parts, width: cleaned.width, height: cleaned.height, text: cleaned.text }
}
