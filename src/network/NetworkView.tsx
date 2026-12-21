import { useState } from "react";
import { endpoints, equipment, facilities, layout, lines, operational, position, summary, transformers, type Mode } from "./model";
import "./network.css";

type Level = "overview" | "network" | "detail";
const textPosition = { open: "разомкнут", closed: "замкнут", unknown: "неизвестно" };
const color = (voltage: number) => voltage === 6 ? "#006600" : voltage === 10 ? "#6600cc" : "#7f7f7f";
const paths: Record<string, string> = {
  l1: "M 120 105 V 165 H 220 V 215",
  l2: "M 140 105 V 145 H 260 V 215",
  l3: "M 220 265 V 330 H 120 V 375",
  l4: "M 720 105 V 160 H 620 V 215",
  tie: "M 290 240 H 580",
  l6: "M 740 105 V 375",
};

function NetworkView() {
  const [level, setLevel] = useState<Level>("overview");
  const [mode, setMode] = useState<Mode>("normal");
  const [selectedLine, setSelectedLine] = useState<string | null>(null);
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [voltage, setVoltage] = useState("all");
  const [zoom, setZoom] = useState(1);
  const [detailReturn, setDetailReturn] = useState<Level>("network");
  const selected = lines.find((line) => line.id === selectedLine);
  const detail = facilities.find((item) => item.id === selectedFacility && item.detail);
  const totals = summary();
  const visible = facilities.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase()) &&
    (voltage === "all" || item.voltages.includes(Number(voltage) as 6 | 10 | 0.4)));
  const visibleIds = new Set(visible.map((item) => item.id));
  const goDetail = (id: string) => {
    setSelectedFacility(id);
    if (facilities.find((item) => item.id === id)?.detail) {
      setDetailReturn(level);
      setLevel("detail");
    }
  };
  const chooseEndpoint = (id: string) => {
    const port = endpoints.find((item) => item.id === id);
    if (port) goDetail(port.facilityId);
  };

  return <section className="network-prototype">
    <h2>Синтетическая сеть — прототип просмотра</h2>
    <p>Учебные данные, не для оперативных переключений. Структура и путь по линиям не подтверждают наличие напряжения.</p>
    <div className="network-controls">
      <div role="group" aria-label="Режим схемы">
        <button aria-pressed={mode === "normal"} onClick={() => setMode("normal")}>Нормальная</button>
        <button aria-pressed={mode === "operational"} onClick={() => setMode("operational")}>Оперативная</button>
      </div>
      <button onClick={() => setLevel("overview")} aria-pressed={level === "overview"}>Обзор</button>
      <button onClick={() => setLevel("network")} aria-pressed={level === "network"}>Участок 6/10 кВ</button>
      {level === "detail" && <button onClick={() => setLevel(detailReturn)}>Назад к {detailReturn === "network" ? "участку" : "обзору"}</button>}
      {level === "network" && <button onClick={() => setLevel("overview")}>Назад к обзору</button>}
    </div>
    <p>{mode === "normal" ? "Нормальные положения — синтетический черновик, не утверждён." :
      `Подтверждённых отклонений: ${totals.deviations}; неизвестно: ${totals.unknown}. Данные не являются единым оперативным снимком.`}</p>
    <div className="network-controls">
      <label>Поиск объекта <input value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <label>Класс <select value={voltage} onChange={(event) => setVoltage(event.target.value)}>
        <option value="all">Все</option><option value="6">6 кВ</option><option value="10">10 кВ</option><option value="0.4">0,4 кВ</option>
      </select></label>
      <button onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}>−</button>
      <span aria-label="Масштаб">{Math.round(zoom * 100)}%</span>
      <button onClick={() => setZoom((value) => Math.min(2, value + 0.25))}>+</button>
      <button onClick={() => setZoom(1)}>Вся схема</button>
    </div>
    {level !== "detail" ? <>
      <p>{level === "overview" ? "Условные блоки; группировка не означает фактическое питание. Выберите объект для перехода к участку." : "Выберите линию или объект. Пересечение линий не является соединением."}</p>
      <div className="network-scroll">
        <svg role="img" aria-label={level === "overview" ? "Структурный обзор" : "Межобъектная схема"} viewBox="0 0 840 470" style={{ width: `${Math.round(100 * zoom)}%` }}>
          {level === "network" && lines.map((line) => {
            const ports = line.ends.map((id) => endpoints.find((port) => port.id === id)!);
            if (!ports.every((port) => visibleIds.has(port.facilityId)) || (voltage !== "all" && Number(voltage) !== line.voltage)) return null;
            return <g key={line.id} role="button" tabIndex={0} aria-label={`${line.name}, ${line.voltage} кВ`} onClick={() => setSelectedLine(line.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedLine(line.id); }}>
              <path d={paths[line.id]} fill="none" stroke="transparent" strokeWidth="18" />
              <path d={paths[line.id]} fill="none" stroke={color(line.voltage)} strokeWidth={selectedLine === line.id ? 6 : 3} strokeDasharray={line.id === "tie" ? "8 4" : undefined} />
            </g>;
          })}
          {visible.map((item) => <g key={item.id} role="button" tabIndex={0} aria-label={`${item.name}: ${level === "overview" ? "открыть участок" : "выбрать объект"}`}
            onClick={() => { setSelectedFacility(item.id); if (level === "overview") setLevel("network"); else goDetail(item.id); }}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { setSelectedFacility(item.id); if (level === "overview") setLevel("network"); else goDetail(item.id); } }}>
            <rect x={layout[item.id].x - 55} y={layout[item.id].y - 25} width="110" height="50" rx="4" fill="white" stroke={selectedFacility === item.id ? "#2563eb" : "#334155"} strokeWidth="2" />
            <text x={layout[item.id].x} y={layout[item.id].y - 3} textAnchor="middle">{item.name.split(" 110")[0]}</text>
            <text x={layout[item.id].x} y={layout[item.id].y + 15} textAnchor="middle">{item.voltages.join(" / ")} кВ</text>
          </g>)}
        </svg>
      </div>
      {level === "network" && <div className="network-selection">
        <h3>Линии и концы</h3>
        <p>Выберите линию на схеме или в списке: параллельные линии имеют разные ID.</p>
        {lines.filter((line) => line.ends.every((id) => visibleIds.has(endpoints.find((port) => port.id === id)!.facilityId)) && (voltage === "all" || line.voltage === Number(voltage))).map((line) =>
          <button key={line.id} aria-pressed={selectedLine === line.id} onClick={() => setSelectedLine(line.id)}>{line.name} ({line.id})</button>)}
        {selected && <div><h4>{selected.name} · {selected.id} · {selected.voltage} кВ</h4>
          {selected.ends.map((id) => {
            const port = endpoints.find((item) => item.id === id)!;
            const facility = facilities.find((item) => item.id === port.facilityId)!;
            return <p key={id}><button onClick={() => chooseEndpoint(id)}>{facility.name} — {port.name} ({id})</button>
              {port.equipmentId && <> — {textPosition[position(port.facilityId, port.equipmentId, mode)]}
                {mode === "operational" && operational[`${port.facilityId}/${port.equipmentId}`]?.quality === "confirmed" &&
                  ` · ${operational[`${port.facilityId}/${port.equipmentId}`].source}, ${operational[`${port.facilityId}/${port.equipmentId}`].observedAt}`}</>}
              {!facility.detail && " · детальный лист отсутствует"}</p>;
          })}
        </div>}
      </div>}
    </> : detail && <>
      <h3>Лист {detail.name} · синтетический черновик</h3>
      <p>Условная иллюстрация, не документ для выдачи по ГОСТ. Аппараты показаны условными блоками; положение указано текстом. Положения не подтверждают наличие напряжения.</p>
      <div className="network-scroll">
        <svg role="img" aria-label="Учебный лист РТП-1" viewBox="0 0 840 420" style={{ width: `${Math.round(100 * zoom)}%` }}>
          <rect x="100" y="95" width="600" height="8" fill="#6600cc" />
          <text x="100" y="80">Секция 10 кВ</text>
          <path d="M 400 103 V 170" stroke="#6600cc" fill="none" strokeWidth="2" />
          <circle cx="400" cy="195" r="25" fill="none" stroke="#6600cc" strokeWidth="2" />
          <circle cx="400" cy="225" r="25" fill="none" stroke="#7f7f7f" strokeWidth="2" />
          <path d="M 400 250 V 310" stroke="#7f7f7f" fill="none" strokeWidth="2" />
          <rect x="250" y="310" width="300" height="8" fill="#7f7f7f" />
          <text x="440" y="215">{transformers[0].name} · {transformers[0].powerKva} кВА</text><text x="560" y="320">Секция 0,4 кВ</text>
          {equipment.map((item, index) => <g key={item.id}>
            <path d={`M ${180 + index * 90} 103 V 155`} stroke="#6600cc" strokeWidth="2" />
            <rect x={170 + index * 90} y="155" width="20" height="20" fill="white" stroke="#6600cc" strokeWidth="2" />
            <text x={125 + index * 220} y={215 + index * 25}>{item.name}: {textPosition[position(item.facilityId, item.id, mode)]}</text>
          </g>)}
        </svg>
      </div>
      <h4>Внешние присоединения</h4>
      {endpoints.filter((port) => port.facilityId === detail.id).map((port) => {
        const line = lines.find((item) => item.ends.includes(port.id));
        return line && <p key={port.id}><button onClick={() => { setSelectedLine(line.id); setLevel("network"); }}>{port.name} ({port.id}) → {line.name} ({line.id})</button></p>;
      })}
    </>}
  </section>;
}

export default NetworkView;
