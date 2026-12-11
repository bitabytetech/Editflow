export {
  extractWaveformPeaks,
  computePeaksFromAudioBuffer,
} from './waveform';

export {
  BUILT_IN_MUSIC_TRACKS,
  synthesizeMusicBuffer,
} from './musicSynth';

export { AudioMixer } from './mixer';

export { renderOfflineAudio } from './offlineRenderer';

export {
  VoiceoverRecorder,
  type VoiceoverRecordingResult,
} from './voiceoverRecorder';

export {
  buildClipEffectChain,
  computeEffectiveBaseGain,
  scheduleFadeEnvelope,
  createReversedAudioBuffer,
  type ClipEffectChain,
} from './effects';
