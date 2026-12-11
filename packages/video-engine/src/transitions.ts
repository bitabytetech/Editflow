import type { TimelineClip, TransitionType } from '@editflow/shared-types';

export interface TransitionState {
  opacityMultiplier: number;
  offsetX: number;
  offsetY: number;
  scaleMultiplier: number;
  wipeProgress: number | null; // 0..1 when wipe-left is active
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function applyTransitionEffect(
  type: TransitionType,
  progress: number, // 0 = completely hidden, 1 = fully visible
  isOut: boolean,
  canvasWidth: number,
  canvasHeight: number,
  state: TransitionState
): void {
  const eased = easeInOutQuad(Math.max(0, Math.min(1, progress)));
  const inv = 1 - eased;
  const dir = isOut ? -1 : 1;

  switch (type) {
    case 'crossfade':
      state.opacityMultiplier *= eased;
      break;
    case 'slide-left':
      state.offsetX += inv * canvasWidth * dir;
      break;
    case 'slide-right':
      state.offsetX -= inv * canvasWidth * dir;
      break;
    case 'slide-up':
      state.offsetY += inv * canvasHeight * dir;
      break;
    case 'wipe-left':
      state.wipeProgress = state.wipeProgress === null ? eased : Math.min(state.wipeProgress, eased);
      break;
    case 'zoom-in':
      state.scaleMultiplier *= 0.5 + 0.5 * eased;
      state.opacityMultiplier *= eased;
      break;
    case 'zoom-out':
      state.scaleMultiplier *= 1.5 - 0.5 * eased;
      state.opacityMultiplier *= eased;
      break;
    case 'none':
    default:
      break;
  }
}

/**
 * Computes combined transitionIn and transitionOut adjustments for a clip at localTimeSec.
 */
export function evaluateTransitions(
  clip: TimelineClip,
  localTimeSec: number,
  canvasWidth: number,
  canvasHeight: number
): TransitionState {
  const state: TransitionState = {
    opacityMultiplier: 1,
    offsetX: 0,
    offsetY: 0,
    scaleMultiplier: 1,
    wipeProgress: null,
  };

  if (clip.transitionIn.type !== 'none' && clip.transitionIn.durationSec > 0) {
    const dur = Math.min(clip.transitionIn.durationSec, clip.durationSec);
    if (localTimeSec < dur) {
      const progress = dur > 0 ? localTimeSec / dur : 1;
      applyTransitionEffect(
        clip.transitionIn.type,
        progress,
        false,
        canvasWidth,
        canvasHeight,
        state
      );
    }
  }

  if (clip.transitionOut.type !== 'none' && clip.transitionOut.durationSec > 0) {
    const dur = Math.min(clip.transitionOut.durationSec, clip.durationSec);
    const outStart = clip.durationSec - dur;
    if (localTimeSec > outStart) {
      const progress = dur > 0 ? (clip.durationSec - localTimeSec) / dur : 1;
      applyTransitionEffect(
        clip.transitionOut.type,
        progress,
        true,
        canvasWidth,
        canvasHeight,
        state
      );
    }
  }

  return state;
}
