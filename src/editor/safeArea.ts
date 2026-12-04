import canvas from "../../public/template/Quests_RP/textures/tzgq/start_shell.json";
import { frameSize, NODE_HALF, type Point } from "./geometry";

const [left, top, right, bottom] = canvas.nineslice_size;

export const firstSafeCenter = { x: left + NODE_HALF, y: top + NODE_HALF };

export function pageSafeArea(page: { width: number; height: number }) {
  return { x: left, y: top, width: Math.max(0, page.width - left - right), height: Math.max(0, page.height - top - bottom) };
}

export function inPageSafeArea(point: Point & { frameSize?: number }, page: { width: number; height: number }) {
  const { x, y, width, height } = pageSafeArea(page);
  const half = frameSize(point) / 2;
  return point.x - half >= x && point.y - half >= y
    && point.x + half <= x + width && point.y + half <= y + height;
}

export function visibleSafeArea(page: { width: number; height: number }, clip: { x: number; y: number; width: number; height: number }) {
  const safe = pageSafeArea(page);
  const x = Math.max(safe.x, clip.x);
  const y = Math.max(safe.y, clip.y);
  return {
    x, y,
    width: Math.max(0, Math.min(safe.x + safe.width, clip.x + clip.width) - x),
    height: Math.max(0, Math.min(safe.y + safe.height, clip.y + clip.height) - y),
  };
}
