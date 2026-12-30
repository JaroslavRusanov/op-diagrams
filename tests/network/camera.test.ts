import { describe, expect, it } from "vitest";
import { clampZoom, fitZoom, zoomAround } from "../../src/network/camera";

describe("network camera", () => {
  it("preserves the world point under the pointer", () => {
    const scroll = { x: 120, y: 240 };
    const anchor = { x: 300, y: 150 };
    const next = zoomAround(scroll, anchor, 1, 1.5);
    expect((next.x + anchor.x) / 1.5).toBe(scroll.x + anchor.x);
    expect((next.y + anchor.y) / 1.5).toBe(scroll.y + anchor.y);
    expect(zoomAround(next, anchor, 1.5, 1)).toEqual(scroll);
  });

  it("fits both dimensions with margin and bounds the zoom", () => {
    const scale = fitZoom({ width: 800, height: 600 }, { width: 1800, height: 2050 });
    expect(1800 * scale).toBeLessThanOrEqual(780);
    expect(2050 * scale).toBeCloseTo(580);
    expect(fitZoom({ width: 0, height: 600 }, { width: 1800, height: 2050 })).toBe(1);
    expect(clampZoom(0)).toBe(0.01);
    expect(clampZoom(10)).toBe(3);
  });
});
