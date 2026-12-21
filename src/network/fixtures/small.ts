import type { Endpoint, Equipment, Facility, Line, Position, Voltage } from "../model";

export const facilities: Facility[] = [
  { id: "ps-a", name: "ПС Северная 110 кВ", source: "ps-a", voltages: [10] },
  { id: "ps-b", name: "ПС Южная 110 кВ", source: "ps-b", voltages: [10, 6] },
  { id: "rtp", name: "РТП-1", source: "ps-a", voltages: [10, 0.4], detail: true },
  { id: "tp-a", name: "ТП-1", source: "ps-a", voltages: [10] },
  { id: "tp-b", name: "ТП-2", source: "ps-b", voltages: [10] },
  { id: "tp-c", name: "ТП-3", source: "ps-b", voltages: [6] },
];

export const equipment: Equipment[] = [
  { id: "tie-switch", facilityId: "rtp", name: "Резервный аппарат Q1", voltage: 10 },
  { id: "input-switch", facilityId: "rtp", name: "Вводной аппарат Q2", voltage: 10 },
];

export const transformers = [
  { id: "transformer-t1", facilityId: "rtp", name: "Т1", powerKva: 400,
    ports: [{ id: "t1-hv", voltage: 10 as Voltage }, { id: "t1-lv", voltage: 0.4 as Voltage }] },
];

export const endpoints: Endpoint[] = [
  { id: "a-1", facilityId: "ps-a", name: "Ячейка 1", voltage: 10 },
  { id: "a-2", facilityId: "ps-a", name: "Ячейка 2", voltage: 10 },
  { id: "r-1", facilityId: "rtp", name: "Ввод 1", voltage: 10, equipmentId: "input-switch" },
  { id: "r-2", facilityId: "rtp", name: "Ввод 2", voltage: 10 },
  { id: "r-3", facilityId: "rtp", name: "Резерв", voltage: 10, equipmentId: "tie-switch" },
  { id: "r-4", facilityId: "rtp", name: "Отходящая ячейка", voltage: 10 },
  { id: "ta-1", facilityId: "tp-a", name: "Ввод", voltage: 10 },
  { id: "tb-1", facilityId: "tp-b", name: "Ввод", voltage: 10 },
  { id: "tb-2", facilityId: "tp-b", name: "Резерв", voltage: 10 },
  { id: "b-1", facilityId: "ps-b", name: "Ячейка 10 кВ", voltage: 10 },
  { id: "b-2", facilityId: "ps-b", name: "Ячейка 6 кВ", voltage: 6 },
  { id: "tc-1", facilityId: "tp-c", name: "Ввод", voltage: 6 },
];

export const lines: Line[] = [
  { id: "l1", name: "КЛ-1", voltage: 10, ends: ["a-1", "r-1"] },
  { id: "l2", name: "КЛ-2", voltage: 10, ends: ["a-2", "r-2"] },
  { id: "l3", name: "КЛ-3", voltage: 10, ends: ["r-4", "ta-1"] },
  { id: "l4", name: "КЛ-4", voltage: 10, ends: ["b-1", "tb-1"] },
  { id: "tie", name: "Резервная перемычка", voltage: 10, ends: ["r-3", "tb-2"] },
  { id: "l6", name: "КЛ-6", voltage: 6, ends: ["b-2", "tc-1"] },
];

// Layout is presentation data and never defines electrical connectivity.
export const layout: Record<string, { x: number; y: number }> = {
  "ps-a": { x: 120, y: 80 }, "ps-b": { x: 720, y: 80 },
  rtp: { x: 250, y: 240 }, "tp-a": { x: 120, y: 400 },
  "tp-b": { x: 620, y: 240 }, "tp-c": { x: 720, y: 400 },
};

export const paths: Record<string, string> = {
  l1: "M 120 105 V 165 H 220 V 215",
  l2: "M 140 105 V 145 H 260 V 215",
  l3: "M 220 265 V 330 H 120 V 375",
  l4: "M 720 105 V 160 H 620 V 215",
  tie: "M 290 240 H 580",
  l6: "M 740 105 V 375",
};

export const normal: Record<string, Position> = { "rtp/tie-switch": "open", "rtp/input-switch": "closed" };
export const operational: Record<string, { position: Position; quality: "confirmed" | "stale" | "conflict"; source: string; observedAt: string }> = {
  "rtp/tie-switch": { position: "closed", quality: "confirmed", source: "Синтетическая запись", observedAt: "2026-01-01T10:00:00Z" },
};
