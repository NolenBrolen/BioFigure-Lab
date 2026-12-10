/*
 * Moments in the app that other scripts on the page may listen for, as a
 * window event: `addEventListener('biofigurelab:app-event', (e) => e.detail)`.
 * The app itself only announces them; it sends nothing anywhere.
 */
export type AppEvent =
  | { name: 'figure_created'; value: 'blank' | 'template' }
  | { name: 'figure_opened' | 'item_added' }
  | { name: 'export'; value: 'png' | 'svg' | 'pdf' }
  | { name: 'tool'; value: string }
  /** A figure was started from a template. Value: the template's id. */
  | { name: 'template_used'; value: string }
  /** A block was put on the page from the Blocks tool. Value: the card's id, or `saved` for one of the user's own saved blocks. */
  | { name: 'block_used'; value: string }
  /** A library icon was put on a figure (from the panel, by dragging, or "Use in editor" on the website). Value: the icon's file name (iconFileName). */
  | { name: 'icon_used'; value: string }
  /** What was typed in an icon search field (the library panel, the legend's icon picker) and whether any icon was found. Sent on every change; the stats script waits for it to settle. */
  | { name: 'icon_search'; value: string; found: boolean }

export const APP_EVENT = 'biofigurelab:app-event'

export function emitAppEvent(event: AppEvent): void {
  window.dispatchEvent(new CustomEvent<AppEvent>(APP_EVENT, { detail: event }))
}
