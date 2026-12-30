import { describe, expect, it } from "vitest";
import { createLargeNetwork } from "../../../src/network/fixtures/large";
import { validateLines } from "../../../src/network/model";

describe("large synthetic fixture", () => {
  it("is deterministic and has 200 unique facilities with valid references", () => {
    const network = createLargeNetwork();
    expect(network).toEqual(createLargeNetwork());
    expect(network.facilities).toHaveLength(200);
    for (const items of [network.facilities, network.endpoints, network.lines]) {
      expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    }
    expect(validateLines(network.lines, network.endpoints)).toEqual([]);
    const facilityIds = new Set(network.facilities.map((item) => item.id));
    expect(network.endpoints.every((port) => facilityIds.has(port.facilityId))).toBe(true);
    expect(network.facilities.filter((item) => item.source === "ps-a").length).toBeGreaterThan(0);
    expect(network.facilities.filter((item) => item.source === "ps-b").length).toBeGreaterThan(0);
    expect(network.lines.some((line) => line.id === "ring")).toBe(true);
    expect(network.paths.l1).not.toBe(network.paths.l2);
    expect(network.paths.l1).toContain("V 95 H");
    expect(network.paths.l2).toContain("V 120 H");
  });
});
