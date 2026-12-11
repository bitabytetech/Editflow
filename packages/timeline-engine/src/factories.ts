import type {
  AudioClipProps,
  ChromaKeySettings,
  ClipCrop,
  ClipTransform,
  ColorCorrection,
  TimelineClip,
  TimelineState,
  TimelineTrack,
} from '@editflow/shared-types';

/**
 * Generates a unique identifier using crypto.randomUUID when available.
 */
export function generateId(prefix = 'ef'): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`;
}

export function createDefaultTransform(overrides?: Partial<ClipTransform>): ClipTransform {
  return {
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    flipX: false,
    flipY: false,
    opacity: 1,
    ...overrides,
  };
}

export function createDefaultCrop(overrides?: Partial<ClipCrop>): ClipCrop {
  return {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    ...overrides,
  };
}

export function createDefaultColorCorrection(overrides?: Partial<ColorCorrection>): ColorCorrection {
  return {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    hue: 0,
    ...overrides,
  };
}

export function createDefaultChromaKey(overrides?: Partial<ChromaKeySettings>): ChromaKeySettings {
  return {
    enabled: false,
    color: '#00ff00',
    similarity: 0.25,
    smoothness: 0.1,
    ...overrides,
  };
}

export function createDefaultAudioProps(overrides?: Partial<AudioClipProps>): AudioClipProps {
  return {
    volume: 1,
    muted: false,
    fadeInSec: 0,
    fadeOutSec: 0,
    pan: 0,
    voiceEnhance: false,
    bassBoost: 0,
    trebleBoost: 0,
    ...overrides,
  };
}

/**
 * Creates a TimelineClip with sensible defaults for all properties.
 */
export function createDefaultClip(overrides: Partial<TimelineClip> = {}): TimelineClip {
  const type = overrides.type ?? 'video';
  const durationSec = overrides.durationSec ?? 5;
  const sourceDurationSec = overrides.sourceDurationSec ?? durationSec;
  const trimInSec = overrides.trimInSec ?? 0;
  const trimOutSec = overrides.trimOutSec ?? sourceDurationSec;

  const base: TimelineClip = {
    id: overrides.id ?? generateId('clip'),
    trackId: overrides.trackId ?? 'track-video-1',
    mediaId: overrides.mediaId,
    type,
    name: overrides.name ?? `New ${type.charAt(0).toUpperCase() + type.slice(1)} Clip`,
    startSec: overrides.startSec ?? 0,
    durationSec,
    trimInSec,
    trimOutSec,
    sourceDurationSec,
    speed: overrides.speed ?? 1,
    reversed: overrides.reversed ?? false,
    freezeFrameSec: overrides.freezeFrameSec,
    transform: createDefaultTransform(overrides.transform),
    crop: createDefaultCrop(overrides.crop),
    color: createDefaultColorCorrection(overrides.color),
    filter: overrides.filter ?? 'none',
    blurAmount: overrides.blurAmount ?? 0,
    glitchIntensity: overrides.glitchIntensity ?? 0,
    vignette: overrides.vignette ?? 0,
    chromaKey: createDefaultChromaKey(overrides.chromaKey),
    transitionIn: overrides.transitionIn ? { ...overrides.transitionIn } : { type: 'none', durationSec: 0 },
    transitionOut: overrides.transitionOut ? { ...overrides.transitionOut } : { type: 'none', durationSec: 0 },
    keyframes: overrides.keyframes ? overrides.keyframes.map((k) => ({ ...k })) : [],
    audio: createDefaultAudioProps(overrides.audio),
    text: overrides.text ? { ...overrides.text } : undefined,
    graphic: overrides.graphic ? { ...overrides.graphic } : undefined,
  };

  if (type === 'text' && !base.text) {
    base.text = {
      text: 'Text',
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 48,
      fontWeight: 'bold',
      color: '#ffffff',
      align: 'center',
      animation: 'none',
    };
  }

  if (type === 'graphic' && !base.graphic) {
    base.graphic = {
      shape: 'rect',
      fillColor: '#3b82f6',
    };
  }

  return base;
}

/**
 * Creates a TimelineTrack with sensible defaults.
 */
export function createDefaultTrack(overrides: Partial<TimelineTrack> = {}): TimelineTrack {
  const type = overrides.type ?? 'video';
  return {
    id: overrides.id ?? generateId('track'),
    name: overrides.name ?? `${type.charAt(0).toUpperCase() + type.slice(1)} Track`,
    type,
    order: overrides.order ?? 0,
    muted: overrides.muted ?? false,
    solo: overrides.solo ?? false,
    locked: overrides.locked ?? false,
    visible: overrides.visible ?? true,
    volume: overrides.volume ?? 1,
  };
}

/**
 * Creates an empty TimelineState (optionally populated with standard starter tracks).
 */
export function createEmptyTimeline(withDefaultTracks = false): TimelineState {
  if (!withDefaultTracks) {
    return {
      tracks: [],
      clips: [],
      markers: [],
      durationSec: 0,
    };
  }

  return {
    tracks: [
      createDefaultTrack({ id: 'track-video-1', name: 'Video 1', type: 'video', order: 0 }),
      createDefaultTrack({ id: 'track-overlay-1', name: 'Overlay 1', type: 'overlay', order: 1 }),
      createDefaultTrack({ id: 'track-sticker-1', name: 'Stickers', type: 'sticker', order: 2 }),
      createDefaultTrack({ id: 'track-text-1', name: 'Text / Subtitles', type: 'text', order: 3 }),
      createDefaultTrack({ id: 'track-audio-1', name: 'Audio 1', type: 'audio', order: 4 }),
    ],
    clips: [],
    markers: [],
    durationSec: 0,
  };
}
