import type {
  TimelineClip,
  TimelineState,
  TimelineTrack,
  TrackType,
} from '@editflow/shared-types';
import { evaluateKeyframes } from '@editflow/timeline-engine';
import { applyClipPostEffects, buildCanvasFilterString } from './filters.js';
import { renderGraphicClip } from './graphicRenderer.js';
import { renderTextClip } from './textRenderer.js';
import { evaluateTransitions } from './transitions.js';
import {
  type Canvas2DContext,
  type CompositeFrameOptions,
  type MediaElement,
  type MediaElementMap,
  type ScratchSurface,
  createScratchSurface,
} from './types.js';

const TRACK_LAYER_PRIORITY: Record<TrackType, number> = {
  video: 0,
  overlay: 1,
  sticker: 2,
  text: 3,
  audio: 99,
};

let cachedScratch: { width: number; height: number; surface: ScratchSurface } | null = null;

function getScratchSurface(width: number, height: number): ScratchSurface {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (cachedScratch && cachedScratch.width === w && cachedScratch.height === h) {
    cachedScratch.surface.ctx.clearRect(0, 0, w, h);
    return cachedScratch.surface;
  }
  const surface = createScratchSurface(w, h);
  cachedScratch = { width: w, height: h, surface };
  return surface;
}

function getMediaDimensions(el: MediaElement): { width: number; height: number; ready: boolean } {
  if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
    return {
      width: el.videoWidth,
      height: el.videoHeight,
      ready: el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0,
    };
  }
  const img = el as HTMLImageElement;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  return {
    width: w,
    height: h,
    ready: img.complete && w > 0 && h > 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function drawMediaClip(
  ctx: Canvas2DContext,
  clip: TimelineClip,
  mediaEl: MediaElement,
  canvasWidth: number,
  canvasHeight: number,
  widthRatio?: number,
  heightRatio?: number
): void {
  const dims = getMediaDimensions(mediaEl);
  if (!dims.ready) return;

  const cropLeft = clamp(clip.crop.left, 0, 0.45);
  const cropRight = clamp(clip.crop.right, 0, 0.45);
  const cropTop = clamp(clip.crop.top, 0, 0.45);
  const cropBottom = clamp(clip.crop.bottom, 0, 0.45);

  const sx = dims.width * cropLeft;
  const sy = dims.height * cropTop;
  const sw = Math.max(1, dims.width * (1 - cropLeft - cropRight));
  const sh = Math.max(1, dims.height * (1 - cropTop - cropBottom));

  let drawW: number;
  let drawH: number;
  if (widthRatio !== undefined || heightRatio !== undefined) {
    drawW = canvasWidth * (widthRatio ?? 1);
    drawH = canvasHeight * (heightRatio ?? 1);
  } else {
    const fitScale = Math.min(canvasWidth / sw, canvasHeight / sh);
    drawW = sw * fitScale;
    drawH = sh * fitScale;
  }

  ctx.drawImage(mediaEl, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
}

function clipNeedsPixelPass(clip: TimelineClip): boolean {
  return (
    clip.chromaKey.enabled ||
    clip.color.temperature !== 0 ||
    clip.filter === 'film-grain' ||
    clip.filter === 'glitch' ||
    clip.filter === 'cool' ||
    clip.filter === 'cinematic' ||
    clip.glitchIntensity > 0 ||
    clip.vignette > 0
  );
}

/**
 * Renders a single composited frame of the TimelineState at timeSec onto ctx.
 */
export function CompositeFrame(
  ctx: Canvas2DContext,
  timeline: TimelineState,
  timeSec: number,
  mediaElements: MediaElementMap,
  options: CompositeFrameOptions = {}
): void {
  const width = options.width ?? ctx.canvas.width;
  const height = options.height ?? ctx.canvas.height;
  const backgroundColor = options.backgroundColor ?? '#000000';

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.filter = 'none';
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);

  const trackMap = new Map<string, TimelineTrack>();
  for (const track of timeline.tracks) {
    trackMap.set(track.id, track);
  }

  const activeClips = timeline.clips.filter((clip) => {
    if (clip.type === 'audio') return false;
    if (timeSec < clip.startSec || timeSec >= clip.startSec + clip.durationSec) return false;
    const track = trackMap.get(clip.trackId);
    if (track && (!track.visible || track.type === 'audio')) return false;
    return true;
  });

  activeClips.sort((a, b) => {
    const trackA = trackMap.get(a.trackId);
    const trackB = trackMap.get(b.trackId);
    const prioA = trackA ? TRACK_LAYER_PRIORITY[trackA.type] : 0;
    const prioB = trackB ? TRACK_LAYER_PRIORITY[trackB.type] : 0;
    if (prioA !== prioB) return prioA - prioB;
    return (trackA?.order ?? 0) - (trackB?.order ?? 0);
  });

  const centerX = width / 2;
  const centerY = height / 2;

  for (const clip of activeClips) {
    const localTimeSec = timeSec - clip.startSec;
    const transform = evaluateKeyframes(clip, localTimeSec);
    const transition = evaluateTransitions(clip, localTimeSec, width, height);
    const finalAlpha = clamp(transform.opacity * transition.opacityMultiplier, 0, 1);

    if (finalAlpha <= 0.001) continue;

    const scratch = getScratchSurface(width, height);
    const sCtx = scratch.ctx;

    sCtx.save();
    sCtx.globalAlpha = 1;
    sCtx.filter = buildCanvasFilterString(clip);

    const tx = centerX + transform.x * (width / 2) + transition.offsetX;
    const ty = centerY + transform.y * (height / 2) + transition.offsetY;
    const finalScaleX = transform.scale * transition.scaleMultiplier * (transform.flipX ? -1 : 1);
    const finalScaleY = transform.scale * transition.scaleMultiplier * (transform.flipY ? -1 : 1);

    sCtx.translate(tx, ty);
    if (transform.rotation !== 0) {
      sCtx.rotate((transform.rotation * Math.PI) / 180);
    }
    sCtx.scale(finalScaleX, finalScaleY);

    if (clip.type === 'video' || clip.type === 'image') {
      const mediaEl = clip.mediaId ? mediaElements.get(clip.mediaId) : undefined;
      if (mediaEl) {
        drawMediaClip(
          sCtx,
          clip,
          mediaEl,
          width,
          height,
          transform.widthRatio,
          transform.heightRatio
        );
      }
    } else if (clip.type === 'text' && clip.text) {
      renderTextClip(sCtx, clip.text, localTimeSec, clip.durationSec, height);
    } else if (clip.type === 'graphic' && clip.graphic) {
      renderGraphicClip(sCtx, clip.graphic, height);
    }

    sCtx.restore();

    if (clipNeedsPixelPass(clip)) {
      applyClipPostEffects(sCtx, width, height, clip, timeSec);
    }

    ctx.save();
    ctx.globalAlpha = finalAlpha;
    if (transition.wipeProgress !== null) {
      ctx.beginPath();
      ctx.rect(0, 0, width * clamp(transition.wipeProgress, 0, 1), height);
      ctx.clip();
    }
    ctx.drawImage(scratch.canvas as CanvasImageSource, 0, 0, width, height);
    ctx.restore();
  }

  ctx.restore();
}
