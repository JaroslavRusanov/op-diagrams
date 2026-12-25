import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../i18n/format'
import type { Camera, Size } from './camera'
import { deviceLabels } from './deviceLabels'
import { GRID } from './glyphGeometry'
import { isSwitch, removeConnections, type Device, type Document } from './model'
import { applyDeviceProperties, updateDeviceProperties } from './properties'
import { voltages } from './voltage'

type Props = {
  selected: Device
  camera: Camera
  size: Size
  setDoc: (update: (previous: Document) => Document) => void
  patchDevice: (id: string, update: (device: Device) => Device) => void
  onDelete: () => void
  onClose: () => void
  setError: (message: string) => void
}

export function DeviceProperties({ selected, camera, size, setDoc, patchDevice, onDelete, onClose, setError }: Props) {
  const { t } = useTranslation('editor')
  const { t: tPalette } = useTranslation('palette')
  const { t: tCommon } = useTranslation('common')
  const toolbarRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !toolbarRef.current?.contains(event.target)) onClose()
    }
    document.addEventListener('pointerdown', closeOutside, true)
    return () => document.removeEventListener('pointerdown', closeOutside, true)
  }, [onClose])

  return <div ref={toolbarRef} className="toolbar editor-floating-toolbar" style={{
    left: Math.max(0, Math.min(size.width - 270, (selected.position.x * GRID - camera.x +
      (selected.kind === 'busbar' ? selected.length * GRID : selected.kind === 'transformer' ? 50 : 25)) * camera.zoom + 12)),
    top: Math.max(0, Math.min(size.height - 260, (selected.position.y * GRID - camera.y) * camera.zoom - 12)),
  }}><form className="editor-properties" aria-label={t('properties.formLabel')}
    key={JSON.stringify([selected.id, selected.name, selected.kind === 'transformer' ? [selected.powerKva, selected.voltageKv, selected.secondaryVoltageKv] : null, isSwitch(selected) ? selected.normalPosition : null, selected.kind === 'lineTermination' ? selected.lineType : null])}
    onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      try {
        const next = applyDeviceProperties(selected, {
          name: String(data.get('name') ?? ''),
          normalPosition: String(data.get('normalPosition') ?? ''),
          powerKva: String(data.get('powerKva') ?? ''),
          lineType: String(data.get('lineType') ?? ''),
          ...(selected.kind === 'transformer' ? {
            voltageKv: String(data.get('voltageKv') ?? ''),
            secondaryVoltageKv: String(data.get('secondaryVoltageKv') ?? ''),
          } : {}),
        })
        setDoc(previous => updateDeviceProperties(previous, next))
        setError('')
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : t('properties.error'))
      }
    }}>
      <span className="badge">{tPalette(deviceLabels[selected.kind])}</span>
      <label>{t('properties.nameLabel')} <textarea name="name" rows={2} maxLength={200} defaultValue={selected.name} /></label>
      {selected.kind === 'transformer' && <label>{t('properties.powerKvaLabel', { unit: tCommon('units.kva') })} <input name="powerKva" type="number" min="0" step="any" defaultValue={selected.powerKva ?? ''} /></label>}
      {selected.kind === 'transformer' && <>
        <label>{t('properties.voltageKvLabel', { unit: tCommon('units.kv') })} <select name="voltageKv" defaultValue={selected.voltageKv}>
          {voltages.map(value => <option key={value} value={value}>{formatNumber(value)}</option>)}
        </select></label>
        <label>{t('properties.secondaryVoltageKvLabel', { unit: tCommon('units.kv') })} <select name="secondaryVoltageKv" defaultValue={selected.secondaryVoltageKv ?? 0.4}>
          {voltages.map(value => <option key={value} value={value}>{formatNumber(value)}</option>)}
        </select></label>
      </>}
      {selected.kind === 'lineTermination' && <label>{t('properties.lineTypeLabel')} <select name="lineType" defaultValue={selected.lineType}>
        <option value="cable">{t('properties.lineType.cable')}</option>
        <option value="overhead">{t('properties.lineType.overhead')}</option>
      </select></label>}
      {isSwitch(selected) && <label>{t('properties.normalPositionLabel')} <select name="normalPosition" defaultValue={selected.normalPosition}>
        <option value="open">{t('properties.normalPosition.open')}</option>
        <option value="closed" disabled={selected.kind === 'carriage' && selected.carriagePosition !== 'work'}>{t('properties.normalPosition.closed')}</option>
      </select></label>}
      <button type="submit">{t('properties.apply')}</button>
    </form>
    {selected.kind === 'busbar' && <><button type="button" onClick={() => patchDevice(selected.id, d => d.kind === 'busbar' ? { ...d, length: Math.min(200, d.length + 1) } : d)}>{t('properties.extendBus')}</button>
      <button type="button" disabled={selected.length <= 4 || selected.taps.some(tap => tap.offset >= selected.length)} onClick={() => patchDevice(selected.id, d => d.kind === 'busbar' ? { ...d, length: d.length - 1 } : d)}>{t('properties.shortenBus')}</button></>}
    <button type="button" className="danger" onClick={() => {
      if (!window.confirm(t('properties.deleteConfirm'))) return
      setDoc(previous => {
        const next = removeConnections(previous, c => c.from.deviceId === selected.id || c.to.deviceId === selected.id)
        return { ...next, devices: next.devices.filter(d => d.id !== selected.id) }
      })
      onDelete()
    }}>{t('properties.delete')}</button>
  </div>
}
