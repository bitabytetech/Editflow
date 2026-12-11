import type { ChromaKeySettings, TimelineClip } from '@editflow/shared-types';
import type { Canvas2DContext } from './types.js';

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 255 : g, isNaN(b) ? 0 : b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 255 : g, isNaN(b) ? 0 : b];
  }
  return [0, 255, 0];
}

/**
 * Builds a CSS/Canvas2D filter string from clip color correction, filter preset, and blur.
 */
export function buildCanvasFilterString(clip: TimelineClip): string {
  const parts: string[] = [];
  const { brightness, contrast, saturation, hue } = clip.color;

  if (brightness !== 0) {
    parts.push(`brightness(${Math.max(0, 100 + brightness)}%)`);
  }
  if (contrast !== 0) {
    parts.push(`contrast(${Math.max(0, 100 + contrast)}%)`);
  }
  if (saturation !== 0) {
    parts.push(`saturate(${Math.max(0, 100 + saturation)}%)`);
  }
  if (hue !== 0) {
    parts.push(`hue-rotate(${hue}deg)`);
  }

  switch (clip.filter) {
    case 'cinematic':
      parts.push('contrast(115%) saturate(110%) sepia(12%)');
      break;
    case 'vintage':
      parts.push('sepia(45%) contrast(92%) brightness(104%) saturate(80%)');
      break;
    case 'bw':
      parts.push('grayscale(100%) contrast(112%)');
      break;
    case 'warm':
      parts.push('sepia(24%) saturate(120%) brightness(103%)');
      break;
    case 'cool':
      parts.push('hue-rotate(14deg) saturate(92%) brightness(98%)');
      break;
    case 'vivid':
      parts.push('saturate(145%) contrast(112%)');
      break;
    case 'blur':
      parts.push(`blur(${clip.blurAmount > 0 ? clip.blurAmount : 6}px)`);
      break;
    case 'film-grain':
    case 'glitch':
    case 'none':
    default:
      break;
  }

  if (clip.filter !== 'blur' && clip.blurAmount > 0) {
    parts.push(`blur(${clip.blurAmount}px)`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Applies chroma key alpha removal on an ImageData buffer in-place.
 */
function applyChromaKeyToImageData(data: Uint8ClampedArray, settings: ChromaKeySettings): void {
  const [kr, kg, kb] = parseHexColor(settings.color);
  const maxDist = 441.67295593; // sqrt(255^2 * 3)
  const sim = Math.max(0.01, Math.min(1, settings.similarity));
  const smooth = Math.max(0.001, Math.min(1, settings.smoothness));

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;

    const dr = data[i] - kr;
    const dg = data[i + 1] - kg;
    const db = data[i + 2] - kb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db) / maxDist;

    if (dist < sim) {
      data[i + 3] = 0;
    } else if (dist < sim + smooth) {
      const alphaFactor = (dist - sim) / smooth;
      data[i + 3] = Math.round(a * alphaFactor);
    }
  }
}

/**
 * Applies temperature shift, film grain, or glitch RGB displacement directly on pixels.
 */
function applyPixelManipulation(
  ctx: Canvas2DContext,
  width: number,
  height: number,
  clip: TimelineClip,
  timeSec: number
): void {
  const needsChroma = clip.chromaKey.enabled;
  const needsTemp = clip.color.temperature !== 0;
  const needsGrain = clip.filter === 'film-grain';
  const glitchAmount =
    clip.filter === 'glitch' ? Math.max(0.35, clip.glitchIntensity) : clip.glitchIntensity;
  const needsGlitch = glitchAmount > 0;

  if (!needsChroma && !needsTemp && !needsGrain && !needsGlitch) {
    return;
  }

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  if (needsChroma) {
    applyChromaKeyToImageData(data, clip.chromaKey);
  }

  if (needsTemp) {
    const shift = (clip.color.temperature / 100) * 35;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      data[i] = clampByte(data[i] + shift);
      data[i + 2] = clampByte(data[i + 2] - shift);
    }
  }

  if (needsGrain) {
    let seed = Math.floor(timeSec * 1000) ^ 0x9e3779b9;
    const strength = 22;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      seed = (seed * 1664525 + 1013904223) | 0;
      const noise = ((seed >>> 24) / 255 - 0.5) * strength;
      data[i] = clampByte(data[i] + noise);
      data[i + 1] = clampByte(data[i + 1] + noise);
      data[i + 2] = clampByte(data[i + 2] + noise);
    }
  }

  if (needsGlitch) {
    const copy = new Uint8ClampedArray(data);
    const maxShiftPx = Math.max(2, Math.round(glitchAmount * 24));
    const bandHeight = Math.max(4, Math.round(height / 18));
    const frameSeed = Math.floor(timeSec * 24);

    for (let y = 0; y < height; y++) {
      const bandIndex = Math.floor(y / bandHeight);
      const hash = Math.sin(bandIndex * 12.9898 + frameSeed * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const rowOffset = frac > 0.65 ? Math.round((frac - 0.8) * 2 * maxShiftPx) : 0;

      for (let x = 0; x < width; x++) {
        const dstIdx = (y * width + x) * 4;
        const srcX = Math.max(0, Math.min(width - 1, x + rowOffset));
        const rX = Math.max(0, Math.min(width - 1, srcX + Math.round(maxShiftPx * 0.4)));
        const bX = Math.max(0, Math.min(width - 1, srcX - Math.round(maxShiftPx * 0.4)));

        data[dstIdx] = copy[(y * width + rX) * 4];
        data[dstIdx + 1] = copy[(y * width + srcX) * 4 + 1];
        data[dstIdx + 2] = copy[(y * width + bX) * 4 + 2];
        data[dstIdx + 3] = copy[(y * width + srcX) * 4 + 3];
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Applies post-draw pixel effects, color tints, and vignette overlay onto the clip surface.
 */
export function applyClipPostEffects(
  ctx: Canvas2DContext,
  width: number,
  height: number,
  clip: TimelineClip,
  timeSec: number
): void {
  applyPixelManipulation(ctx, width, height, clip, timeSec);

  if (clip.filter === 'cool') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(40, 110, 220, 0.08)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (clip.filter === 'cinematic') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(20, 45, 70, 0.07)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (clip.vignette > 0) {
    const intensity = Math.max(0, Math.min(1, clip.vignette));
    const cx = width / 2;
    const cy = height / 2;
    const innerR = Math.min(width, height) * 0.28;
    const outerR = Math.hypot(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, `rgba(0, 0, 0, ${(intensity * 0.85).toFixed(3)})`);

    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
