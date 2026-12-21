import { equipment, normal, operational } from "./fixtures/small";
import type { Mode, Position } from "./model";

export function position(facilityId: string, equipmentId: string, mode: Mode): Position | "unknown" {
  const key = `${facilityId}/${equipmentId}`;
  if (mode === "normal") return normal[key] ?? "unknown";
  const record = operational[key];
  return record?.quality === "confirmed" ? record.position : "unknown";
}

export function summary() {
  return equipment.reduce((result, item) => {
    const actual = position(item.facilityId, item.id, "operational");
    const expected = position(item.facilityId, item.id, "normal");
    if (actual === "unknown" || expected === "unknown") result.unknown++;
    else if (actual !== expected) result.deviations++;
    return result;
  }, { unknown: 0, deviations: 0 });
}
