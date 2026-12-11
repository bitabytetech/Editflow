export {
  type MediaElement,
  type MediaElementMap,
  type Canvas2DContext,
  type CompositeFrameOptions,
  type ScratchSurface,
  createScratchSurface,
} from './types.js';

export { buildCanvasFilterString, applyClipPostEffects } from './filters.js';
export { evaluateTransitions, type TransitionState } from './transitions.js';
export { renderTextClip } from './textRenderer.js';
export { renderGraphicClip } from './graphicRenderer.js';
export { CompositeFrame } from './compositor.js';
export {
  computeClipSourceTime,
  PreviewPlayer,
  type PreviewPlayerOptions,
} from './previewPlayer.js';
