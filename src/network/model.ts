export type Voltage = 6 | 10 | 0.4;
export type Position = "open" | "closed";
export type Mode = "normal" | "operational";
export type Facility = { id: string; name: string; source: string; voltages: Voltage[]; detail?: boolean };
export type Endpoint = { id: string; facilityId: string; voltage: Voltage; name: string; equipmentId?: string };
export type Line = { id: string; name: string; voltage: Voltage; ends: [string, string] };
export type Equipment = { id: string; facilityId: string; name: string; voltage: Voltage };
export type Point = { x: number; y: number };
export type Network = {
  facilities: Facility[];
  endpoints: Endpoint[];
  lines: Line[];
  layout: Record<string, Point>;
  paths: Record<string, string>;
  width: number;
  height: number;
};

export function validateLines(items: Line[], ports: Endpoint[]): string[] {
  const byId = new Map(ports.map((port) => [port.id, port]));
  return items.flatMap((line) => {
    const [a, b] = line.ends.map((id) => byId.get(id));
    return !a || !b || a.id === b.id || a.voltage !== line.voltage || b.voltage !== line.voltage
      ? [line.id] : [];
  });
}
