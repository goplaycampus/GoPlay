export const ZOOM_LEVELS = [2, 2.5, 3] as const;
export type ZoomLevel = (typeof ZOOM_LEVELS)[number];
export const DEFAULT_ZOOM_LEVEL: ZoomLevel = 2.5;
export const DEFAULT_LOUPE_SIZE = 156;

export interface ContainerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ZoomGeometry {
  xPct: number;
  yPct: number;
  pointerX: number;
  pointerY: number;
  loupeLeft: number;
  loupeTop: number;
  imgWidth: number;
  imgHeight: number;
  imgLeft: number;
  imgTop: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeZoomLevel(zoom: number): ZoomLevel {
  if (ZOOM_LEVELS.includes(zoom as ZoomLevel)) {
    return zoom as ZoomLevel;
  }
  return DEFAULT_ZOOM_LEVEL;
}

export function computeZoomGeometry(
  clientX: number,
  clientY: number,
  rect: ContainerRect,
  zoomFactor: number = DEFAULT_ZOOM_LEVEL,
  loupeSize: number = DEFAULT_LOUPE_SIZE
): ZoomGeometry {
  const safeWidth = rect.width > 0 ? rect.width : 1;
  const safeHeight = rect.height > 0 ? rect.height : 1;
  const safeZoom = clamp(zoomFactor, 1, 5);
  const safeLoupe = clamp(loupeSize, 40, 400);

  const rx = rect.width > 0 ? clamp((clientX - rect.left) / safeWidth, 0, 1) : 0.5;
  const ry = rect.height > 0 ? clamp((clientY - rect.top) / safeHeight, 0, 1) : 0.5;

  const pointerX = rx * safeWidth;
  const pointerY = ry * safeHeight;
  const halfLoupe = safeLoupe / 2;

  return {
    xPct: Number((rx * 100).toFixed(2)),
    yPct: Number((ry * 100).toFixed(2)),
    pointerX,
    pointerY,
    loupeLeft: pointerX - halfLoupe,
    loupeTop: pointerY - halfLoupe,
    imgWidth: safeWidth * safeZoom,
    imgHeight: safeHeight * safeZoom,
    imgLeft: halfLoupe - pointerX * safeZoom,
    imgTop: halfLoupe - pointerY * safeZoom,
  };
}
