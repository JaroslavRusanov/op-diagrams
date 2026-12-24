import 'i18next'
import type app from './locales/ru/app.json'
import type common from './locales/ru/common.json'
import type editor from './locales/ru/editor.json'
import type errors from './locales/ru/errors.json'
import type network from './locales/ru/network.json'
import type palette from './locales/ru/palette.json'
import type preview from './locales/ru/preview.json'
import type roles from './locales/ru/roles.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: {
      app: typeof app
      common: typeof common
      editor: typeof editor
      errors: typeof errors
      network: typeof network
      palette: typeof palette
      preview: typeof preview
      roles: typeof roles
    }
  }
}
