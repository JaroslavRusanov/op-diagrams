import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../i18n/format";
import { voltageColors } from "../editor/voltage";
import { equipment, operational, transformers } from "./fixtures/small";
import * as small from "./fixtures/small";
import { largeNetwork } from "./fixtures/large";
import { type Mode, type Network } from "./model";
import { position, summary } from "./state";
import { clampZoom, fitZoom, zoomAround } from "./camera";
import "./network.css";

type Level = "overview" | "network" | "detail";
type PositionText = "open" | "closed" | "unknown";
const smallNetwork: Network = { ...small, width: 840, height: 470 };

function NetworkView() {
  const { t } = useTranslation("network");
  const { t: tCommon } = useTranslation("common");
  const textPosition: Record<PositionText, string> = {
    open: t("states.open"),
    closed: t("states.closed"),
    unknown: t("states.unknown"),
  };
  const [level, setLevel] = useState<Level>("overview");
  const [size, setSize] = useState<"small" | "large">("small");
  const [mode, setMode] = useState<Mode>("normal");
  const [selectedLine, setSelectedLine] = useState<string | null>(null);
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [voltage, setVoltage] = useState("all");
  const [source, setSource] = useState("all");
  const [zoom, setZoom] = useState(1);
  const [detailReturn, setDetailReturn] = useState<Level>("network");
  const viewport = useRef<HTMLDivElement>(null);
  const scroll = useRef({ left: 0, top: 0 });
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const network = size === "large" ? largeNetwork : smallNetwork;
  const { facilities, endpoints, lines, layout, paths } = network;
  const portById = new Map(endpoints.map((port) => [port.id, port]));
  const facilityById = new Map(facilities.map((facility) => [facility.id, facility]));
  useLayoutEffect(() => {
    if (level !== "detail" && viewport.current) {
      const target = pendingScroll.current ?? scroll.current;
      viewport.current.scrollLeft = target.left;
      viewport.current.scrollTop = target.top;
      scroll.current = { left: viewport.current.scrollLeft, top: viewport.current.scrollTop };
      pendingScroll.current = null;
    }
  }, [level, size, zoom]);
  useEffect(() => {
    const element = viewport.current;
    if (!element || level === "detail") return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left - element.clientLeft, y: event.clientY - rect.top - element.clientTop };
      const next = clampZoom(zoom * Math.exp(-event.deltaY * 0.002));
      if (next === zoom) return;
      const target = zoomAround({ x: element.scrollLeft, y: element.scrollTop }, anchor, zoom, next);
      pendingScroll.current = { left: target.x, top: target.y };
      setZoom(next);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [level, zoom]);
  const zoomFromCenter = (next: number) => {
    const element = viewport.current;
    if (!element) return;
    const bounded = clampZoom(next);
    if (bounded === zoom) return;
    const target = zoomAround(
      { x: element.scrollLeft, y: element.scrollTop },
      { x: element.clientWidth / 2, y: element.clientHeight / 2 },
      zoom, bounded,
    );
    pendingScroll.current = { left: target.x, top: target.y };
    setZoom(bounded);
  };
  const fit = () => {
    const element = viewport.current;
    if (!element) return;
    const next = fitZoom({ width: element.clientWidth, height: element.clientHeight }, network);
    pendingScroll.current = { left: 0, top: 0 };
    if (next === zoom) {
      element.scrollTo(0, 0);
      scroll.current = { left: 0, top: 0 };
      pendingScroll.current = null;
    } else setZoom(next);
  };
  const selected = lines.find((line) => line.id === selectedLine);
  const detail = facilities.find((item) => item.id === selectedFacility && item.detail);
  const totals = summary();
  const visible = facilities.filter((item) =>
    (source === "all" || item.source === source) &&
    (voltage === "all" || item.voltages.includes(Number(voltage) as 6 | 10 | 0.4)));
  const visibleIds = new Set(visible.map((item) => item.id));
  const matches = search.trim() ? visible.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())) : [];
  const matchIds = new Set(matches.map((item) => item.id));
  const visibleLines = lines.filter((line) => line.ends.every((id) => visibleIds.has(portById.get(id)!.facilityId)) &&
    (voltage === "all" || line.voltage === Number(voltage)));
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
    <h2>{t("title")}</h2>
    <p>{t("intro")}</p>
    <label>{t("dataset.label")} <select value={size} onChange={(event) => {
      setSize(event.target.value as "small" | "large");
      setSelectedLine(null); setSelectedFacility(null); setLevel("overview");
      setSearch(""); setSource("all"); setVoltage("all"); setZoom(1);
      scroll.current = { left: 0, top: 0 };
      pendingScroll.current = null;
    }}><option value="small">{t("dataset.small")}</option><option value="large">{t("dataset.large")}</option></select></label>
    <div className="network-controls">
      <div role="group" aria-label={t("mode.groupLabel")}>
        <button aria-pressed={mode === "normal"} onClick={() => setMode("normal")}>{t("mode.normal")}</button>
        <button aria-pressed={mode === "operational"} onClick={() => setMode("operational")}>{t("mode.operational")}</button>
      </div>
      <button onClick={() => setLevel("overview")} aria-pressed={level === "overview"}>{t("controls.overview")}</button>
      <button onClick={() => setLevel("network")} aria-pressed={level === "network"}>{t("controls.section", { classes: [6, 10].map(formatNumber).join("/"), unit: tCommon("units.kv") })}</button>
      {level === "detail" && <button onClick={() => setLevel(detailReturn)}>{t(detailReturn === "network" ? "controls.backToSection" : "controls.backToOverview")}</button>}
      {level === "network" && <button onClick={() => setLevel("overview")}>{t("controls.backToOverview")}</button>}
    </div>
    <p>{mode === "normal" ? t("summary.normal") : t("summary.operational", { deviations: totals.deviations, unknown: totals.unknown })}</p>
    <div className="network-controls">
      <label>{t("filters.searchLabel")} <input value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <label>{t("filters.voltageLabel")} <select value={voltage} onChange={(event) => setVoltage(event.target.value)}>
        <option value="all">{t("filters.all")}</option><option value="6">{t("filters.voltageOption", { value: formatNumber(6), unit: tCommon("units.kv") })}</option><option value="10">{t("filters.voltageOption", { value: formatNumber(10), unit: tCommon("units.kv") })}</option><option value="0.4">{t("filters.voltageOption", { value: formatNumber(0.4), unit: tCommon("units.kv") })}</option>
      </select></label>
      <label>{t("filters.sourceLabel")} <select value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="all">{t("filters.allSources")}</option><option value="ps-a">{t("filters.sourceNorth")}</option><option value="ps-b">{t("filters.sourceSouth")}</option>
      </select></label>
      {level !== "detail" && <>
        <button aria-label={t("filters.zoomOut")} onClick={() => zoomFromCenter(zoom / 1.25)}>−</button>
        <span aria-label={t("filters.zoomLabel")}>{t("filters.zoomPercent", { percent: formatNumber(Math.round(zoom * 100)), unit: tCommon("units.percent") })}</span>
        <button aria-label={t("filters.zoomIn")} onClick={() => zoomFromCenter(zoom * 1.25)}>+</button>
        <button onClick={fit}>{t("filters.fit")}</button>
      </>}
    </div>
    {search.trim() && level !== "detail" && <div className="network-results">
      <span>{t("results.found", { count: matches.length })} </span>
      {matches.length === 0 && <span>{t("results.empty")} </span>}
      {matches.slice(0, 20).map((item) => <button key={item.id} onClick={() => {
        setSelectedFacility(item.id); setLevel("network");
        scroll.current = { left: Math.max(0, layout[item.id].x * zoom - 300), top: Math.max(0, layout[item.id].y * zoom - 150) };
        viewport.current?.scrollTo(scroll.current.left, scroll.current.top);
      }}>{item.name}</button>)}
      {matches.length > 20 && <span>{" "}{t("results.limit")}</span>}
    </div>}
    {(source !== "all" || voltage !== "all") && level !== "detail" &&
      <p>{t("filtersNote")}</p>}
    {level !== "detail" ? <>
      <p>{t(level === "overview" ? "legend.overview" : "legend.network")} {t("legend.zoom")}</p>
      <div className="network-scroll network-viewport" ref={viewport}
        onScroll={(event) => { scroll.current = { left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop }; }}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as Element).closest('[role="button"]')) return;
          drag.current = { x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current) event.currentTarget.scrollTo(drag.current.left - (event.clientX - drag.current.x), drag.current.top - (event.clientY - drag.current.y));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onLostPointerCapture={() => { drag.current = null; }}>
        <svg role="img" aria-label={t(level === "overview" ? "legend.overviewAria" : "legend.networkAria")} viewBox={`0 0 ${network.width} ${network.height}`} style={{ width: `${network.width * zoom}px` }}>
          {level === "network" && visibleLines.map((line) => {
            return <g key={line.id} role="button" tabIndex={0} aria-label={t("lineAria", { name: line.name, voltage: formatNumber(line.voltage), unit: tCommon("units.kv") })} onClick={() => setSelectedLine(line.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedLine(line.id); }}>
              <path d={paths[line.id]} fill="none" stroke="transparent" strokeWidth="18" />
              <path d={paths[line.id]} fill="none" stroke="white" strokeWidth={selectedLine === line.id ? 10 : 7} pointerEvents="none" />
              <path d={paths[line.id]} fill="none" stroke={voltageColors[line.voltage]} strokeWidth={selectedLine === line.id ? 6 : 3} strokeDasharray={line.id === "tie" ? "8 4" : undefined} pointerEvents="none" />
            </g>;
          })}
          {visible.map((item) => <g key={item.id} role="button" tabIndex={0} aria-label={t("facilityAria", { name: item.name, action: t(level === "overview" ? "actions.openSection" : "actions.selectObject") })}
            onClick={() => { setSelectedFacility(item.id); if (level === "overview") setLevel("network"); else goDetail(item.id); }}
            onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { setSelectedFacility(item.id); if (level === "overview") setLevel("network"); else goDetail(item.id); } }}>
            <rect x={layout[item.id].x - 55} y={layout[item.id].y - 25} width="110" height="50" rx="4" fill={matchIds.has(item.id) ? "#fef3c7" : "white"} stroke={selectedFacility === item.id ? "#2563eb" : "#334155"} strokeWidth="2" />
            <text x={layout[item.id].x} y={layout[item.id].y - 3} textAnchor="middle">{item.name.split(" 110")[0]}</text>
            <text x={layout[item.id].x} y={layout[item.id].y + 15} textAnchor="middle">{t("facilityVoltage", { voltages: item.voltages.map(formatNumber).join(" / "), unit: tCommon("units.kv") })}</text>
          </g>)}
        </svg>
      </div>
      {level === "network" && <div className="network-selection">
        <h3>{t("selection.title")}</h3>
        <p>{t("selection.hint")}</p>
        <div className="network-line-list">{visibleLines.map((line) =>
          <button key={line.id} aria-pressed={selectedLine === line.id} onClick={() => setSelectedLine(line.id)}>{line.name} ({line.id})</button>)}
        </div>
        {selected && <div><h4>{t("selection.selectedLine", { name: selected.name, id: selected.id, voltage: formatNumber(selected.voltage), unit: tCommon("units.kv") })}</h4>
          {!visibleLines.some((line) => line.id === selected.id) &&
            <p role="status">{t("selection.hiddenByFilter")}</p>}
          {selected.ends.map((id) => {
            const port = portById.get(id)!;
            const facility = facilityById.get(port.facilityId)!;
            return <p key={id}><button onClick={() => chooseEndpoint(id)}>{t("selection.endpoint", { facility: facility.name, port: port.name, id })}</button>
              {port.equipmentId && <>{t("selection.endpointState", { position: textPosition[position(port.facilityId, port.equipmentId, mode)] })}
                {mode === "operational" && operational[`${port.facilityId}/${port.equipmentId}`]?.quality === "confirmed" &&
                  t("selection.endpointOperational", { source: operational[`${port.facilityId}/${port.equipmentId}`].source, observedAt: operational[`${port.facilityId}/${port.equipmentId}`].observedAt })}</>}
              {!facility.detail && t("selection.noDetail")}</p>;
          })}
        </div>}
      </div>}
    </> : detail && <>
      <h3>{t("detail.title", { name: detail.name })}</h3>
      <p>{t("detail.intro")}</p>
      <div className="network-scroll">
        <svg role="img" aria-label={t("detail.svgAria")} viewBox="0 0 840 420" style={{ width: "100%" }}>
          <rect x="100" y="95" width="600" height="8" fill={voltageColors[10]} />
          <text x="100" y="80">{t("detail.section10", { voltage: formatNumber(10), unit: tCommon("units.kv") })}</text>
          <path d="M 400 103 V 170" stroke={voltageColors[10]} fill="none" strokeWidth="2" />
          <circle cx="400" cy="195" r="25" fill="none" stroke={voltageColors[10]} strokeWidth="2" />
          <circle cx="400" cy="225" r="25" fill="none" stroke={voltageColors[0.4]} strokeWidth="2" />
          <path d="M 400 250 V 310" stroke={voltageColors[0.4]} fill="none" strokeWidth="2" />
          <rect x="250" y="310" width="300" height="8" fill={voltageColors[0.4]} />
          <text x="440" y="215">{t("detail.transformer", { name: transformers[0].name, power: formatNumber(transformers[0].powerKva), unit: tCommon("units.kva") })}</text><text x="560" y="320">{t("detail.section04", { voltage: formatNumber(0.4), unit: tCommon("units.kv") })}</text>
          {equipment.map((item, index) => <g key={item.id}>
            <path d={`M ${180 + index * 90} 103 V 155`} stroke={voltageColors[10]} strokeWidth="2" />
            <rect x={170 + index * 90} y="155" width="20" height="20" fill="white" stroke={voltageColors[10]} strokeWidth="2" />
            <text x={125 + index * 220} y={215 + index * 25}>{t("detail.equipmentState", { name: item.name, position: textPosition[position(item.facilityId, item.id, mode)] })}</text>
          </g>)}
        </svg>
      </div>
      <h4>{t("detail.externalTitle")}</h4>
      {endpoints.filter((port) => port.facilityId === detail.id).map((port) => {
        const line = lines.find((item) => item.ends.includes(port.id));
        return line && <p key={port.id}><button onClick={() => { setSelectedLine(line.id); setLevel("network"); }}>{t("detail.externalEndpoint", { port: port.name, portId: port.id, line: line.name, lineId: line.id })}</button></p>;
      })}
    </>}
  </section>;
}

export default NetworkView;
