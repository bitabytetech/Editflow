import type { TextClipProps } from '@editflow/shared-types';
import type { Canvas2DContext } from './types.js';

function drawRoundedRect(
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
 * Renders an animated text clip centered around (0, 0) in local transformed coordinates.
 */
export function renderTextClip(
  ctx: Canvas2DContext,
  textProps: TextClipProps,
  localTimeSec: number,
  clipDurationSec: number,
  canvasHeight: number
): void {
  const animDuration = Math.min(0.65, Math.max(0.15, clipDurationSec * 0.4));
  const animProgress = Math.max(0, Math.min(1, localTimeSec / animDuration));

  let animAlpha = 1;
  let animOffsetY = 0;
  let animScale = 1;
  let visibleText = textProps.text;

  switch (textProps.animation) {
    case 'fade-in':
      animAlpha = animProgress;
      break;
    case 'slide-up': {
      const eased = 1 - Math.pow(1 - animProgress, 3);
      animOffsetY = (1 - eased) * (canvasHeight * 0.06);
      animAlpha = animProgress;
      break;
    }
    case 'typewriter': {
      const typeDur = Math.min(clipDurationSec * 0.75, Math.max(0.4, textProps.text.length * 0.04));
      const p = Math.max(0, Math.min(1, localTimeSec / typeDur));
      const charCount = Math.max(1, Math.round(textProps.text.length * p));
      visibleText = textProps.text.slice(0, charCount);
      break;
    }
    case 'pop': {
      if (animProgress < 0.7) {
        const t = animProgress / 0.7;
        animScale = 0.4 + 0.75 * t;
      } else {
        const t = (animProgress - 0.7) / 0.3;
        animScale = 1.15 - 0.15 * t;
      }
      animAlpha = Math.min(1, animProgress * 2);
      break;
    }
    case 'bounce': {
      const decay = Math.exp(-4 * animProgress);
      animOffsetY = -Math.abs(Math.sin(animProgress * Math.PI * 3)) * decay * (canvasHeight * 0.05);
      break;
    }
    case 'none':
    default:
      break;
  }

  // Scale fontSize proportionally to 1080p reference height so previews match exports
  const scaledFontSize = Math.max(10, Math.round(textProps.fontSize * (canvasHeight / 1080)));
  const lineHeight = scaledFontSize * 1.25;
  const lines = visibleText.split('\n');

  ctx.save();
  ctx.globalAlpha *= animAlpha;
  ctx.translate(0, animOffsetY);
  ctx.scale(animScale, animScale);

  const fontWeight = textProps.fontWeight === '800' ? '800' : textProps.fontWeight;
  ctx.font = `${fontWeight} ${scaledFontSize}px ${textProps.fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = textProps.align;

  let maxLineWidth = 0;
  for (const line of lines) {
    const metrics = ctx.measureText(line);
    if (metrics.width > maxLineWidth) {
      maxLineWidth = metrics.width;
    }
  }

  const totalHeight = lines.length * lineHeight;
  const padX = scaledFontSize * 0.45;
  const padY = scaledFontSize * 0.28;

  if (textProps.backgroundColor) {
    let boxX = -maxLineWidth / 2 - padX;
    if (textProps.align === 'left') {
      boxX = -padX;
    } else if (textProps.align === 'right') {
      boxX = -maxLineWidth - padX;
    }
    const boxY = -totalHeight / 2 - padY;
    const boxW = maxLineWidth + padX * 2;
    const boxH = totalHeight + padY * 2;

    ctx.fillStyle = textProps.backgroundColor;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, scaledFontSize * 0.22);
    ctx.fill();
  }

  const startY = -totalHeight / 2 + lineHeight / 2;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const y = startY + i * lineHeight;

    if (textProps.strokeColor && (textProps.strokeWidth ?? 0) > 0) {
      ctx.strokeStyle = textProps.strokeColor;
      ctx.lineWidth = (textProps.strokeWidth ?? 2) * (canvasHeight / 1080) * 2;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, 0, y);
    }

    ctx.fillStyle = textProps.color;
    ctx.fillText(line, 0, y);
  }

  ctx.restore();
}
