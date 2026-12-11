import type { TimelineState, TimelineTrack } from '@editflow/shared-types';
import {
  buildClipEffectChain,
  clamp,
  computeEffectiveBaseGain,
  createReversedAudioBuffer,
  scheduleFadeEnvelope,
} from './effects';

/**
 * Renders the entire timeline's audio (all active audio clips and video-clip audio)
 * into a single stereo AudioBuffer using OfflineAudioContext for export.
 *
 * Applies exact fade-in/fade-out, volume, mute/solo, speed, pan, EQ, and voiceEnhance.
 */
export async function renderOfflineAudio(
  timeline: TimelineState,
  audioBuffers: Map<string, AudioBuffer>,
  sampleRate = 44100,
): Promise<AudioBuffer> {
  let maxClipEnd = 0;
  for (const clip of timeline.clips) {
    if (clip.type === 'audio' || clip.type === 'video') {
      const end = clip.startSec + clip.durationSec;
      if (end > maxClipEnd) {
        maxClipEnd = end;
      }
    }
  }

  const totalDurationSec = Math.max(0.1, timeline.durationSec, maxClipEnd);
  const totalFrames = Math.ceil(totalDurationSec * sampleRate);
  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = 1;
  masterGain.connect(offlineCtx.destination);

  const trackMap = new Map<string, TimelineTrack>();
  let hasSoloTrack = false;
  for (const track of timeline.tracks) {
    trackMap.set(track.id, track);
    if (track.solo) {
      hasSoloTrack = true;
    }
  }

  const reversedCache = new WeakMap<AudioBuffer, AudioBuffer>();

  for (const clip of timeline.clips) {
    if (clip.type !== 'audio' && clip.type !== 'video') {
      continue;
    }
    if (!clip.mediaId || clip.durationSec <= 0) {
      continue;
    }

    const rawBuffer = audioBuffers.get(clip.mediaId);
    if (!rawBuffer) {
      continue;
    }

    const track = trackMap.get(clip.trackId);
    const baseGain = computeEffectiveBaseGain(clip, track, hasSoloTrack);
    if (baseGain <= 0) {
      continue;
    }

    let buffer = rawBuffer;
    if (clip.reversed) {
      let cached = reversedCache.get(rawBuffer);
      if (!cached) {
        cached = createReversedAudioBuffer(offlineCtx, rawBuffer);
        reversedCache.set(rawBuffer, cached);
      }
      buffer = cached;
    }

    const speed = clamp(clip.speed || 1, 0.25, 4);
    const startSec = Math.max(0, clip.startSec);
    const sourceOffset = clamp(
      clip.trimInSec,
      0,
      Math.max(0, buffer.duration - 0.001),
    );
    const playSourceDuration = Math.min(
      clip.durationSec * speed,
      Math.max(0.001, buffer.duration - sourceOffset),
    );

    const chain = buildClipEffectChain(offlineCtx, clip, masterGain);
    scheduleFadeEnvelope(
      chain.gainNode.gain,
      baseGain,
      startSec,
      clip.durationSec,
      clip.audio.fadeInSec,
      clip.audio.fadeOutSec,
      0,
    );

    const source = offlineCtx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(chain.input);
    source.start(startSec, sourceOffset, playSourceDuration);
  }

  return offlineCtx.startRendering();
}
