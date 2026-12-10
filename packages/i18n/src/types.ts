import type { resources } from './resources'

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'editor'
  }
  interface ResourceNamespaceMap {
    editor: (typeof resources)['en']['editor']
    properties: (typeof resources)['en']['properties']
    canvas: (typeof resources)['en']['canvas']
    ui: (typeof resources)['en']['ui']
    language: (typeof resources)['en']['language']
    uploads: (typeof resources)['en']['uploads']
  }
}
