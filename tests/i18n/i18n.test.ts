import { describe, expect, it } from 'vitest'
import i18n, { resources } from '../../src/i18n/index'
import { deviceLabels } from '../../src/editor/deviceLabels'
import { symbols } from '../../src/fragment/symbolCatalog'
import { emptyDocument, parseDocument } from '../../src/editor/model'
import { applyDeviceProperties } from '../../src/editor/properties'
import { connectionIssue } from '../../src/editor/connectionTarget'

function leaves(value: unknown, prefix = ''): [string, string][] {
  if (typeof value === 'string') return [[prefix, value]]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key))
}

describe('i18n resources', () => {
  it('keeps Russian-only configuration and non-empty resource values', () => {
    expect(i18n.language).toBe('ru')
    expect(i18n.languages).toEqual(['ru'])
    expect(i18n.options.fallbackLng).toEqual(['ru'])
    expect(i18n.options.supportedLngs).toContain('ru')
    expect(i18n.t('app:pageTitle')).toBe('Оперативные схемы электроустановок')
    const namespaces = ['common', 'app', 'editor', 'preview', 'network', 'palette', 'roles', 'errors'] as const
    for (const namespace of namespaces) {
      const entries = leaves(resources.ru[namespace])
      expect(entries.length, namespace).toBeGreaterThan(0)
      for (const [key, value] of entries) expect(value.trim(), `${namespace}:${key}`).not.toBe('')
    }
  })

  it('resolves device labels and symbol catalog names through palette resources', () => {
    for (const [kind, key] of Object.entries(deviceLabels)) {
      expect(key.startsWith('devices.'), kind).toBe(true)
      expect(i18n.exists(`palette:${key}`), kind).toBe(true)
      expect(i18n.t(`palette:${key}`), kind).not.toBe(key)
    }
    for (const { nameKey } of symbols) {
      expect(i18n.exists(`palette:${nameKey}`), nameKey).toBe(true)
      expect(i18n.t(`palette:${nameKey}`), nameKey).not.toBe(nameKey)
    }
  })

  it('gets domain errors from localized resources', () => {
    expect(emptyDocument().name).toBe(i18n.t('common:document.defaultName'))
    expect(() => parseDocument({})).toThrow(i18n.t('errors:model.invalidDocument'))
    const breaker = {
      id: 'b', name: '', kind: 'breaker' as const, voltageKv: 10 as const,
      position: { x: 0, y: 0 }, normalPosition: 'open' as const,
    }
    expect(() => applyDeviceProperties(breaker, { name: 'x'.repeat(201), normalPosition: 'open' }))
      .toThrow(i18n.t('errors:properties.nameTooLong'))
    expect(() => applyDeviceProperties(breaker, { name: '', normalPosition: 'invalid' }))
      .toThrow(i18n.t('errors:properties.normalPositionInvalid'))
    const doc = { ...emptyDocument(), devices: [breaker, { ...breaker, id: 'c', voltageKv: 6 as const }] }
    expect(connectionIssue(doc, { deviceId: 'b', portId: 'bottom' }, { deviceId: 'c', portId: 'bottom' }))
      .toBe(i18n.t('errors:connection.voltageMismatch'))
  })
})
