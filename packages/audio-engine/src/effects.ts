import type { TimelineClip, TimelineTrack } from '@editflow/shared-types';

export interface ClipEffectChain {
  input: AudioNode;
  bassFilter: BiquadFilterNode;
  trebleFilter: BiquadFilterNode;
  panner: StereoPannerNode;
  gainNode: GainNode;
  dispose: () => void;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes the effective base gain for a clip considering clip mute,
 * track mute, track solo state, clip volume, and track volume.
 */
export function computeEffectiveBaseGain(
  clip: TimelineClip,
  track: TimelineTrack | undefined,
  hasSoloTrack: boolean,
): number {
  if (clip.audio.muted) {
    return 0;
  }
  if (track) {
    if (track.muted) {
      return 0;
    }
    if (hasSoloTrack && !track.solo) {
      return 0;
    }
  }

  const clipVol = clamp(clip.audio.volume, 0, 2);
  const trackVol = track ? clamp(track.volume, 0, 2) : 1;
  return clipVol * trackVol;
}

/**
 * Builds the audio processing chain for a clip on any BaseAudioContext
 * (works identically for real-time AudioContext and OfflineAudioContext).
 *
 * Chain:
 *   [voiceEnhance: highpass(100Hz) -> presence(3kHz +4dB) -> compressor]
 *   -> bassFilter(lowshelf 120Hz)
 *   -> trebleFilter(highshelf 6000Hz)
 *   -> StereoPannerNode
 *   -> GainNode (volume & fades)
 *   -> destination
 */
export function buildClipEffectChain(
  ctx: BaseAudioContext,
  clip: TimelineClip,
  destination: AudioNode,
): ClipEffectChain {
  const nodesToDisconnect: AudioNode[] = [];

  const bassFilter = ctx.createBiquadFilter();
  bassFilter.type = 'lowshelf';
  bassFilter.frequency.value = 120;
  bassFilter.gain.value = clamp(clip.audio.bassBoost, -12, 12);

  const trebleFilter = ctx.createBiquadFilter();
  trebleFilter.type = 'highshelf';
  trebleFilter.frequency.value = 6000;
  trebleFilter.gain.value = clamp(clip.audio.trebleBoost, -12, 12);

  const panner = ctx.createStereoPanner();
  panner.pan.value = clamp(clip.audio.pan, -1, 1);

  const gainNode = ctx.createGain();

  let input: AudioNode = bassFilter;

  if (clip.audio.voiceEnhance) {
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 100;
    highpass.Q.value = 0.707;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3000;
    presence.Q.value = 1.0;
    presence.gain.value = 4;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;

    highpass.connect(presence);
    presence.connect(compressor);
    compressor.connect(bassFilter);

    nodesToDisconnect.push(highpass, presence, compressor);
    input = highpass;
  }

  bassFilter.connect(trebleFilter);
  trebleFilter.connect(panner);
  panner.connect(gainNode);
  gainNode.connect(destination);

  nodesToDisconnect.push(bassFilter, trebleFilter, panner, gainNode);

  return {
    input,
    bassFilter,
    trebleFilter,
    panner,
    gainNode,
    dispose: () => {
      for (const node of nodesToDisconnect) {
        try {
          node.disconnect();
        } catch {
          // Ignore already-disconnected nodes
        }
      }
    },
  };
}

/**
 * Schedules linear fade-in and fade-out automation on a GainNode's gain AudioParam.
 * Supports starting mid-clip (`offsetInClipSec > 0`) for real-time seeking.
 */
export function scheduleFadeEnvelope(
  gainParam: AudioParam,
  baseGain: number,
  ctxStartTime: number,
  clipDurationSec: number,
  fadeInSec: number,
  fadeOutSec: number,
  offsetInClipSec = 0,
): void {
  gainParam.cancelScheduledValues(ctxStartTime);

  if (clipDurationSec <= 0 || baseGain <= 0) {
    gainParam.setValueAtTime(0, ctxStartTime);
    return;
  }

  let effectiveFadeIn = Math.max(0, fadeInSec);
  let effectiveFadeOut = Math.max(0, fadeOutSec);

  // Proportionally scale fades if their sum exceeds the clip duration.
  const totalFade = effectiveFadeIn + effectiveFadeOut;
  if (totalFade > clipDurationSec && totalFade > 0) {
    const scale = clipDurationSec / totalFade;
    effectiveFadeIn *= scale;
    effectiveFadeOut *= scale;
  }

  const t0 = clamp(offsetInClipSec, 0, clipDurationSec);
  const fadeOutStart = clipDurationSec - effectiveFadeOut;
  const remainingDuration = clipDurationSec - t0;
  const ctxEndTime = ctxStartTime + remainingDuration;

  const gainAtTime = (t: number): number => {
    let g = baseGain;
    if (effectiveFadeIn > 0 && t < effectiveFadeIn) {
      g *= t / effectiveFadeIn;
    }
    if (effectiveFadeOut > 0 && t > fadeOutStart) {
      g *= Math.max(0, (clipDurationSec - t) / effectiveFadeOut);
    }
    return g;
  };

  gainParam.setValueAtTime(gainAtTime(t0), ctxStartTime);

  if (effectiveFadeIn > 0 && t0 < effectiveFadeIn) {
    const fadeInEndCtx = ctxStartTime + (effectiveFadeIn - t0);
    gainParam.linearRampToValueAtTime(baseGain, fadeInEndCtx);
  }

  if (effectiveFadeOut > 0) {
    if (t0 < fadeOutStart) {
      const fadeOutStartCtx = ctxStartTime + (fadeOutStart - t0);
      gainParam.setValueAtTime(baseGain, fadeOutStartCtx);
    }
    gainParam.linearRampToValueAtTime(0, ctxEndTime);
  }
}

/**
 * Returns a reversed copy of an AudioBuffer for clips with `reversed: true`.
 */
export function createReversedAudioBuffer(
  ctx: BaseAudioContext,
  source: AudioBuffer,
): AudioBuffer {
  const reversed = ctx.createBuffer(
    source.numberOfChannels,
    source.length,
    source.sampleRate,
  );

  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const srcData = source.getChannelData(ch);
    const dstData = reversed.getChannelData(ch);
    const len = srcData.length;
    for (let i = 0; i < len; i++) {
      dstData[i] = srcData[len - 1 - i];
    }
  }

  return reversed;
}
