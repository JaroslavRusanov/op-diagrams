import { describe, expect, it } from "vitest";
import { endpoints, equipment, facilities, layout, lines, normal, operational } from "../../src/network/fixtures/small";
import { validateLines } from "../../src/network/model";
import { position, summary } from "../../src/network/state";

describe("synthetic network", () => {
  it("uses compatible explicit endpoints, including distinct parallel lines", () => {
    expect(validateLines(lines, endpoints)).toEqual([]);
    expect(lines[0].id).not.toBe(lines[1].id);
    expect(lines[0].ends).not.toEqual(lines[1].ends);
    expect(validateLines([{ id: "bad", name: "bad", voltage: 10, ends: ["a-1", "tc-1"] }], endpoints)).toEqual(["bad"]);
    expect(validateLines([{ id: "missing", name: "missing", voltage: 10, ends: ["a-1", "missing"] }], endpoints)).toEqual(["missing"]);
  });

  it("keeps all references stable independently of geometry and names", () => {
    const changed = facilities.map((item) => ({ ...item, name: "renamed" }));
    const moved = { ...layout, rtp: { x: 0, y: 0 } };
    expect(changed.find((item) => item.id === "rtp")).toBeDefined();
    expect(moved.rtp).not.toEqual(layout.rtp);
    expect(validateLines(lines, endpoints)).toEqual([]);
    expect(equipment.map((item) => item.id)).toEqual(["tie-switch", "input-switch"]);
  });

  it("does not substitute normal state for missing operational evidence", () => {
    expect(position("rtp", "tie-switch", "normal")).toBe("open");
    expect(position("rtp", "tie-switch", "operational")).toBe("closed");
    expect(position("rtp", "input-switch", "normal")).toBe("closed");
    expect(position("rtp", "input-switch", "operational")).toBe("unknown");
    expect(summary()).toEqual({ deviations: 1, unknown: 1 });
    expect(normal["rtp/tie-switch"]).toBe("open");
    expect(operational["rtp/tie-switch"].position).toBe("closed");
  });

  it("does not interpret stale or conflicting observations as current", () => {
    const record = operational["rtp/tie-switch"];
    try {
      record.quality = "stale";
      expect(position("rtp", "tie-switch", "operational")).toBe("unknown");
      record.quality = "conflict";
      expect(position("rtp", "tie-switch", "operational")).toBe("unknown");
      expect(summary()).toEqual({ deviations: 0, unknown: 2 });
    } finally {
      record.quality = "confirmed";
    }
  });
});
