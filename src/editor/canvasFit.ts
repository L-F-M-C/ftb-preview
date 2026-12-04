export const SCREEN_PRESETS = [
  { width: 1920, height: 1080 }, { width: 2400, height: 1080 }, { width: 1280, height: 720 },
] as const;
export const GUI_SCALES = [1, 2, 3, 4] as const;

export function canvasSize(screen: { width: number; height: number }) {
  return { width: Math.max(0, (screen.width - 16) * .75 - 15), height: Math.max(0, screen.height - 16 - 57) };
}

export function canvasOverflows(page: { width: number; height: number }) {
  return SCREEN_PRESETS.flatMap(({ width, height }) => GUI_SCALES.flatMap(scale => {
    const canvas = canvasSize({ width: width / scale, height: height / scale });
    return page.width > canvas.width || page.height > canvas.height ? [{ width, height, scale, canvas }] : [];
  }));
}

export function usesCenteredPage(page: { width: number; height: number }) {
  return page.width <= 200 && page.height <= 120;
}

/** Visible region of the exported page, in page coordinates. */
export function pageViewport(page: { width: number; height: number }, screen: { width: number; height: number }) {
  const canvas = canvasSize(screen);
  const centered = usesCenteredPage(page);
  return {
    x: centered ? Math.max(0, (page.width - canvas.width) / 2) : 0,
    y: centered ? Math.max(0, (page.height - canvas.height) / 2) : 0,
    width: Math.min(canvas.width, page.width),
    height: Math.min(canvas.height, page.height),
  };
}
