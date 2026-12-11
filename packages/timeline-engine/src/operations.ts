import type {
  TimelineClip,
  TimelineState,
  TimelineTrack,
} from '@editflow/shared-types';
import { createDefaultTrack, generateId } from './factories.js';

const MIN_CLIP_DURATION_SEC = 0.05;
const ADJACENT_TOLERANCE_SEC = 0.05;

function cloneClip(clip: TimelineClip): TimelineClip {
  return {
    ...clip,
    transform: { ...clip.transform },
    crop: { ...clip.crop },
    color: { ...clip.color },
    chromaKey: { ...clip.chromaKey },
    transitionIn: { ...clip.transitionIn },
    transitionOut: { ...clip.transitionOut },
    keyframes: clip.keyframes.map((k) => ({ ...k })),
    audio: { ...clip.audio },
    text: clip.text ? { ...clip.text } : undefined,
    graphic: clip.graphic ? { ...clip.graphic } : undefined,
  };
}

/**
 * Computes total timeline duration from clip end times.
 */
export function computeTimelineDuration(clips: readonly TimelineClip[]): number {
  let maxEnd = 0;
  for (const clip of clips) {
    const end = clip.startSec + clip.durationSec;
    if (end > maxEnd) {
      maxEnd = end;
    }
  }
  return Math.max(0, Number(maxEnd.toFixed(6)));
}

/**
 * Returns a new TimelineState with recalculated durationSec.
 */
export function recalculateDuration(timeline: TimelineState): TimelineState {
  return {
    ...timeline,
    durationSec: computeTimelineDuration(timeline.clips),
  };
}

/**
 * Adds a track to the timeline, sorting tracks by order.
 */
export function addTrack(
  timeline: TimelineState,
  trackOrPartial: TimelineTrack | Partial<TimelineTrack>
): TimelineState {
  const nextOrder =
    trackOrPartial.order ??
    (timeline.tracks.length > 0
      ? Math.max(...timeline.tracks.map((t) => t.order)) + 1
      : 0);

  const track = createDefaultTrack({
    ...trackOrPartial,
    order: nextOrder,
  });

  const tracks = [...timeline.tracks, track].sort((a, b) => a.order - b.order);
  return {
    ...timeline,
    tracks,
  };
}

/**
 * Removes a track and all clips belonging to it, then recalculates duration.
 */
export function removeTrack(timeline: TimelineState, trackId: string): TimelineState {
  const tracks = timeline.tracks.filter((t) => t.id !== trackId);
  const clips = timeline.clips.filter((c) => c.trackId !== trackId);
  return recalculateDuration({
    ...timeline,
    tracks,
    clips,
  });
}

/**
 * Adds a clip to the timeline and recalculates duration.
 */
export function addClip(timeline: TimelineState, clip: TimelineClip): TimelineState {
  const sanitizedClip: TimelineClip = {
    ...cloneClip(clip),
    startSec: Math.max(0, clip.startSec),
    durationSec: Math.max(MIN_CLIP_DURATION_SEC, clip.durationSec),
  };

  return recalculateDuration({
    ...timeline,
    clips: [...timeline.clips, sanitizedClip],
  });
}

/**
 * Removes a clip by ID and recalculates duration.
 */
export function removeClip(timeline: TimelineState, clipId: string): TimelineState {
  const clips = timeline.clips.filter((c) => c.id !== clipId);
  if (clips.length === timeline.clips.length) {
    return timeline;
  }
  return recalculateDuration({
    ...timeline,
    clips,
  });
}

/**
 * Updates properties of a clip by ID and recalculates duration.
 */
export function updateClip(
  timeline: TimelineState,
  clipId: string,
  updates: Partial<TimelineClip>
): TimelineState {
  let found = false;
  const clips = timeline.clips.map((clip) => {
    if (clip.id !== clipId) return clip;
    found = true;
    const merged: TimelineClip = {
      ...clip,
      ...updates,
      id: clip.id,
      transform: updates.transform ? { ...clip.transform, ...updates.transform } : { ...clip.transform },
      crop: updates.crop ? { ...clip.crop, ...updates.crop } : { ...clip.crop },
      color: updates.color ? { ...clip.color, ...updates.color } : { ...clip.color },
      chromaKey: updates.chromaKey ? { ...clip.chromaKey, ...updates.chromaKey } : { ...clip.chromaKey },
      transitionIn: updates.transitionIn ? { ...updates.transitionIn } : { ...clip.transitionIn },
      transitionOut: updates.transitionOut ? { ...updates.transitionOut } : { ...clip.transitionOut },
      keyframes: updates.keyframes ? updates.keyframes.map((k) => ({ ...k })) : clip.keyframes.map((k) => ({ ...k })),
      audio: updates.audio ? { ...clip.audio, ...updates.audio } : { ...clip.audio },
      text: updates.text !== undefined ? (updates.text ? { ...updates.text } : undefined) : (clip.text ? { ...clip.text } : undefined),
      graphic: updates.graphic !== undefined ? (updates.graphic ? { ...updates.graphic } : undefined) : (clip.graphic ? { ...clip.graphic } : undefined),
    };
    merged.startSec = Math.max(0, merged.startSec);
    merged.durationSec = Math.max(MIN_CLIP_DURATION_SEC, merged.durationSec);
    return merged;
  });

  if (!found) return timeline;
  return recalculateDuration({
    ...timeline,
    clips,
  });
}

/**
 * Moves a clip to a new start time (and optionally a different track).
 */
export function moveClip(
  timeline: TimelineState,
  clipId: string,
  newStartSec: number,
  newTrackId?: string
): TimelineState {
  const clampedStart = Math.max(0, newStartSec);
  const updates: Partial<TimelineClip> = { startSec: clampedStart };
  if (newTrackId !== undefined) {
    updates.trackId = newTrackId;
  }
  return updateClip(timeline, clipId, updates);
}

/**
 * Trims a clip's source in/out bounds and updates its timeline duration accordingly.
 * When adjustStartSec is true, changing trimInSec shifts startSec so the out-point stays anchored.
 */
export function trimClip(
  timeline: TimelineState,
  clipId: string,
  trimInSec: number,
  trimOutSec: number,
  adjustStartSec = false
): TimelineState {
  const target = timeline.clips.find((c) => c.id === clipId);
  if (!target) return timeline;

  const speed = Math.max(0.1, target.speed || 1);
  const maxSource = target.type === 'video' || target.type === 'audio'
    ? Math.max(target.sourceDurationSec, trimOutSec)
    : Infinity;

  const minSourceSpan = MIN_CLIP_DURATION_SEC * speed;
  let nextIn = Math.max(0, Math.min(trimInSec, maxSource - minSourceSpan));
  let nextOut = Math.max(nextIn + minSourceSpan, Math.min(trimOutSec, maxSource));

  const nextDuration = Math.max(MIN_CLIP_DURATION_SEC, (nextOut - nextIn) / speed);
  let nextStart = target.startSec;

  if (adjustStartSec) {
    const deltaTimelineSec = (nextIn - target.trimInSec) / speed;
    nextStart = Math.max(0, target.startSec + deltaTimelineSec);
  }

  return updateClip(timeline, clipId, {
    trimInSec: nextIn,
    trimOutSec: nextOut,
    durationSec: nextDuration,
    startSec: nextStart,
  });
}

/**
 * Splits a clip into two clips at the given timeline timestamp.
 */
export function splitClipAtTime(
  timeline: TimelineState,
  clipId: string,
  splitTimeSec: number
): TimelineState {
  const clip = timeline.clips.find((c) => c.id === clipId);
  if (!clip) return timeline;

  const clipEnd = clip.startSec + clip.durationSec;
  if (
    splitTimeSec <= clip.startSec + MIN_CLIP_DURATION_SEC ||
    splitTimeSec >= clipEnd - MIN_CLIP_DURATION_SEC
  ) {
    return timeline;
  }

  const leftDuration = splitTimeSec - clip.startSec;
  const rightDuration = clipEnd - splitTimeSec;
  const speed = Math.max(0.1, clip.speed || 1);
  const leftSourceSpan = leftDuration * speed;

  let leftTrimIn = clip.trimInSec;
  let leftTrimOut = clip.trimInSec + leftSourceSpan;
  let rightTrimIn = leftTrimOut;
  let rightTrimOut = clip.trimOutSec;

  if (clip.reversed) {
    rightTrimIn = clip.trimInSec;
    rightTrimOut = clip.trimOutSec - leftSourceSpan;
    leftTrimIn = rightTrimOut;
    leftTrimOut = clip.trimOutSec;
  }

  const leftKeyframes = clip.keyframes
    .filter((kf) => kf.timeOffsetSec <= leftDuration)
    .map((kf) => ({ ...kf }));

  const rightKeyframes = clip.keyframes
    .filter((kf) => kf.timeOffsetSec > leftDuration)
    .map((kf) => ({
      ...kf,
      id: generateId('kf'),
      timeOffsetSec: kf.timeOffsetSec - leftDuration,
    }));

  const leftClip: TimelineClip = {
    ...cloneClip(clip),
    durationSec: leftDuration,
    trimInSec: leftTrimIn,
    trimOutSec: leftTrimOut,
    transitionOut: { type: 'none', durationSec: 0 },
    keyframes: leftKeyframes,
  };

  const rightClip: TimelineClip = {
    ...cloneClip(clip),
    id: generateId('clip'),
    startSec: splitTimeSec,
    durationSec: rightDuration,
    trimInSec: rightTrimIn,
    trimOutSec: rightTrimOut,
    transitionIn: { type: 'none', durationSec: 0 },
    keyframes: rightKeyframes,
  };

  const clips = timeline.clips.flatMap((c) => (c.id === clipId ? [leftClip, rightClip] : [c]));
  return recalculateDuration({
    ...timeline,
    clips,
  });
}

/**
 * Merges two adjacent clips on the same track with compatible type/media.
 */
export function mergeAdjacentClips(
  timeline: TimelineState,
  clipIdA: string,
  clipIdB: string
): TimelineState {
  if (clipIdA === clipIdB) return timeline;
  const clipA = timeline.clips.find((c) => c.id === clipIdA);
  const clipB = timeline.clips.find((c) => c.id === clipIdB);
  if (!clipA || !clipB) return timeline;
  if (clipA.trackId !== clipB.trackId || clipA.type !== clipB.type) return timeline;
  if (clipA.mediaId !== clipB.mediaId) return timeline;

  const [first, second] = clipA.startSec <= clipB.startSec ? [clipA, clipB] : [clipB, clipA];
  const firstEnd = first.startSec + first.durationSec;

  if (Math.abs(second.startSec - firstEnd) > ADJACENT_TOLERANCE_SEC) {
    return timeline;
  }

  const combinedDuration = second.startSec + second.durationSec - first.startSec;
  const shiftedSecondKeyframes = second.keyframes.map((kf) => ({
    ...kf,
    id: generateId('kf'),
    timeOffsetSec: kf.timeOffsetSec + (second.startSec - first.startSec),
  }));

  const merged: TimelineClip = {
    ...cloneClip(first),
    durationSec: Math.max(MIN_CLIP_DURATION_SEC, combinedDuration),
    trimInSec: first.reversed ? second.trimInSec : first.trimInSec,
    trimOutSec: first.reversed ? first.trimOutSec : second.trimOutSec,
    transitionOut: { ...second.transitionOut },
    keyframes: [...first.keyframes.map((k) => ({ ...k })), ...shiftedSecondKeyframes],
  };

  const clips = timeline.clips
    .filter((c) => c.id !== second.id)
    .map((c) => (c.id === first.id ? merged : c));

  return recalculateDuration({
    ...timeline,
    clips,
  });
}

/**
 * Duplicates a clip, placing the copy immediately after the original (or offset by offsetSec).
 */
export function duplicateClip(
  timeline: TimelineState,
  clipId: string,
  offsetSec = 0
): TimelineState {
  const original = timeline.clips.find((c) => c.id === clipId);
  if (!original) return timeline;

  const copy: TimelineClip = {
    ...cloneClip(original),
    id: generateId('clip'),
    name: `${original.name} (Copy)`,
    startSec: Math.max(0, original.startSec + original.durationSec + offsetSec),
    keyframes: original.keyframes.map((kf) => ({ ...kf, id: generateId('kf') })),
  };

  return addClip(timeline, copy);
}

/**
 * Returns all clips active at the given timeline timestamp, ordered by track order.
 */
export function getActiveClipsAtTime(
  timeline: TimelineState,
  timeSec: number,
  options?: { visibleOnly?: boolean }
): TimelineClip[] {
  const trackMap = new Map<string, TimelineTrack>();
  for (const track of timeline.tracks) {
    trackMap.set(track.id, track);
  }

  const active = timeline.clips.filter((clip) => {
    if (timeSec < clip.startSec || timeSec >= clip.startSec + clip.durationSec) {
      return false;
    }
    if (options?.visibleOnly) {
      const track = trackMap.get(clip.trackId);
      if (track && !track.visible) return false;
    }
    return true;
  });

  return active.sort((a, b) => {
    const orderA = trackMap.get(a.trackId)?.order ?? 0;
    const orderB = trackMap.get(b.trackId)?.order ?? 0;
    return orderA - orderB;
  });
}

export interface SnapOptions {
  gridStepSec?: number;
  snapThresholdSec?: number;
  excludeClipId?: string;
  playheadSec?: number;
}

/**
 * Snaps a candidate timestamp to the nearest clip edge, marker, playhead, or grid line
 * within snapThresholdSec.
 */
export function snapTimeToGridOrClips(
  timeSec: number,
  timeline: TimelineState,
  options: SnapOptions = {}
): number {
  const threshold = options.snapThresholdSec ?? 0.15;
  const clamped = Math.max(0, timeSec);

  const candidates: number[] = [0];

  for (const clip of timeline.clips) {
    if (clip.id === options.excludeClipId) continue;
    candidates.push(clip.startSec, clip.startSec + clip.durationSec);
  }

  for (const marker of timeline.markers) {
    candidates.push(marker.timeSec);
  }

  if (options.playheadSec !== undefined) {
    candidates.push(options.playheadSec);
  }

  if (options.gridStepSec && options.gridStepSec > 0) {
    const nearestGrid = Math.round(clamped / options.gridStepSec) * options.gridStepSec;
    candidates.push(nearestGrid);
  }

  let best = clamped;
  let bestDist = threshold;

  for (const candidate of candidates) {
    const dist = Math.abs(clamped - candidate);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }

  return Math.max(0, best);
}
