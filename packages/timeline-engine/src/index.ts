export {
  generateId,
  createDefaultTransform,
  createDefaultCrop,
  createDefaultColorCorrection,
  createDefaultChromaKey,
  createDefaultAudioProps,
  createDefaultClip,
  createDefaultTrack,
  createEmptyTimeline,
} from './factories.js';

export { evaluateKeyframes } from './keyframes.js';

export {
  computeTimelineDuration,
  recalculateDuration,
  addTrack,
  removeTrack,
  addClip,
  removeClip,
  updateClip,
  moveClip,
  trimClip,
  splitClipAtTime,
  mergeAdjacentClips,
  duplicateClip,
  getActiveClipsAtTime,
  snapTimeToGridOrClips,
  type SnapOptions,
} from './operations.js';

export {
  parseSrt,
  exportSrt,
  srtEntriesToTextClips,
} from './srt.js';
