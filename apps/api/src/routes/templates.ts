import { Router, type Request, type Response } from 'express';
import type {
  AudioClipProps,
  ChromaKeySettings,
  ClipCrop,
  ClipTransform,
  ColorCorrection,
  ProjectTemplate,
  TimelineClip,
  TimelineTrack,
} from '@editflow/shared-types';

const router = Router();

const DEFAULT_TRANSFORM: ClipTransform = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
  opacity: 1,
};

const DEFAULT_CROP: ClipCrop = { top: 0, right: 0, bottom: 0, left: 0 };

const DEFAULT_COLOR: ColorCorrection = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  hue: 0,
};

const DEFAULT_CHROMA: ChromaKeySettings = {
  enabled: false,
  color: '#00ff00',
  similarity: 0.35,
  smoothness: 0.1,
};

const DEFAULT_AUDIO: AudioClipProps = {
  volume: 1,
  muted: false,
  fadeInSec: 0,
  fadeOutSec: 0,
  pan: 0,
  voiceEnhance: false,
  bassBoost: 0,
  trebleBoost: 0,
};

function makeTrack(
  id: string,
  name: string,
  type: TimelineTrack['type'],
  order: number
): TimelineTrack {
  return {
    id,
    name,
    type,
    order,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    volume: 1,
  };
}

function makeClip(
  overrides: Partial<TimelineClip> &
    Pick<TimelineClip, 'id' | 'trackId' | 'type' | 'name' | 'startSec' | 'durationSec'>
): TimelineClip {
  const { durationSec } = overrides;
  return {
    trimInSec: 0,
    trimOutSec: durationSec,
    sourceDurationSec: durationSec,
    speed: 1,
    reversed: false,
    transform: { ...DEFAULT_TRANSFORM, ...overrides.transform },
    crop: { ...DEFAULT_CROP, ...overrides.crop },
    color: { ...DEFAULT_COLOR, ...overrides.color },
    filter: 'none',
    blurAmount: 0,
    glitchIntensity: 0,
    vignette: 0,
    chromaKey: { ...DEFAULT_CHROMA, ...overrides.chromaKey },
    transitionIn: { type: 'none', durationSec: 0 },
    transitionOut: { type: 'none', durationSec: 0 },
    keyframes: [],
    audio: { ...DEFAULT_AUDIO, ...overrides.audio },
    ...overrides,
  };
}

const STARTER_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl-youtube-intro',
    name: 'YouTube Intro 16:9',
    category: 'YouTube',
    description:
      'High-energy 1080p widescreen opener with animated channel title, tagline, badge accent, and intro beat markers.',
    resolution: { width: 1920, height: 1080, label: '1080p' },
    fps: 30,
    backgroundColor: '#090d16',
    timeline: {
      tracks: [
        makeTrack('yt-v1', 'Video 1', 'video', 0),
        makeTrack('yt-o1', 'Overlay 1', 'overlay', 1),
        makeTrack('yt-t1', 'Text 1', 'text', 2),
        makeTrack('yt-a1', 'Audio 1', 'audio', 3),
      ],
      clips: [
        makeClip({
          id: 'yt-clip-bg',
          trackId: 'yt-v1',
          type: 'graphic',
          name: 'Backdrop Banner',
          startSec: 0,
          durationSec: 8,
          filter: 'cinematic',
          vignette: 0.35,
          transitionIn: { type: 'crossfade', durationSec: 0.5 },
          transitionOut: { type: 'crossfade', durationSec: 0.6 },
          graphic: {
            shape: 'rect',
            fillColor: '#131b2e',
            strokeColor: '#3b82f6',
          },
        }),
        makeClip({
          id: 'yt-clip-badge',
          trackId: 'yt-o1',
          type: 'graphic',
          name: 'Subscribe Badge',
          startSec: 1.5,
          durationSec: 5.5,
          transform: { ...DEFAULT_TRANSFORM, x: 0, y: 0.28, scale: 0.85 },
          transitionIn: { type: 'zoom-in', durationSec: 0.4 },
          graphic: {
            shape: 'badge',
            fillColor: '#ef4444',
            label: 'SUBSCRIBE',
          },
        }),
        makeClip({
          id: 'yt-clip-title',
          trackId: 'yt-t1',
          type: 'text',
          name: 'Channel Title',
          startSec: 0.4,
          durationSec: 6.8,
          transform: { ...DEFAULT_TRANSFORM, x: 0, y: -0.08 },
          transitionIn: { type: 'slide-up', durationSec: 0.45 },
          transitionOut: { type: 'crossfade', durationSec: 0.4 },
          text: {
            text: 'YOUR CHANNEL NAME',
            fontFamily: 'Inter',
            fontSize: 84,
            fontWeight: '800',
            color: '#ffffff',
            strokeColor: '#3b82f6',
            strokeWidth: 2,
            align: 'center',
            animation: 'pop',
          },
        }),
      ],
      markers: [
        { id: 'yt-m1', timeSec: 0.4, label: 'Title Reveal', color: '#3b82f6' },
        { id: 'yt-m2', timeSec: 1.5, label: 'CTA Drop', color: '#ef4444' },
        { id: 'yt-m3', timeSec: 7.4, label: 'Main Content Cut', color: '#10b981' },
      ],
      durationSec: 10,
    },
  },
  {
    id: 'tpl-reels-vertical',
    name: 'Reels / TikTok Vertical 9:16',
    category: 'Reels / TikTok',
    description:
      'Vertical 1080x1920 short-form template with bold hook headline, dynamic subtitle styling, and beat markers.',
    resolution: { width: 1080, height: 1920, label: '9:16 Vertical' },
    fps: 30,
    backgroundColor: '#0f0a1a',
    timeline: {
      tracks: [
        makeTrack('rl-v1', 'Video 1', 'video', 0),
        makeTrack('rl-t1', 'Hook & Captions', 'text', 1),
        makeTrack('rl-s1', 'Stickers', 'sticker', 2),
        makeTrack('rl-a1', 'Audio 1', 'audio', 3),
      ],
      clips: [
        makeClip({
          id: 'rl-clip-bg',
          trackId: 'rl-v1',
          type: 'graphic',
          name: 'Vertical Canvas',
          startSec: 0,
          durationSec: 15,
          filter: 'vivid',
          graphic: {
            shape: 'rect',
            fillColor: '#1e1136',
          },
        }),
        makeClip({
          id: 'rl-clip-hook',
          trackId: 'rl-t1',
          type: 'text',
          name: '3-Second Hook',
          startSec: 0,
          durationSec: 3.5,
          transform: { ...DEFAULT_TRANSFORM, x: 0, y: -0.22 },
          text: {
            text: 'WAIT FOR THE END 👀',
            fontFamily: 'Inter',
            fontSize: 64,
            fontWeight: '800',
            color: '#facc15',
            backgroundColor: '#111827cc',
            align: 'center',
            animation: 'bounce',
          },
        }),
        makeClip({
          id: 'rl-clip-sub',
          trackId: 'rl-t1',
          type: 'text',
          name: 'Dynamic Caption',
          startSec: 3.5,
          durationSec: 10.5,
          transform: { ...DEFAULT_TRANSFORM, x: 0, y: 0.25 },
          text: {
            text: 'Drop your main story or tips here',
            fontFamily: 'Inter',
            fontSize: 48,
            fontWeight: 'bold',
            color: '#ffffff',
            backgroundColor: '#000000aa',
            align: 'center',
            animation: 'slide-up',
            isSubtitle: true,
          },
        }),
      ],
      markers: [
        { id: 'rl-m1', timeSec: 0, label: 'Hook', color: '#facc15' },
        { id: 'rl-m2', timeSec: 3.5, label: 'Beat Switch', color: '#ec4899' },
        { id: 'rl-m3', timeSec: 12, label: 'Loop Point', color: '#8b5cf6' },
      ],
      durationSec: 15,
    },
  },
  {
    id: 'tpl-product-promo',
    name: 'Product Promo 16:9',
    category: 'Promo',
    description:
      'Crisp 60fps commercial showcase with feature callouts, spotlight badge, and high-converting end card.',
    resolution: { width: 1920, height: 1080, label: '1080p 60fps' },
    fps: 60,
    backgroundColor: '#0b111e',
    timeline: {
      tracks: [
        makeTrack('pr-v1', 'Main Footage', 'video', 0),
        makeTrack('pr-o1', 'Product Graphics', 'overlay', 1),
        makeTrack('pr-t1', 'Headlines', 'text', 2),
        makeTrack('pr-a1', 'Music & SFX', 'audio', 3),
      ],
      clips: [
        makeClip({
          id: 'pr-clip-hero',
          trackId: 'pr-v1',
          type: 'graphic',
          name: 'Hero Showcase Card',
          startSec: 0,
          durationSec: 12,
          transitionIn: { type: 'zoom-in', durationSec: 0.5 },
          transitionOut: { type: 'crossfade', durationSec: 0.5 },
          graphic: {
            shape: 'rect',
            fillColor: '#111c33',
            strokeColor: '#38bdf8',
          },
        }),
        makeClip({
          id: 'pr-clip-tag',
          trackId: 'pr-o1',
          type: 'graphic',
          name: 'New Release Pill',
          startSec: 0.5,
          durationSec: 4,
          transform: { ...DEFAULT_TRANSFORM, x: 0, y: -0.28, scale: 0.9 },
          graphic: {
            shape: 'badge',
            fillColor: '#0ea5e9',
            label: 'NEW RELEASE',
          },
        }),
        makeClip({
          id: 'pr-clip-headline',
          trackId: 'pr-t1',
          type: 'text',
          name: 'Product Headline',
          startSec: 0.8,
          durationSec: 5.5,
          text: {
            text: 'INTRODUCING EDITFLOW PRO',
            fontFamily: 'Inter',
            fontSize: 72,
            fontWeight: '800',
            color: '#f8fafc',
            align: 'center',
            animation: 'fade-in',
          },
        }),
        makeClip({
          id: 'pr-clip-cta',
          trackId: 'pr-t1',
          type: 'text',
          name: 'End Card CTA',
          startSec: 7,
          durationSec: 5,
          transitionIn: { type: 'slide-up', durationSec: 0.35 },
          text: {
            text: 'TRY IT FREE TODAY →',
            fontFamily: 'Inter',
            fontSize: 64,
            fontWeight: '800',
            color: '#38bdf8',
            align: 'center',
            animation: 'pop',
          },
        }),
      ],
      markers: [
        { id: 'pr-m1', timeSec: 0.5, label: 'Product Reveal', color: '#38bdf8' },
        { id: 'pr-m2', timeSec: 7, label: 'Call To Action', color: '#22c55e' },
      ],
      durationSec: 12,
    },
  },
  {
    id: 'tpl-tutorial-pip',
    name: 'Tutorial PiP 16:9',
    category: 'Tutorial',
    description:
      'Screen-recording layout with Picture-in-Picture webcam overlay track, lower-third callout, and chapter markers.',
    resolution: { width: 1920, height: 1080, label: '1080p' },
    fps: 30,
    backgroundColor: '#111827',
    timeline: {
      tracks: [
        makeTrack('tu-v1', 'Screen Capture', 'video', 0),
        makeTrack('tu-o1', 'Webcam PiP', 'overlay', 1),
        makeTrack('tu-t1', 'Step Callouts', 'text', 2),
        makeTrack('tu-a1', 'Voiceover', 'audio', 3),
      ],
      clips: [
        makeClip({
          id: 'tu-clip-screen',
          trackId: 'tu-v1',
          type: 'graphic',
          name: 'Screen Recording Placeholder',
          startSec: 0,
          durationSec: 20,
          graphic: {
            shape: 'rect',
            fillColor: '#1f2937',
            strokeColor: '#4b5563',
          },
        }),
        makeClip({
          id: 'tu-clip-pip',
          trackId: 'tu-o1',
          type: 'graphic',
          name: 'Webcam PiP Frame',
          startSec: 0,
          durationSec: 20,
          transform: {
            ...DEFAULT_TRANSFORM,
            x: 0.34,
            y: 0.28,
            scale: 1,
            widthRatio: 0.24,
            heightRatio: 0.24,
          },
          graphic: {
            shape: 'rect',
            fillColor: '#374151',
            strokeColor: '#60a5fa',
          },
        }),
        makeClip({
          id: 'tu-clip-step1',
          trackId: 'tu-t1',
          type: 'text',
          name: 'Step 1 Lower Third',
          startSec: 0.5,
          durationSec: 6,
          transform: { ...DEFAULT_TRANSFORM, x: -0.25, y: 0.34 },
          text: {
            text: 'Step 1: Import your media clips',
            fontFamily: 'Inter',
            fontSize: 38,
            fontWeight: 'bold',
            color: '#ffffff',
            backgroundColor: '#1d4ed8dd',
            align: 'left',
            animation: 'slide-up',
          },
        }),
      ],
      markers: [
        { id: 'tu-m1', timeSec: 0.5, label: 'Step 1', color: '#60a5fa' },
        { id: 'tu-m2', timeSec: 10, label: 'Step 2', color: '#34d399' },
      ],
      durationSec: 20,
    },
  },
  {
    id: 'tpl-blank-1080p',
    name: 'Blank 1080p',
    category: 'Blank',
    description:
      'Clean Full HD 1920x1080 timeline with standard Video, Overlay, Text, and Audio tracks ready for your footage.',
    resolution: { width: 1920, height: 1080, label: '1080p' },
    fps: 30,
    backgroundColor: '#000000',
    timeline: {
      tracks: [
        makeTrack('bl-v1', 'Video 1', 'video', 0),
        makeTrack('bl-o1', 'Overlay 1', 'overlay', 1),
        makeTrack('bl-t1', 'Text 1', 'text', 2),
        makeTrack('bl-a1', 'Audio 1', 'audio', 3),
      ],
      clips: [],
      markers: [],
      durationSec: 30,
    },
  },
];

router.get('/', (_req: Request, res: Response): void => {
  res.json({ templates: STARTER_TEMPLATES });
});

export default router;
