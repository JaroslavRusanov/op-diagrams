import { useEffect, useRef, useState } from 'react'
import type Konva from 'konva'
import { Group, Layer, Stage, Transformer } from 'react-konva'
import { DeviceShape } from './devices'
import type {
  BreakerDevice,
  BusbarDevice,
  Device,
  DeviceKind,
  SwitchDevice,
} from './types'
import './App.css'

const STAGE_WIDTH = 900
const STAGE_HEIGHT = 600

const createId = () => crypto.randomUUID()

function createDevice(kind: DeviceKind, x: number, y: number): Device {
  switch (kind) {
    case 'busbar':
      return {
        id: createId(),
        kind,
        x,
        y,
        width: 260,
        height: 16,
        orientation: 'horizontal',
      } satisfies BusbarDevice
    case 'switch':
      return {
        id: createId(),
        kind,
        x,
        y,
        width: 54,
        height: 34,
        open: true,
      } satisfies SwitchDevice
    case 'breaker':
      return {
        id: createId(),
        kind,
        x,
        y,
        width: 64,
        height: 96,
        open: true,
        breakerType: 'vacuum',
      } satisfies BreakerDevice
  }
}

const initialDevices: Device[] = [
  createDevice('busbar', 80, 140),
  createDevice('switch', 150, 200),
  createDevice('breaker', 300, 260),
  createDevice('busbar', 80, 380),
]

const kindLabel: Record<DeviceKind, string> = {
  busbar: 'Шина',
  switch: 'Выключатель',
  breaker: 'Автомат',
}

function App() {
  const [devices, setDevices] = useState<Device[]>(initialDevices)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const trRef = useRef<Konva.Transformer>(null)
  const nodeRefs = useRef<Record<string, Konva.Group>>({})

  // Привязка Transformer к выделенному узлу
  useEffect(() => {
    const tr = trRef.current
    if (!tr) return
    const node = selectedId ? nodeRefs.current[selectedId] : null
    tr.nodes(node ? [node] : [])
    tr.getLayer()?.batchDraw()
  }, [selectedId, devices])

  const updateDevice = (id: string, patch: Partial<Device>) => {
    setDevices((prev) =>
      prev.map((d) => (d.id === id ? ({ ...d, ...patch } as Device) : d)),
    )
  }

  const addDevice = (kind: DeviceKind) => {
    const offset = devices.length % 6
    const device = createDevice(kind, 120 + offset * 40, 100 + offset * 30)
    setDevices((prev) => [...prev, device])
    setSelectedId(device.id)
  }

  const duplicateDevice = (id: string) => {
    const source = devices.find((d) => d.id === id)
    if (!source) return
    const copy = { ...source, id: createId(), x: source.x + 24, y: source.y + 24 }
    setDevices((prev) => [...prev, copy])
    setSelectedId(copy.id)
  }

  const toggleDevice = (id: string) => {
    setDevices((prev) =>
      prev.map((d) =>
        d.id === id && (d.kind === 'switch' || d.kind === 'breaker')
          ? { ...d, open: !d.open }
          : d,
      ),
    )
  }

  const removeDevice = (id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id))
    setSelectedId(null)
  }

  const selected = devices.find((d) => d.id === selectedId) ?? null

  return (
    <div className="app">
      <header>
        <h1>Оперативные схемы электроустановок</h1>
        <p>Мнемонические схемы с действительным положением коммутационных аппаратов</p>
      </header>

      <div className="palette">
        {(Object.keys(kindLabel) as DeviceKind[]).map((kind) => (
          <button key={kind} type="button" onClick={() => addDevice(kind)}>
            + {kindLabel[kind]}
          </button>
        ))}
      </div>

      <div className="canvas-container">
        <Stage
          width={STAGE_WIDTH}
          height={STAGE_HEIGHT}
          onClick={() => setSelectedId(null)}
        >
          <Layer>
            {devices.map((device) => (
              <Group
                key={device.id}
                x={device.x}
                y={device.y}
                draggable
                ref={(node) => {
                  if (node) nodeRefs.current[device.id] = node
                  else delete nodeRefs.current[device.id]
                }}
                onClick={(e) => {
                  e.cancelBubble = true
                  setSelectedId(device.id)
                }}
                onTap={(e) => {
                  e.cancelBubble = true
                  setSelectedId(device.id)
                }}
                onDragMove={() => trRef.current?.forceUpdate()}
                onDragEnd={(e) => {
                  updateDevice(device.id, {
                    x: e.target.x(),
                    y: e.target.y(),
                  })
                }}
              >
                <DeviceShape device={device} />
              </Group>
            ))}

            <Transformer
              ref={trRef}
              rotateEnabled={false}
              borderStroke="#2563eb"
              borderDash={[4, 4]}
              anchorStroke="#2563eb"
              anchorFill="#ffffff"
              anchorSize={8}
              boundBoxFunc={(oldBox, newBox) =>
                newBox.width < 20 || newBox.height < 12 ? oldBox : newBox
              }
            />
          </Layer>
        </Stage>
      </div>

      <div className="statusbar">
        {selected ? (
          <>
            <span className="badge">{kindLabel[selected.kind]}</span>
            <span>
              Позиция: ({Math.round(selected.x)}, {Math.round(selected.y)})
            </span>
            {(selected.kind === 'switch' || selected.kind === 'breaker') && (
              <span>
                Состояние: {selected.open ? 'разомкнут' : 'замкнут'}
              </span>
            )}
          </>
        ) : (
          <span>Выберите устройство на схеме</span>
        )}
      </div>

      {selected && (
        <div className="toolbar">
          {(selected.kind === 'switch' || selected.kind === 'breaker') && (
            <button type="button" onClick={() => toggleDevice(selected.id)}>
              {selected.open ? 'Замкнуть' : 'Разомкнуть'}
            </button>
          )}
          <button type="button" onClick={() => duplicateDevice(selected.id)}>
            Дублировать
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => removeDevice(selected.id)}
          >
            Удалить
          </button>
        </div>
      )}
    </div>
  )
}

export default App
