import { useState } from 'react'
import { ROLES } from '../roles'
import { useCan, useRole } from '../store'
import DevicePanel from './DevicePanel'
import OperationalScheme from './OperationalScheme'
import './operational.css'

export default function OperationalSchemeTab() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const role = useRole()
  const canToggle = useCan('toggleDevice')
  const roleInfo = ROLES.find((item) => item.id === role) ?? ROLES[ROLES.length - 1]

  return (
    <div className="scheme-tab">
      <div className="mode-hint">
        <strong>{roleInfo.title}.</strong> {roleInfo.description}.
        {canToggle
          ? ' Двойной клик по аппарату переключает положение, клик — выбирает его.'
          : ' Режим только просмотра.'}
      </div>

      <div className="scheme-layout">
        <div className="scheme-canvas">
          <OperationalScheme
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id || null)}
          />
        </div>
        <DevicePanel selectedId={selectedId} />
      </div>

    </div>
  )
}
