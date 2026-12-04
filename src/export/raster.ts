import profiles from "./edgeProfiles.json";
import { ACTIVE, COMPLETE, LOCKED, type EdgeState } from "./contract";
import type { Point } from "../editor/geometry";

export const STROKE = profiles.locked.horizontal.length;
type RGBA = readonly [number, number, number, number];

export const EDGE_COLORS: Record<EdgeState, RGBA> = {
  [LOCKED]: [97, 92, 110, 255],
  [ACTIVE]: [133, 125, 154, 255],
  [COMPLETE]: [94, 180, 102, 255],
};

export function rasterPolyline(width: number, height: number, points: Point[], state: EdgeState): Uint8Array {
  const buffer = new Uint8Array(width * height * 4);
  const half = Math.floor(STROKE / 2);
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1];
    const to = points[index];
    const horizontal = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
    const profile = profiles[state][horizontal ? "horizontal" : "vertical"];
    for (const point of bresenham(from, to)) {
      for (const [pixel, color] of profile.entries()) {
        const cross = pixel - half;
        stamp(buffer, width, height, point.x + (horizontal ? 0 : cross), point.y + (horizontal ? cross : 0), color);
      }
    }
    if (index < points.length - 1) {
      for (let y = -half; y < half; y++) for (let x = -half; x < half; x++) {
        stamp(buffer, width, height, to.x + x, to.y + y, EDGE_COLORS[state]);
      }
    }
  }
  return buffer;
}

function stamp(buffer: Uint8Array, width: number, height: number, x: number, y: number, color: readonly number[]) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) return;
  const offset = (y * width + x) * 4;
  buffer[offset] = color[0];
  buffer[offset + 1] = color[1];
  buffer[offset + 2] = color[2];
  buffer[offset + 3] = color[3];
}

function bresenham(from: Point, to: Point): Point[] {
  let x0 = Math.round(from.x);
  let y0 = Math.round(from.y);
  const x1 = Math.round(to.x);
  const y1 = Math.round(to.y);
  const points: Point[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    points.push({ x: x0, y: y0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
  return points;
}
