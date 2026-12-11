import type {
  TimelineClip,
  TimelineState,
  TimelineTrack,
} from '@editflow/shared-types';
import {
  buildClipEffectChain,
  clamp,
  computeEffectiveBaseGain,
  createReversedAudioBuffer,
  scheduleFadeEnvelope,
  type ClipEffectChain,
} from './effects';

interface ActivePlaybackNode {
  clipId: string;
  mediaId: string;
  kind: 'buffer' | 'media-element';
  source: AudioBufferSourceNode | MediaElementAudioSourceNode;
  chain: ClipEffectChain;
  ctxStartTime: number;
  timelineStartSec: number;
  speed: number;
  voiceEnhance: boolean;
  reversed: boolean;
  lastBaseGain: number;
  lastFadeIn: number;
  lastFadeOut: number;
}

const SYNC_DRIFT_TOLERANCE_SEC = 0.12;

/**
 * Real-time multi-track Web Audio mixer for timeline playback.
 *
 * Manages an AudioContext, master GainNode, and per-clip playback/effect chains
 * respecting track mute/solo/volume, clip volume/mute/pan/fades/EQ/voiceEnhance.
 */
export class AudioMixer {
  private ctx: AudioContext;
  private masterGain: GainNode;
  private activeNodes = new Map<string, ActivePlaybackNode>();
  private mediaElementSources = new Map<string, MediaElementAudioSourceNode>();
  private reversedBufferCache = new WeakMap<AudioBuffer, AudioBuffer>();
  private disposed = false;

  constructor(audioContext?: AudioContext) {
    const AudioCtx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!audioContext && !AudioCtx) {
      throw new Error('Web Audio API AudioContext is not supported in this environment');
    }

    this.ctx = audioContext ?? new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 1;
    this.masterGain.connect(this.ctx.destination);
  }

  getAudioContext(): AudioContext {
    return this.ctx;
  }

  setMasterVolume(volume: number): void {
    const clamped = clamp(volume, 0, 2);
    this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.015);
  }

  async resume(): Promise<void> {
    if (!this.disposed && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Registers an HTMLMediaElement (e.g. `<video>` or `<audio>`) as a fallback
   * audio source for a `mediaId` when no decoded `AudioBuffer` is provided.
   */
  registerMediaElement(mediaId: string, element: HTMLMediaElement): void {
    if (this.disposed || this.mediaElementSources.has(mediaId)) {
      return;
    }
    const source = this.ctx.createMediaElementSource(element);
    this.mediaElementSources.set(mediaId, source);
  }

  /**
   * Synchronizes real-time audio playback to the given timeline state and playhead time.
   */
  syncToTime(
    timeline: TimelineState,
    timeSec: number,
    isPlaying: boolean,
    audioBuffers: Map<string, AudioBuffer>,
  ): void {
    if (this.disposed) {
      return;
    }

    if (!isPlaying) {
      this.stopAll();
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }

    const trackMap = new Map<string, TimelineTrack>();
    let hasSoloTrack = false;
    for (const track of timeline.tracks) {
      trackMap.set(track.id, track);
      if (track.solo) {
        hasSoloTrack = true;
      }
    }

    const activeClips = new Map<string, TimelineClip>();
    for (const clip of timeline.clips) {
      if (clip.type !== 'audio' && clip.type !== 'video') {
        continue;
      }
      if (!clip.mediaId) {
        continue;
      }
      if (timeSec < clip.startSec || timeSec >= clip.startSec + clip.durationSec) {
        continue;
      }
      if (
        !audioBuffers.has(clip.mediaId) &&
        !this.mediaElementSources.has(clip.mediaId)
      ) {
        continue;
      }
      activeClips.set(clip.id, clip);
    }

    // Stop clips that are no longer active at timeSec.
    for (const clipId of Array.from(this.activeNodes.keys())) {
      if (!activeClips.has(clipId)) {
        this.stopClipNode(clipId);
      }
    }

    const now = this.ctx.currentTime;

    for (const clip of activeClips.values()) {
      const track = trackMap.get(clip.trackId);
      const speed = clamp(clip.speed || 1, 0.25, 4);
      const baseGain = computeEffectiveBaseGain(clip, track, hasSoloTrack);
      const offsetInClip = Math.max(0, timeSec - clip.startSec);
      const existing = this.activeNodes.get(clip.id);

      if (existing) {
        const expectedTime =
          existing.timelineStartSec + (now - existing.ctxStartTime);
        const drift = Math.abs(expectedTime - timeSec);
        const needsRebuild =
          drift > SYNC_DRIFT_TOLERANCE_SEC ||
          existing.speed !== speed ||
          existing.voiceEnhance !== clip.audio.voiceEnhance ||
          existing.reversed !== clip.reversed ||
          existing.mediaId !== clip.mediaId;

        if (!needsRebuild) {
          this.updateExistingNode(existing, clip, baseGain, now, offsetInClip);
          continue;
        }

        this.stopClipNode(clip.id);
      }

      this.startClipNode(clip, baseGain, speed, now, offsetInClip, audioBuffers);
    }
  }

  /**
   * Stops all currently playing clip audio nodes.
   */
  stopAll(): void {
    for (const clipId of Array.from(this.activeNodes.keys())) {
      this.stopClipNode(clipId);
    }
  }

  /**
   * Stops playback and closes the underlying AudioContext.
   */
  async dispose(): Promise<void> {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stopAll();
    this.mediaElementSources.clear();
    await this.ctx.close().catch(() => undefined);
  }

  private updateExistingNode(
    node: ActivePlaybackNode,
    clip: TimelineClip,
    baseGain: number,
    now: number,
    offsetInClip: number,
  ): void {
    node.chain.bassFilter.gain.setTargetAtTime(
      clamp(clip.audio.bassBoost, -12, 12),
      now,
      0.015,
    );
    node.chain.trebleFilter.gain.setTargetAtTime(
      clamp(clip.audio.trebleBoost, -12, 12),
      now,
      0.015,
    );
    node.chain.panner.pan.setTargetAtTime(
      clamp(clip.audio.pan, -1, 1),
      now,
      0.015,
    );

    if (
      node.lastBaseGain !== baseGain ||
      node.lastFadeIn !== clip.audio.fadeInSec ||
      node.lastFadeOut !== clip.audio.fadeOutSec
    ) {
      scheduleFadeEnvelope(
        node.chain.gainNode.gain,
        baseGain,
        now,
        clip.durationSec,
        clip.audio.fadeInSec,
        clip.audio.fadeOutSec,
        offsetInClip,
      );
      node.lastBaseGain = baseGain;
      node.lastFadeIn = clip.audio.fadeInSec;
      node.lastFadeOut = clip.audio.fadeOutSec;
    }
  }

  private startClipNode(
    clip: TimelineClip,
    baseGain: number,
    speed: number,
    now: number,
    offsetInClip: number,
    audioBuffers: Map<string, AudioBuffer>,
  ): void {
    const mediaId = clip.mediaId;
    if (!mediaId) return;

    const chain = buildClipEffectChain(this.ctx, clip, this.masterGain);
    scheduleFadeEnvelope(
      chain.gainNode.gain,
      baseGain,
      now,
      clip.durationSec,
      clip.audio.fadeInSec,
      clip.audio.fadeOutSec,
      offsetInClip,
    );

    const rawBuffer = audioBuffers.get(mediaId);
    if (rawBuffer) {
      const buffer = clip.reversed
        ? this.getReversedBuffer(rawBuffer)
        : rawBuffer;

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = speed;
      source.connect(chain.input);

      const sourceOffset = clamp(
        clip.trimInSec + offsetInClip * speed,
        0,
        Math.max(0, buffer.duration - 0.001),
      );
      const remainingTimeline = Math.max(0.01, clip.durationSec - offsetInClip);
      const remainingSource = Math.min(
        remainingTimeline * speed,
        Math.max(0.001, buffer.duration - sourceOffset),
      );

      source.start(now, sourceOffset, remainingSource);

      const active: ActivePlaybackNode = {
        clipId: clip.id,
        mediaId,
        kind: 'buffer',
        source,
        chain,
        ctxStartTime: now,
        timelineStartSec: clip.startSec + offsetInClip,
        speed,
        voiceEnhance: clip.audio.voiceEnhance,
        reversed: clip.reversed,
        lastBaseGain: baseGain,
        lastFadeIn: clip.audio.fadeInSec,
        lastFadeOut: clip.audio.fadeOutSec,
      };

      source.onended = () => {
        if (this.activeNodes.get(clip.id) === active) {
          chain.dispose();
          this.activeNodes.delete(clip.id);
        }
      };

      this.activeNodes.set(clip.id, active);
      return;
    }

    const mediaSource = this.mediaElementSources.get(mediaId);
    if (mediaSource) {
      mediaSource.connect(chain.input);
      this.activeNodes.set(clip.id, {
        clipId: clip.id,
        mediaId,
        kind: 'media-element',
        source: mediaSource,
        chain,
        ctxStartTime: now,
        timelineStartSec: clip.startSec + offsetInClip,
        speed,
        voiceEnhance: clip.audio.voiceEnhance,
        reversed: clip.reversed,
        lastBaseGain: baseGain,
        lastFadeIn: clip.audio.fadeInSec,
        lastFadeOut: clip.audio.fadeOutSec,
      });
    } else {
      chain.dispose();
    }
  }

  private stopClipNode(clipId: string): void {
    const active = this.activeNodes.get(clipId);
    if (!active) return;

    this.activeNodes.delete(clipId);
    if (active.kind === 'buffer') {
      const bufSource = active.source as AudioBufferSourceNode;
      bufSource.onended = null;
      try {
        bufSource.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        bufSource.disconnect();
      } catch {
        // Ignore
      }
    } else {
      try {
        active.source.disconnect(active.chain.input);
      } catch {
        // Ignore
      }
    }
    active.chain.dispose();
  }

  private getReversedBuffer(buffer: AudioBuffer): AudioBuffer {
    let reversed = this.reversedBufferCache.get(buffer);
    if (!reversed) {
      reversed = createReversedAudioBuffer(this.ctx, buffer);
      this.reversedBufferCache.set(buffer, reversed);
    }
    return reversed;
  }
}
