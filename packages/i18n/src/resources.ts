import deCanvas from '../locales/de/canvas.json'
import deEditor from '../locales/de/editor.json'
import deLanguage from '../locales/de/language.json'
import deProperties from '../locales/de/properties.json'
import deUi from '../locales/de/ui.json'
import deUploads from '../locales/de/uploads.json'
import canvas from '../locales/en/canvas.json'
import editor from '../locales/en/editor.json'
import language from '../locales/en/language.json'
import properties from '../locales/en/properties.json'
import ui from '../locales/en/ui.json'
import uploads from '../locales/en/uploads.json'
import esCanvas from '../locales/es/canvas.json'
import esEditor from '../locales/es/editor.json'
import esLanguage from '../locales/es/language.json'
import esProperties from '../locales/es/properties.json'
import esUi from '../locales/es/ui.json'
import esUploads from '../locales/es/uploads.json'
import frCanvas from '../locales/fr/canvas.json'
import frEditor from '../locales/fr/editor.json'
import frLanguage from '../locales/fr/language.json'
import frProperties from '../locales/fr/properties.json'
import frUi from '../locales/fr/ui.json'
import frUploads from '../locales/fr/uploads.json'
import ptCanvas from '../locales/pt/canvas.json'
import ptEditor from '../locales/pt/editor.json'
import ptLanguage from '../locales/pt/language.json'
import ptProperties from '../locales/pt/properties.json'
import ptUi from '../locales/pt/ui.json'
import ptUploads from '../locales/pt/uploads.json'
import ruCanvas from '../locales/ru/canvas.json'
import ruEditor from '../locales/ru/editor.json'
import ruLanguage from '../locales/ru/language.json'
import ruProperties from '../locales/ru/properties.json'
import ruUi from '../locales/ru/ui.json'
import ruUploads from '../locales/ru/uploads.json'
import ukCanvas from '../locales/uk/canvas.json'
import ukEditor from '../locales/uk/editor.json'
import ukLanguage from '../locales/uk/language.json'
import ukProperties from '../locales/uk/properties.json'
import ukUi from '../locales/uk/ui.json'
import ukUploads from '../locales/uk/uploads.json'

export const resources = {
  en: { editor, properties, canvas, ui, language, uploads },
  de: { editor: deEditor, properties: deProperties, canvas: deCanvas, ui: deUi, language: deLanguage, uploads: deUploads },
  es: { editor: esEditor, properties: esProperties, canvas: esCanvas, ui: esUi, language: esLanguage, uploads: esUploads },
  fr: { editor: frEditor, properties: frProperties, canvas: frCanvas, ui: frUi, language: frLanguage, uploads: frUploads },
  pt: { editor: ptEditor, properties: ptProperties, canvas: ptCanvas, ui: ptUi, language: ptLanguage, uploads: ptUploads },
  ru: { editor: ruEditor, properties: ruProperties, canvas: ruCanvas, ui: ruUi, language: ruLanguage, uploads: ruUploads },
  uk: { editor: ukEditor, properties: ukProperties, canvas: ukCanvas, ui: ukUi, language: ukLanguage, uploads: ukUploads },
} as const
