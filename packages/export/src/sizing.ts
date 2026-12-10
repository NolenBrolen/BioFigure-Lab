/** Resolutions offered for PNG export, in dots (pixels) per inch. */
export const PNG_DPIS = [300, 600, 1200] as const
export type PngDpi = (typeof PNG_DPIS)[number]

export const MM_PER_INCH = 25.4

/** How many pixels a length in mm becomes at a resolution, rounded to whole pixels. */
export const mmToPixels = (mm: number, dpi: number) => Math.max(1, Math.round((mm / MM_PER_INCH) * dpi))

/** The PNG's size in pixels for a page in mm, e.g. 174 × 120 mm at 300 dpi is 2055 × 1417 px. */
export function pngSize(pageMm: { width: number; height: number }, dpi: number): { width: number; height: number } {
  return { width: mmToPixels(pageMm.width, dpi), height: mmToPixels(pageMm.height, dpi) }
}

/*
 * The biggest picture a browser can draw in one go (a canvas): Chrome, Edge and
 * desktop Safari stop at 16384 × 16384 pixels in all (measured in Chromium,
 * BIO-158). Some phones stop sooner; there the export still says it failed.
 */
export const MAX_PNG_PIXELS = 16384 * 16384

/** Whether a PNG of this page at this resolution is small enough to draw. */
export function pngFits(pageMm: { width: number; height: number }, dpi: number): boolean {
  const { width, height } = pngSize(pageMm, dpi)
  return width * height <= MAX_PNG_PIXELS
}

/** The resolution to export at: the one wanted, or the highest below it that this page size allows. */
export function usableDpi(pageMm: { width: number; height: number }, wanted: PngDpi): PngDpi {
  return PNG_DPIS.findLast((dpi) => dpi <= wanted && pngFits(pageMm, dpi)) ?? PNG_DPIS[0]
}
