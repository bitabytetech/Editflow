import type { TimelineClip, TimelineState } from '@editflow/shared-types';
import { CompositeFrame } from './compositor.js';
import type { Canvas2DContext, MediaElementMap } from './types.js';

/**
 * Computes the source media timestamp (seconds) for a clip at the given timeline time.
 */
export function computeClipSourceTime(
  clip: TimelineClip,
  timelineTimeSec: number,
  mediaDurationSec?: number
): number {
  if (clip.freezeFrameSec !== undefined) {
    const maxDur = mediaDurationSec && isFinite(mediaDurationSec) ? mediaDurationSec : clip.sourceDurationSec;
    return Math.max(0, Math.min(clip.freezeFrameSec, maxDur));
  }

  const localTimeSec = Math.max(0, timelineTimeSec - clip.startSec);
  const speed = Math.max(0.1, clip.speed || 1);
  const sourceOffset = localTimeSec * speed;

  const rawTime = clip.reversed
    ? clip.trimOutSec - sourceOffset
    : clip.trimInSec + sourceOffset;

  const maxDur = mediaDurationSec && isFinite(mediaDurationSec) ? mediaDurationSec : clip.sourceDurationSec;
  return Math.max(0, Math.min(rawTime, maxDur > 0 ? maxDur : rawTime));
}

export interface PreviewPlayerOptions {
  ctx: Canvas2DContext;
  timeline: TimelineState;
  mediaElements: MediaElementMap;
  backgroundColor?: string;
  loop?: boolean;
  onTimeUpdate?: (timeSec: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
  onEnded?: () => void;
}

/**
 * Real-time Canvas2D preview player that manages requestAnimationFrame playback
 * and synchronizes HTMLVideoElement instances to the timeline playhead.
 */
export class PreviewPlayer {
  private ctx: Canvas2DContext;
  private timeline: TimelineState;
  private mediaElements: MediaElementMap;
  private backgroundColor: string;
  private loop: boolean;

  private onTimeUpdate?: (timeSec: number) => void;
  private onPlayStateChange?: (playing: boolean) => void;
  private onEnded?: () => void;

  private playing = false;
  private currentTimeSec = 0;
  private lastRafTimestampMs: number | null = null;
  private rafId: number | null = null;
  private destroyed = false;

  constructor(options: PreviewPlayerOptions) {
    this.ctx = options.ctx;
    this.timeline = options.timeline;
    this.mediaElements = options.mediaElements;
    this.backgroundColor = options.backgroundColor ?? '#000000';
    this.loop = options.loop ?? false;
    this.onTimeUpdate = options.onTimeUpdate;
    this.onPlayStateChange = options.onPlayStateChange;
    this.onEnded = options.onEnded;
  }

  public setTimeline(timeline: TimelineState): void {
    this.timeline = timeline;
    if (this.currentTimeSec > timeline.durationSec) {
      this.currentTimeSec = Math.max(0, timeline.durationSec);
    }
    this.syncVideos(this.currentTimeSec, this.playing);
    this.renderCurrentFrame();
  }

  public setMediaElements(mediaElements: MediaElementMap): void {
    this.mediaElements = mediaElements;
    this.syncVideos(this.currentTimeSec, this.playing);
    this.renderCurrentFrame();
  }

  public setBackgroundColor(color: string): void {
    this.backgroundColor = color;
    this.renderCurrentFrame();
  }

  public setLoop(loop: boolean): void {
    this.loop = loop;
  }

  public getCurrentTime(): number {
    return this.currentTimeSec;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public play(): void {
    if (this.destroyed || this.playing) return;
    if (this.timeline.durationSec > 0 && this.currentTimeSec >= this.timeline.durationSec) {
      this.currentTimeSec = 0;
    }

    this.playing = true;
    this.lastRafTimestampMs = null;
    this.onPlayStateChange?.(true);
    this.syncVideos(this.currentTimeSec, true);
    this.scheduleNextFrame();
  }

  public pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.lastRafTimestampMs = null;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.syncVideos(this.currentTimeSec, false);
    this.onPlayStateChange?.(false);
  }

  public seek(timeSec: number): void {
    const clamped = Math.max(0, Math.min(timeSec, Math.max(0, this.timeline.durationSec)));
    this.currentTimeSec = clamped;
    this.syncVideos(clamped, this.playing);
    this.renderCurrentFrame();
    this.onTimeUpdate?.(clamped);
  }

  public renderCurrentFrame(): void {
    CompositeFrame(this.ctx, this.timeline, this.currentTimeSec, this.mediaElements, {
      backgroundColor: this.backgroundColor,
    });
  }

  public destroy(): void {
    this.pause();
    this.destroyed = true;
    for (const el of this.mediaElements.values()) {
      if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
        el.pause();
      }
    }
  }

  private scheduleNextFrame(): void {
    if (!this.playing || this.destroyed) return;
    if (typeof requestAnimationFrame !== 'function') return;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (timestampMs: number): void => {
    if (!this.playing || this.destroyed) return;

    if (this.lastRafTimestampMs !== null) {
      const dtSec = Math.max(0, (timestampMs - this.lastRafTimestampMs) / 1000);
      this.currentTimeSec += dtSec;
    }
    this.lastRafTimestampMs = timestampMs;

    const duration = this.timeline.durationSec;
    if (duration > 0 && this.currentTimeSec >= duration) {
      if (this.loop) {
        this.currentTimeSec = 0;
      } else {
        this.currentTimeSec = duration;
        this.syncVideos(this.currentTimeSec, false);
        this.renderCurrentFrame();
        this.onTimeUpdate?.(this.currentTimeSec);
        this.pause();
        this.onEnded?.();
        return;
      }
    }

    this.syncVideos(this.currentTimeSec, true);
    this.renderCurrentFrame();
    this.onTimeUpdate?.(this.currentTimeSec);
    this.scheduleNextFrame();
  };

  private syncVideos(timeSec: number, isPlaying: boolean): void {
    const activeVideoClips = new Map<string, TimelineClip>();

    for (const clip of this.timeline.clips) {
      if (clip.type !== 'video' || !clip.mediaId) continue;
      if (timeSec >= clip.startSec && timeSec < clip.startSec + clip.durationSec) {
        activeVideoClips.set(clip.mediaId, clip);
      }
    }

    for (const [mediaId, el] of this.mediaElements.entries()) {
      if (typeof HTMLVideoElement === 'undefined' || !(el instanceof HTMLVideoElement)) {
        continue;
      }

      const activeClip = activeVideoClips.get(mediaId);
      if (!activeClip) {
        if (!el.paused) el.pause();
        continue;
      }

      const targetTime = computeClipSourceTime(
        activeClip,
        timeSec,
        isFinite(el.duration) ? el.duration : undefined
      );

      const isFrozen = activeClip.freezeFrameSec !== undefined;
      const shouldPlay = isPlaying && !isFrozen && !activeClip.reversed;

      if (shouldPlay) {
        const rate = Math.max(0.25, Math.min(4, activeClip.speed || 1));
        if (Math.abs(el.playbackRate - rate) > 0.01) {
          el.playbackRate = rate;
        }
        if (Math.abs(el.currentTime - targetTime) > 0.2) {
          el.currentTime = targetTime;
        }
        if (el.paused) {
          el.play().catch(() => {
            // Browser autoplay policy may block unmuted playback until user gesture
          });
        }
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - targetTime) > 0.04) {
          el.currentTime = targetTime;
        }
      }
    }
  }
}
