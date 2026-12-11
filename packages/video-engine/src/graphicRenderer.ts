import type { GraphicClipProps } from '@editflow/shared-types';
import type { Canvas2DContext } from './types.js';

function drawStarPath(
  ctx: Canvas2DContext,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}

function drawRoundedRectPath(
  ctx: Canvas2DContext,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Renders a graphic/sticker/shape clip centered around (0, 0) in local transformed coordinates.
 */
export function renderGraphicClip(
  ctx: Canvas2DContext,
  graphic: GraphicClipProps,
  canvasHeight: number
): void {
  const baseSize = Math.max(40, canvasHeight * 0.18);

  ctx.save();
  ctx.fillStyle = graphic.fillColor;
  if (graphic.strokeColor) {
    ctx.strokeStyle = graphic.strokeColor;
    ctx.lineWidth = Math.max(2, baseSize * 0.04);
  }

  switch (graphic.shape) {
    case 'rect': {
      const w = baseSize * 1.4;
      const h = baseSize;
      drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, baseSize * 0.12);
      ctx.fill();
      if (graphic.strokeColor) ctx.stroke();
      break;
    }

    case 'circle': {
      ctx.beginPath();
      ctx.arc(0, 0, baseSize * 0.55, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      if (graphic.strokeColor) ctx.stroke();
      break;
    }

    case 'star': {
      drawStarPath(ctx, 0, 0, 5, baseSize * 0.6, baseSize * 0.26);
      ctx.fill();
      if (graphic.strokeColor) ctx.stroke();
      break;
    }

    case 'arrow': {
      const len = baseSize * 1.3;
      const shaftH = baseSize * 0.28;
      const headW = baseSize * 0.5;
      const headH = baseSize * 0.72;
      ctx.beginPath();
      ctx.moveTo(-len / 2, -shaftH / 2);
      ctx.lineTo(len / 2 - headW, -shaftH / 2);
      ctx.lineTo(len / 2 - headW, -headH / 2);
      ctx.lineTo(len / 2, 0);
      ctx.lineTo(len / 2 - headW, headH / 2);
      ctx.lineTo(len / 2 - headW, shaftH / 2);
      ctx.lineTo(-len / 2, shaftH / 2);
      ctx.closePath();
      ctx.fill();
      if (graphic.strokeColor) ctx.stroke();
      break;
    }

    case 'badge': {
      const label = graphic.label || 'NEW';
      const fontSize = Math.max(14, Math.round(baseSize * 0.28));
      ctx.font = `bold ${fontSize}px Inter, system-ui, sans-serif`;
      const textW = ctx.measureText(label).width;
      const pillW = Math.max(baseSize * 1.1, textW + fontSize * 1.4);
      const pillH = fontSize * 2;
      drawRoundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
      ctx.fill();
      if (graphic.strokeColor) ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);
      break;
    }

    case 'emoji': {
      const emoji = graphic.emoji || '✨';
      const fontSize = Math.round(baseSize * 0.85);
      ctx.font = `${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, 0, 0);
      break;
    }
  }

  ctx.restore();
}
