import type { ClipTransform, Keyframe, KeyframeProperty, TimelineClip } from '@editflow/shared-types';

const KEYFRAME_PROPERTIES: readonly KeyframeProperty[] = ['x', 'y', 'scale', 'rotation', 'opacity'];

function applyEasing(t: number, easing: Keyframe['easing']): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'ease-in':
      return clamped * clamped;
    case 'ease-out':
      return 1 - (1 - clamped) * (1 - clamped);
    case 'ease-in-out':
      return clamped < 0.5
        ? 2 * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    case 'linear':
    default:
      return clamped;
  }
}

/**
 * Evaluates all keyframes on a clip at a given local time (seconds relative to clip start)
 * and returns the interpolated ClipTransform.
 */
export function evaluateKeyframes(clip: TimelineClip, localTimeSec: number): ClipTransform {
  const result: ClipTransform = { ...clip.transform };

  if (!clip.keyframes || clip.keyframes.length === 0) {
    return result;
  }

  for (const prop of KEYFRAME_PROPERTIES) {
    const propFrames = clip.keyframes
      .filter((kf) => kf.property === prop)
      .sort((a, b) => a.timeOffsetSec - b.timeOffsetSec);

    if (propFrames.length === 0) {
      continue;
    }

    if (localTimeSec <= propFrames[0].timeOffsetSec) {
      result[prop] = propFrames[0].value;
      continue;
    }

    const last = propFrames[propFrames.length - 1];
    if (localTimeSec >= last.timeOffsetSec) {
      result[prop] = last.value;
      continue;
    }

    for (let i = 0; i < propFrames.length - 1; i++) {
      const k0 = propFrames[i];
      const k1 = propFrames[i + 1];
      if (localTimeSec >= k0.timeOffsetSec && localTimeSec <= k1.timeOffsetSec) {
        const span = k1.timeOffsetSec - k0.timeOffsetSec;
        const rawT = span > 0 ? (localTimeSec - k0.timeOffsetSec) / span : 0;
        const easedT = applyEasing(rawT, k1.easing);
        result[prop] = k0.value + (k1.value - k0.value) * easedT;
        break;
      }
    }
  }

  result.opacity = Math.max(0, Math.min(1, result.opacity));
  result.scale = Math.max(0.01, result.scale);

  return result;
}
