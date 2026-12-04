import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LOCKED } from "../../src/export/contract";
import { encodePNG } from "../../src/export/png";
import { rasterPolyline } from "../../src/export/raster";

const SNAPSHOT = "00d2bcde49f39e6f519c43a71954e1542937e265bb2b222704d790c7022335ca";

describe("png encoder", () => {
  const rgba = rasterPolyline(40, 16, [{ x: 2, y: 2 }, { x: 20, y: 8 }, { x: 30, y: 4 }], LOCKED);

  it("encodes the same buffer to the same bytes", () => {
    expect(encodePNG(rgba, 40, 16)).toEqual(encodePNG(rgba, 40, 16));
  });

  it("matches the sha-256 snapshot", () => {
    const hash = createHash("sha256").update(encodePNG(rgba, 40, 16)).digest("hex");
    expect(hash).toBe(SNAPSHOT);
  });
});
