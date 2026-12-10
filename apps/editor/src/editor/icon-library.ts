import { coatGroups, orderIcons } from './animal-order'
import { categoryTitle, searchWords, shownCategory, shownName, type IconTexts } from './icon-texts'
import { matchesSearch } from './search'
import { PLACED_SIZE_PX } from './shapes'

export type LibraryIcon = {
  id: string
  name: string
  keywords: string[]
  category: string
  textSlot?: TextSlot
}

export type TextSlot = {
  x: number
  y: number
  width: number
  height: number
  defaultText?: string
  skewY?: number
}

type IconMeta = Omit<LibraryIcon, 'id'>

const svgLoaders = import.meta.glob<string>('../../../../icons/**/*.svg', { query: '?raw', import: 'default' })
const metas = import.meta.glob<IconMeta>(['../../../../icons/**/*.json', '!../../../../icons/locales/**'], { import: 'default', eager: true })

const PENCIL_SUFFIX = /-pencil-(graphite|shaded|scribble)$/

export function shortIconName(name: string): string {
  return name.replace(/, (pencil (graphite|shaded|scribble)|with letters|no signs)(?=,|$)/g, '')
}
const idOf = (path: string) => path.replace(/^.*\/icons\//, '').replace(/\.(svg|json)$/, '')
const loaderOf = new Map(Object.entries(svgLoaders).map(([path, load]) => [idOf(path), load]))

export const allLibraryIcons: LibraryIcon[] = orderIcons(Object.entries(metas).flatMap(([path, meta]) => (loaderOf.has(idOf(path)) ? [{ ...meta, name: shortIconName(meta.name), id: idOf(path) }] : [])))

/**
 * The icons the library lists, each drawing once. Pencil versions show through
 * the style switch; a molecule with element letters and an ion channel without
 * charge signs show through the Letters and Signs rows of the placed icon, so
 * those twins are left out (only when the twin they hang off exists). An animal
 * that comes in several coats is listed once; the Coat row switches it.
 */
export function listedIcons(icons: readonly LibraryIcon[]): LibraryIcon[] {
  const ids = new Set(icons.map((icon) => icon.id))
  const groups = coatGroups([...ids])
  const hidden = new Set(groups.flatMap((group) => group.slice(1)))
  const others = new Map(groups.map(([first, ...rest]) => [first, rest.flatMap((id) => icons.find((icon) => icon.id === id) ?? [])]))
  return icons
    .filter(({ id }) => {
      if (PENCIL_SUFFIX.test(id) || hidden.has(id)) return false
      const twinOf = [id.replace(/-letters$/, ''), id.replace(/-unsigned(?=-|$)/, '')]
      return !twinOf.some((other) => other !== id && ids.has(other))
    })
    .map((icon) => {
      const coats = others.get(icon.id)
      return coats ? { ...icon, keywords: [...icon.keywords, ...coats.flatMap((coat) => [coat.name, ...coat.keywords])] } : icon
    })
}

export const libraryIcons: LibraryIcon[] = listedIcons(allLibraryIcons)

const byId = new Map(allLibraryIcons.map((icon) => [icon.id, icon]))
export const iconById = (id: string) => byId.get(id)

const svgCache = new Map<string, string>()
const svgLoading = new Map<string, Promise<string | undefined>>()

/** An icon's SVG text, loaded once and then cached. Undefined for an id the library doesn't have. */
export function loadIconSvg(id: string): Promise<string | undefined> {
  const cached = svgCache.get(id)
  if (cached !== undefined) return Promise.resolve(cached)
  let loading = svgLoading.get(id)
  if (!loading) {
    const load = loaderOf.get(id)
    loading = load
      ? load().then(
          (svg) => {
            svgCache.set(id, svg)
            return svg
          },
          (error: unknown) => {
            svgLoading.delete(id)
            throw error
          },
        )
      : Promise.resolve(undefined)
    svgLoading.set(id, loading)
  }
  return loading
}

export const cachedIconSvg = (id: string) => svgCache.get(id)

export type IconStyle = 'clean' | 'graphite' | 'shaded' | 'scribble'
export const ICON_STYLES: readonly IconStyle[] = ['clean', 'graphite', 'shaded', 'scribble']

export const styleOf = (iconId: string): IconStyle => (PENCIL_SUFFIX.exec(iconId)?.[1] as IconStyle | undefined) ?? 'clean'

export const iconFileName = (iconId: string) => iconId.slice(iconId.lastIndexOf('/') + 1)

export const cleanIdOf = (iconId: string) => iconId.replace(PENCIL_SUFFIX, '')

/**
 * The id of an icon in another style, or undefined when it has none. Cells
 * and proteins have one pencil drawing for their flat, outlined and shaded
 * colorings (it would look the same), stored with the flat one.
 */
export function styleVersion(iconId: string, style: IconStyle, has: (id: string) => boolean = (id) => byId.has(id)): string | undefined {
  const clean = cleanIdOf(iconId)
  if (style === 'clean') return has(clean) ? clean : undefined
  const direct = `${clean}-pencil-${style}`
  if (has(direct)) return direct
  const flat = `${clean.replace(/-(outlined|shaded)$/, '-flat')}-pencil-${style}`
  return has(flat) ? flat : undefined
}

/**
 * How big an icon comes onto the page: the side of a square with the same
 * area, in page pixels. Animals and plants (a side-view mouse is about 30 mm wide) are
 * the reference; everything else comes in 20% smaller, since cells, molecules
 * and equipment usually sit around or inside them.
 */
export const placementSize = (icon: Pick<LibraryIcon, 'category'>) => (icon.category === 'animals' || icon.category === 'plants' ? 74 : PLACED_SIZE_PX)

export { categoryTitle }

export function orderByShownName(icons: readonly LibraryIcon[], texts?: IconTexts): readonly LibraryIcon[] {
  if (!texts) return icons
  const byId = new Map(icons.map((icon) => [icon.id, icon]))
  return orderIcons(icons.map((icon) => ({ id: icon.id, category: icon.category, name: shownName(icon, texts) }))).flatMap(({ id }) => byId.get(id) ?? [])
}

const FIRST_CATEGORIES = ['animals', 'plants']
const categoryRank = (category: string) => {
  const at = FIRST_CATEGORIES.indexOf(category)
  return at === -1 ? FIRST_CATEGORIES.length : at
}

const searchRank = (icon: LibraryIcon, query: string, texts?: IconTexts) => {
  const first = query.split(' ')[0] ?? ''
  const names = texts ? [icon.name, shownName(icon, texts)] : [icon.name]
  if (names.some((name) => name.toLowerCase().startsWith(query))) return 0
  return names.some((name) => matchesSearch(first, [name])) ? 1 : 2
}

export function browseIcons(icons: readonly LibraryIcon[], query: string, texts?: IconTexts): { category: string; icons: LibraryIcon[] }[] {
  const byCategory = new Map<string, LibraryIcon[]>()
  for (const icon of icons) {
    const own = [icon.name, icon.category, ...icon.keywords]
    if (!matchesSearch(query, texts ? [...own, shownName(icon, texts), shownCategory(icon.category, texts), ...searchWords(icon, texts)] : own)) continue
    byCategory.set(icon.category, [...(byCategory.get(icon.category) ?? []), icon])
  }
  const typed = query.trim().toLowerCase()
  const groups = [...byCategory].map(([category, found]) => {
    if (typed === '') return { category, icons: found, rank: 0 }
    const ranked = found.map((icon) => ({ icon, rank: searchRank(icon, typed, texts) })).sort((a, b) => a.rank - b.rank)
    return { category, icons: ranked.map(({ icon }) => icon), rank: category.startsWith(typed) || (texts !== undefined && shownCategory(category, texts).toLowerCase().startsWith(typed)) ? -1 : (ranked[0]?.rank ?? 2) }
  })
  return groups
    .sort((a, b) => a.rank - b.rank || categoryRank(a.category) - categoryRank(b.category) || a.category.localeCompare(b.category))
    .map(({ category, icons }) => ({ category, icons }))
}

export function isDarkLineArt(svg: string): boolean {
  const colors = new Set(svg.match(/#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)/gi)?.map((c) => c.toLowerCase()))
  const [color] = colors
  const hex = colors.size === 1 ? /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(color ?? '')?.[1] : undefined
  if (!hex) return false
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  const channel = (i: number) => parseInt(full.slice(i, i + 2), 16)
  return 0.299 * channel(0) + 0.587 * channel(2) + 0.114 * channel(4) < 128
}

/**
 * An icon that comes in two versions, with element letters and without (the
 * chemistry molecules: "…-letters" next to the plain one). Undefined for an
 * icon with no such pair.
 */
export function letterVersions(iconId: string, ids: readonly string[] = allLibraryIcons.map((icon) => icon.id)): { letters: boolean; without: string; with: string } | undefined {
  const pencil = PENCIL_SUFFIX.exec(iconId)?.[0] ?? ''
  const base = iconId.slice(0, iconId.length - pencil.length)
  const letters = base.endsWith('-letters')
  const plain = letters ? base.slice(0, -'-letters'.length) : base
  const without = plain + pencil
  const withLetters = `${plain}-letters${pencil}`
  if (!ids.includes(without) || !ids.includes(withLetters)) return undefined
  return { letters, without, with: withLetters }
}

/**
 * An icon that comes in two versions, with the charge signs on its ions and
 * without ("…-unsigned…": the ion channels). The "-unsigned" part sits inside
 * the id, before the style word. Undefined for an icon with no such pair.
 */
export function signVersions(iconId: string, ids: readonly string[] = allLibraryIcons.map((icon) => icon.id)): { signs: boolean; with: string; without: string } | undefined {
  const pencil = PENCIL_SUFFIX.exec(iconId)?.[0] ?? ''
  const base = iconId.slice(0, iconId.length - pencil.length)
  const unsigned = /-unsigned(?=-|$)/.test(base)
  if (unsigned) {
    const withSigns = base.replace(/-unsigned(?=-|$)/, '') + pencil
    return ids.includes(withSigns) && ids.includes(iconId) ? { signs: false, with: withSigns, without: iconId } : undefined
  }
  const withSigns = iconId
  const stops = [...base.matchAll(/-/g)].map((m) => m.index).concat(base.length)
  const without = stops.map((at) => `${base.slice(0, at)}-unsigned${base.slice(at)}${pencil}`).find((id) => ids.includes(id))
  return without && ids.includes(withSigns) ? { signs: true, with: withSigns, without } : undefined
}

export function inStyle(icons: readonly LibraryIcon[], style: IconStyle, find: (id: string) => LibraryIcon | undefined = iconById): LibraryIcon[] {
  const seen = new Set<string>()
  return icons.flatMap((icon) => {
    const version = find(styleVersion(icon.id, style, (id) => find(id) !== undefined) ?? icon.id)
    const shown = version ?? icon
    if (seen.has(shown.id)) return []
    seen.add(shown.id)
    return [shown]
  })
}

export const needsLightBacking = (icon: Pick<LibraryIcon, 'category'> & { id?: string }) =>
  icon.category === 'small molecules' || (icon.id !== undefined && styleOf(icon.id) !== 'clean')

const painted =(paint: unknown): paint is string => typeof paint === 'string' && paint !== '' && paint !== 'none' && paint !== 'transparent'

export const ICON_DRAG_TYPE = 'application/x-biofigure-icon'

export function recolorPart(part: { fill?: unknown; stroke?: unknown }, color: string, from?: string): { fill?: string; stroke?: string } {
  const paint = (old: string) => (from ? tintColor(old, from, color) : color)
  return { ...(painted(part.fill) && { fill: paint(part.fill) }), ...(painted(part.stroke) && { stroke: paint(part.stroke) }) }
}

type Rgba = { r: number; g: number; b: number; a: number }
type Hsl = { h: number; s: number; l: number }

function readColor(color: string): Rgba | undefined {
  const text = color.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text)?.[1]
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
    const at = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255
    return { r: at(0), g: at(2), b: at(4), a: 1 }
  }
  const rgb = /^rgba?\(([^)]*)\)$/.exec(text)?.[1]?.split(/[\s,/]+/).filter(Boolean).map(Number)
  if (!rgb || rgb.length < 3 || rgb.some((n) => !Number.isFinite(n))) return undefined
  const [r = 0, g = 0, b = 0, a = 1] = rgb
  return { r: r / 255, g: g / 255, b: b / 255, a }
}

function toHsl({ r, g, b }: Rgba): Hsl {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h / 6, s, l }
}

function fromHsl({ h, s, l }: Hsl, a: number): string {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const channel = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t
    const v = u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p
    return Math.round(v * 255)
  }
  const [r, g, b] = s === 0 ? [l, l, l].map((v) => Math.round(v * 255)) : [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)]
  const hex = `#${[r, g, b].map((v) => (v ?? 0).toString(16).padStart(2, '0')).join('')}`
  return a < 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : hex
}

export function tintColor(color: string, from: string, to: string): string {
  const own = readColor(color)
  const base = readColor(from)
  const target = readColor(to)
  if (!own || !base || !target) return color
  const { l } = toHsl(own)
  const b = toHsl(base).l
  const t = toHsl(target)
  const lightness = l <= b ? t.l - (b - l) * Math.min(1, b === 0 ? 1 : t.l / b) : t.l + (l - b) * Math.min(1, b === 1 ? 1 : (1 - t.l) / (1 - b))
  return fromHsl({ h: t.h, s: t.s, l: lightness }, own.a)
}

export function mainColor(colors: readonly string[]): string | undefined {
  const readable = colors.flatMap((color) => {
    const rgba = readColor(color)
    return rgba ? [{ color, l: toHsl(rgba).l }] : []
  })
  readable.sort((a, b) => a.l - b.l)
  return readable[Math.floor((readable.length - 1) / 2)]?.color
}

const SCRIBBLE_OUTLINE = { r: 38, g: 38, b: 40 }

export function keepsColor(color: string, iconId: string | undefined): boolean {
  const style = iconId ? styleOf(iconId) : 'clean'
  const c = style === 'clean' ? undefined : readColor(color)
  if (!c) return false
  if (c.r > 0.97 && c.g > 0.97 && c.b > 0.97) return true
  const near = (value: number, target: number) => Math.abs(value * 255 - target) < 1.5
  return style === 'scribble' && near(c.r, SCRIBBLE_OUTLINE.r) && near(c.g, SCRIBBLE_OUTLINE.g) && near(c.b, SCRIBBLE_OUTLINE.b)
}

export const isOnePencilColor = (iconId: string | undefined) => iconId !== undefined && ['graphite', 'shaded'].includes(styleOf(iconId))

const isWhite = (color: string) => {
  const c = readColor(color)
  return c !== undefined && c.r > 0.97 && c.g > 0.97 && c.b > 0.97
}

/**
 * An icon's main color (see mainColor), leaving out the colors a pencil
 * drawing keeps. A molecule counts each of its shades once and not its white:
 * its version with element letters has many more outlines and white parts, and
 * both versions must agree, so a picked color looks the same on both.
 */
export function iconMainColor(colors: readonly string[], iconId: string | undefined): string | undefined {
  const own = colors.filter((color) => !keepsColor(color, iconId))
  if (!iconId?.startsWith('small-molecules/')) return mainColor(own)
  const shades = [...new Set(own.map((color) => color.toLowerCase()))].filter((color) => !isWhite(color))
  return mainColor(shades.length > 0 ? shades : own)
}

export type ColorMode = 'rgb' | 'gray'

export function modeColor(color: string, mode: ColorMode): string {
  if (mode === 'rgb') return color
  const own = readColor(color)
  if (!own) return color
  return fromHsl({ h: 0, s: 0, l: 0.299 * own.r + 0.587 * own.g + 0.114 * own.b }, own.a)
}
