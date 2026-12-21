import type { Endpoint, Facility, Line, Network, Point } from "../model";
import * as small from "./small";

// Fixed IDs and coordinates make the generated fixture reproducible.
export function createLargeNetwork(): Network {
  const facilities: Facility[] = small.facilities.map((facility) => ({ ...facility }));
  const endpoints: Endpoint[] = small.endpoints.map((endpoint) => ({ ...endpoint }));
  const lines: Line[] = small.lines.map((line) => ({ ...line, ends: [...line.ends] }));

  for (let index = 1; index <= 194; index++) {
    const id = `generated-${String(index).padStart(3, "0")}`;
    const source = index <= 97 ? "ps-a" : "ps-b";
    facilities.push({ id, name: `ТП синт-${String(index).padStart(3, "0")}`, source, voltages: [10] });
    const parent = index === 1 ? "rtp" : index === 98 ? "tp-b" : `generated-${String(index - 1).padStart(3, "0")}`;
    const lineId = `generated-line-${index}`;
    const from = `${lineId}-from`;
    const to = `${lineId}-to`;
    endpoints.push(
      { id: from, facilityId: parent, name: `Присоединение ${index}`, voltage: 10 },
      { id: to, facilityId: id, name: "Ввод", voltage: 10 },
    );
    lines.push({ id: lineId, name: `Синтетическая линия ${index}`, voltage: 10, ends: [from, to] });
  }
  endpoints.push(
    { id: "ring-from", facilityId: "generated-097", name: "Кольцо", voltage: 10 },
    { id: "ring-to", facilityId: "generated-194", name: "Кольцо", voltage: 10 },
  );
  lines.push({ id: "ring", name: "Синтетическое кольцо", voltage: 10, ends: ["ring-from", "ring-to"] });

  const columns = 10;
  const layout: Record<string, Point> = {};
  facilities.forEach((facility, index) => {
    layout[facility.id] = { x: 100 + (index % columns) * 170, y: 170 + Math.floor(index / columns) * 100 };
  });
  const ports = new Map(endpoints.map((port) => [port.id, port]));
  const paths: Record<string, string> = {};
  for (const line of lines) {
    const a = layout[ports.get(line.ends[0])!.facilityId];
    const b = layout[ports.get(line.ends[1])!.facilityId];
    const offset = line.id === "l2" ? 20 : 0;
    if (line.id === "l1" || line.id === "l2") {
      const lane = a.y - (line.id === "l1" ? 75 : 50);
      paths[line.id] = `M ${a.x + offset} ${a.y - 25} V ${lane} H ${b.x + offset} V ${b.y - 25}`;
    } else if (a.y === b.y) {
      paths[line.id] = `M ${a.x + offset} ${a.y + 25} V ${a.y + 35 + offset} H ${b.x + offset} V ${b.y + 25}`;
    } else {
      const gutter = a.x < b.x ? 20 : 1780;
      paths[line.id] = `M ${a.x} ${a.y + 25} V ${a.y + 35} H ${gutter} V ${b.y + 35} H ${b.x} V ${b.y + 25}`;
    }
  }
  return { facilities, endpoints, lines, layout, paths, width: 1800, height: 2150 };
}

export const largeNetwork = createLargeNetwork();
