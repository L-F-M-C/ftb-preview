import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LOCKED } from "../../src/export/contract";
import { encodePNG } from "../../src/export/png";
import { EDGE_COLORS, rasterPolyline } from "../../src/export/raster";

const SNAPSHOT = "2849b1bc7875267e1b1c376b390e1dac30c42b083a46c2ac985beb984bd83f80";

describe("png encoder", () => {
  const rgba = rasterPolyline(40, 16, [{ x: 2, y: 2 }, { x: 20, y: 8 }, { x: 30, y: 4 }], EDGE_COLORS[LOCKED]);

  it("encodes the same buffer to the same bytes", () => {
    expect(encodePNG(rgba, 40, 16)).toEqual(encodePNG(rgba, 40, 16));
  });

  it("matches the sha-256 snapshot", () => {
    const hash = createHash("sha256").update(encodePNG(rgba, 40, 16)).digest("hex");
    expect(hash).toBe(SNAPSHOT);
  });
});
