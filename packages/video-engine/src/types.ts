export type MediaElement = HTMLVideoElement | HTMLImageElement;
export type MediaElementMap = Map<string, MediaElement>;
export type Canvas2DContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface CompositeFrameOptions {
  width?: number;
  height?: number;
  backgroundColor?: string;
}

export interface ScratchSurface {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: Canvas2DContext;
}

/**
 * Creates a 2D canvas surface compatible with both main thread and Worker/OffscreenCanvas.
 */
export function createScratchSurface(width: number, height: number): ScratchSurface {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));

  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(safeW, safeH);
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = safeW;
    canvas.height = safeH;
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }

  throw new Error('Unable to create 2D canvas context in this environment');
}
