// Folders and files whose interface text is in the `properties` translation file(s); text typed straight into their JSX is an error (see eslint.config.js).
// Only the agent working on this area edits this file. Paths are from the repository root; globs are fine.
const S = 'apps/editor/src/screen/'
export default [
  `${S}*Properties.tsx`,
  `${S}PropertiesPanel.tsx`,
  `${S}properties-pane.tsx`,
  `${S}fields.tsx`,
  `${S}mobile-props.ts`,
  `${S}*-cards.tsx`,
  `${S}*-actions.ts`,
  `${S}*-icons.tsx`,
  `${S}frame-pictures.tsx`,
  `${S}panel-pictures.tsx`,
]
