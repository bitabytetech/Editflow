export type MediaType = 'video' | 'audio' | 'image';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface AuthResponse {
  user: UserProfile;
  token: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  type: MediaType;
  mimeType: string;
  size: number;
  durationSec: number;
  width?: number;
  height?: number;
  url: string;
  thumbnailUrl?: string;
  waveformPeaks?: number[];
  localOnly?: boolean;
  createdAt: string;
}

export type TrackType = 'video' | 'overlay' | 'audio' | 'text' | 'sticker';

export interface ClipTransform {
  x: number; // -1 to 1 normalized offset from center, or pixel offset in canvas space (we use 0 = center)
  y: number;
  scale: number; // 1 = 100%
  rotation: number; // degrees
  flipX: boolean;
  flipY: boolean;
  opacity: number; // 0 to 1
  widthRatio?: number; // optional PiP width ratio (0-1)
  heightRatio?: number;
}

export interface ClipCrop {
  top: number; // 0 to 0.45
  right: number;
  bottom: number;
  left: number;
}

export interface ColorCorrection {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 to 100
  hue: number; // -180 to 180
}

export type FilterPreset =
  | 'none'
  | 'cinematic'
  | 'vintage'
  | 'bw'
  | 'warm'
  | 'cool'
  | 'vivid'
  | 'film-grain'
  | 'glitch'
  | 'blur';

export interface ChromaKeySettings {
  enabled: boolean;
  color: string; // hex e.g. '#00ff00'
  similarity: number; // 0 to 1
  smoothness: number; // 0 to 1
}

export type TransitionType =
  | 'none'
  | 'crossfade'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'wipe-left'
  | 'zoom-in'
  | 'zoom-out';

export interface TransitionConfig {
  type: TransitionType;
  durationSec: number;
}

export type KeyframeProperty = 'x' | 'y' | 'scale' | 'rotation' | 'opacity';

export interface Keyframe {
  id: string;
  timeOffsetSec: number; // relative to clip start
  property: KeyframeProperty;
  value: number;
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface AudioClipProps {
  volume: number; // 0 to 2 (1 = 100%)
  muted: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  pan: number; // -1 to 1
  voiceEnhance: boolean;
  bassBoost: number; // -12 to 12 dB
  trebleBoost: number; // -12 to 12 dB
}

export type TextAnimationType =
  | 'none'
  | 'fade-in'
  | 'slide-up'
  | 'typewriter'
  | 'pop'
  | 'bounce';

export interface TextClipProps {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold' | '800';
  color: string;
  backgroundColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  align: 'left' | 'center' | 'right';
  animation: TextAnimationType;
  isSubtitle?: boolean;
}

export type GraphicShapeType = 'rect' | 'circle' | 'star' | 'arrow' | 'badge' | 'emoji';

export interface GraphicClipProps {
  shape: GraphicShapeType;
  fillColor: string;
  strokeColor?: string;
  label?: string;
  emoji?: string;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  mediaId?: string;
  type: 'video' | 'audio' | 'image' | 'text' | 'graphic';
  name: string;
  startSec: number; // position on timeline
  durationSec: number; // duration on timeline
  trimInSec: number; // offset inside source media
  trimOutSec: number; // end offset inside source media
  sourceDurationSec: number;
  speed: number; // 0.25 to 4
  reversed: boolean;
  freezeFrameSec?: number; // if set, freezes source at this timestamp
  transform: ClipTransform;
  crop: ClipCrop;
  color: ColorCorrection;
  filter: FilterPreset;
  blurAmount: number; // 0 to 20 px
  glitchIntensity: number; // 0 to 1
  vignette: number; // 0 to 1
  chromaKey: ChromaKeySettings;
  transitionIn: TransitionConfig;
  transitionOut: TransitionConfig;
  keyframes: Keyframe[];
  audio: AudioClipProps;
  text?: TextClipProps;
  graphic?: GraphicClipProps;
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  order: number;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  visible: boolean;
  volume: number; // 0 to 2
}

export interface TimelineMarker {
  id: string;
  timeSec: number;
  label: string;
  color: string;
}

export interface TimelineState {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  markers: TimelineMarker[];
  durationSec: number;
}

export interface Resolution {
  width: number;
  height: number;
  label?: string;
}

export interface Project {
  id: string;
  userId?: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  resolution: Resolution;
  fps: 24 | 25 | 30 | 50 | 60;
  backgroundColor: string;
  timeline: TimelineState;
  createdAt: string;
  updatedAt: string;
}

export type ExportFormat = 'mp4' | 'webm';
export type ExportResolutionPreset = '720p' | '1080p' | '1440p' | '4k';

export interface ExportSettings {
  format: ExportFormat;
  resolutionPreset: ExportResolutionPreset;
  width: number;
  height: number;
  fps: 24 | 25 | 30 | 50 | 60;
  videoBitrateMbps: number;
  audioBitrateKbps: number;
  filename: string;
}

export interface ExportProgress {
  phase: 'preparing' | 'rendering-audio' | 'encoding-video' | 'muxing' | 'completed' | 'failed';
  progress: number; // 0 to 100
  currentFrame: number;
  totalFrames: number;
  message: string;
  error?: string;
}

export interface ExportJob {
  id: string;
  projectId: string;
  settings: ExportSettings;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  error?: string;
  createdAt: string;
  completedAt?: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category: 'YouTube' | 'Reels / TikTok' | 'Promo' | 'Tutorial' | 'Blank';
  description: string;
  resolution: Resolution;
  fps: 24 | 25 | 30 | 50 | 60;
  backgroundColor: string;
  timeline: TimelineState;
}

export interface BuiltInMusicTrack {
  id: string;
  title: string;
  artist: string;
  mood: string;
  bpm: number;
  durationSec: number;
  synthPreset: 'lofi-chill' | 'upbeat-pop' | 'cinematic-pad' | 'ambient-pulse' | 'corporate-tech';
}

export interface SrtEntry {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}
