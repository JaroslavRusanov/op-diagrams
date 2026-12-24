import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import app from './locales/ru/app.json'
import common from './locales/ru/common.json'
import editor from './locales/ru/editor.json'
import errors from './locales/ru/errors.json'
import network from './locales/ru/network.json'
import palette from './locales/ru/palette.json'
import preview from './locales/ru/preview.json'
import roles from './locales/ru/roles.json'

export const resources = {
  ru: { common, app, editor, preview, network, palette, roles, errors },
} as const

void i18n.use(initReactI18next).init({
  lng: 'ru',
  fallbackLng: 'ru',
  supportedLngs: ['ru'],
  defaultNS: 'common',
  ns: ['common', 'app', 'editor', 'preview', 'network', 'palette', 'roles', 'errors'],
  interpolation: { escapeValue: false },
  resources,
})

export default i18n
