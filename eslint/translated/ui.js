// Folders and files whose interface text is in the `ui` translation file(s); text typed straight into their JSX is an error (see eslint.config.js).
// Only the agent working on this area edits this file. Paths are from the repository root; globs are fine.
const PUBLIC = [
  'app-sidebar', 'arrows-panel', 'banner', 'button', 'callout', 'card-preview', 'chart-text-field', 'choice-pills',
  'collection-row', 'color-input', 'color-scale-picker', 'dialog', 'draw-tile', 'graph-panel', 'icon-button',
  'icon-tile', 'language-menu', 'layers-panel', 'menu', 'mobile-editor', 'option-cards', 'page-size-icon', 'page-size-menu', 'panel',
  'paper-preview', 'popover', 'quick-actions', 'reference-lines', 'search-field', 'segmented-toggle', 'select',
  'shapes-panel', 'skeleton', 'slide-strip', 'slider', 'sync-status', 'table-panel', 'tabs', 'template-cards',
  'text-area', 'text-controls', 'text-field', 'text-fit-cards', 'toast', 'toggle', 'tool-rail', 'toolbar', 'tooltip', 'uploads-panel',
]
export default PUBLIC.map((d) => `packages/ui/src/components/${d}/**/*.{ts,tsx}`)
