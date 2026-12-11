import {
  Project,
  ProjectTemplate,
  TimelineState,
} from '@editflow/shared-types';
import {
  createDefaultClip,
  createDefaultTrack,
  createEmptyTimeline,
  recalculateDuration,
} from '@editflow/timeline-engine';

export class HistoryManager<T> {
  private past: T[] = [];
  private future: T[] = [];
  private maxHistory: number;

  constructor(maxHistory = 100) {
    this.maxHistory = maxHistory;
  }

  push(snapshot: T): void {
    this.past.push(structuredClone(snapshot));
    if (this.past.length > this.maxHistory) {
      this.past.shift();
    }
    this.future = [];
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(current: T): T | null {
    if (this.past.length === 0) return null;
    const previous = this.past.pop()!;
    this.future.push(structuredClone(current));
    return previous;
  }

  redo(current: T): T | null {
    if (this.future.length === 0) return null;
    const next = this.future.pop()!;
    this.past.push(structuredClone(current));
    return next;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}

export function createNewProject(
  title: string,
  options?: {
    id?: string;
    width?: number;
    height?: number;
    fps?: 24 | 25 | 30 | 50 | 60;
    template?: ProjectTemplate;
  }
): Project {
  const now = new Date().toISOString();
  if (options?.template) {
    return {
      id: options.id ?? `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      resolution: { ...options.template.resolution },
      fps: options.template.fps,
      backgroundColor: options.template.backgroundColor,
      timeline: structuredClone(options.template.timeline),
      createdAt: now,
      updatedAt: now,
    };
  }

  return {
    id: options?.id ?? `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    resolution: {
      width: options?.width ?? 1920,
      height: options?.height ?? 1080,
      label: '1080p HD',
    },
    fps: options?.fps ?? 30,
    backgroundColor: '#09090b',
    timeline: createEmptyTimeline(true),
    createdAt: now,
    updatedAt: now,
  };
}

export function getBuiltInTemplates(): ProjectTemplate[] {
  const youtubeTimeline = createEmptyTimeline(true);
  const ytTextTrack = youtubeTimeline.tracks.find((t) => t.type === 'text')!;
  const ytStickerTrack = youtubeTimeline.tracks.find((t) => t.type === 'sticker')!;
  youtubeTimeline.clips.push(
    createDefaultClip({
      trackId: ytTextTrack.id,
      type: 'text',
      name: 'Channel Intro Title',
      startSec: 0.3,
      durationSec: 4.5,
      sourceDurationSec: 4.5,
      trimOutSec: 4.5,
      transform: { x: 0, y: -0.15, scale: 1, rotation: 0, flipX: false, flipY: false, opacity: 1 },
      text: {
        text: 'WELCOME TO MY CHANNEL',
        fontFamily: 'Inter, sans-serif',
        fontSize: 72,
        fontWeight: '800',
        color: '#ffffff',
        backgroundColor: 'rgba(99, 102, 241, 0.85)',
        align: 'center',
        animation: 'pop',
      },
    }),
    createDefaultClip({
      trackId: ytTextTrack.id,
      type: 'text',
      name: 'Subtitle Tagline',
      startSec: 1.0,
      durationSec: 3.8,
      sourceDurationSec: 3.8,
      trimOutSec: 3.8,
      transform: { x: 0, y: 0.12, scale: 1, rotation: 0, flipX: false, flipY: false, opacity: 1 },
      text: {
        text: 'Subscribe for weekly tutorials & breakdowns',
        fontFamily: 'Inter, sans-serif',
        fontSize: 34,
        fontWeight: 'bold',
        color: '#e4e4e7',
        align: 'center',
        animation: 'slide-up',
      },
    }),
    createDefaultClip({
      trackId: ytStickerTrack.id,
      type: 'graphic',
      name: 'Subscribe Badge',
      startSec: 1.5,
      durationSec: 3.3,
      sourceDurationSec: 3.3,
      trimOutSec: 3.3,
      transform: { x: 0, y: 0.35, scale: 1, rotation: 0, flipX: false, flipY: false, opacity: 1 },
      graphic: {
        shape: 'badge',
        fillColor: '#ef4444',
        strokeColor: '#ffffff',
        label: 'SUBSCRIBE',
      },
    })
  );

  const reelsTimeline: TimelineState = {
    tracks: [
      createDefaultTrack({ type: 'video', name: 'Main Video', order: 0 }),
      createDefaultTrack({ type: 'text', name: 'Captions', order: 1 }),
      createDefaultTrack({ type: 'sticker', name: 'Stickers', order: 2 }),
      createDefaultTrack({ type: 'audio', name: 'Music', order: 3 }),
    ],
    clips: [],
    markers: [],
    durationSec: 5,
  };
  reelsTimeline.clips.push(
    createDefaultClip({
      trackId: reelsTimeline.tracks[1].id,
      type: 'text',
      name: 'Hook Headline',
      startSec: 0,
      durationSec: 3.5,
      sourceDurationSec: 3.5,
      trimOutSec: 3.5,
      transform: { x: 0, y: -0.25, scale: 1, rotation: 0, flipX: false, flipY: false, opacity: 1 },
      text: {
        text: '3 TIPS YOU NEED TO KNOW',
        fontFamily: 'Inter, sans-serif',
        fontSize: 58,
        fontWeight: '800',
        color: '#facc15',
        strokeColor: '#000000',
        strokeWidth: 6,
        align: 'center',
        animation: 'bounce',
      },
    })
  );

  const promoTimeline = createEmptyTimeline(true);
  const promoText = promoTimeline.tracks.find((t) => t.type === 'text')!;
  promoTimeline.clips.push(
    createDefaultClip({
      trackId: promoText.id,
      type: 'text',
      name: 'Product Launch',
      startSec: 0.2,
      durationSec: 5,
      sourceDurationSec: 5,
      trimOutSec: 5,
      text: {
        text: 'INTRODUCING EDITFLOW',
        fontFamily: 'Inter, sans-serif',
        fontSize: 68,
        fontWeight: '800',
        color: '#38bdf8',
        align: 'center',
        animation: 'fade-in',
      },
    })
  );

  return [
    {
      id: 'tpl_blank_1080p',
      name: 'Blank 1080p Project',
      category: 'Blank',
      description: 'Clean 1920x1080 30fps multi-track canvas ready for your media.',
      resolution: { width: 1920, height: 1080, label: '1080p HD' },
      fps: 30,
      backgroundColor: '#09090b',
      timeline: createEmptyTimeline(true),
    },
    {
      id: 'tpl_youtube_intro',
      name: 'YouTube Channel Intro',
      category: 'YouTube',
      description: '16:9 animated title, tagline, and subscribe badge.',
      resolution: { width: 1920, height: 1080, label: '1080p HD' },
      fps: 30,
      backgroundColor: '#0f172a',
      timeline: recalculateDuration(youtubeTimeline),
    },
    {
      id: 'tpl_reels_vertical',
      name: 'Reels / TikTok Vertical',
      category: 'Reels / TikTok',
      description: '9:16 vertical format (1080x1920) with bold hook caption.',
      resolution: { width: 1080, height: 1920, label: '9:16 Vertical' },
      fps: 30,
      backgroundColor: '#18181b',
      timeline: recalculateDuration(reelsTimeline),
    },
    {
      id: 'tpl_product_promo',
      name: 'Product Launch Promo',
      category: 'Promo',
      description: 'High-contrast 1080p promo layout with animated headline.',
      resolution: { width: 1920, height: 1080, label: '1080p HD' },
      fps: 60,
      backgroundColor: '#020617',
      timeline: recalculateDuration(promoTimeline),
    },
  ];
}

export interface AiSuggestion {
  id: string;
  title: string;
  description: string;
  actionType: 'add-fade' | 'normalize-audio' | 'add-intro-title' | 'trim-silence';
}

export function generateLocalAiSuggestions(timeline: TimelineState): AiSuggestion[] {
  const suggestions: AiSuggestion[] = [];
  const hasText = timeline.clips.some((c) => c.type === 'text');
  const hasAudioWithoutFade = timeline.clips.some(
    (c) => (c.type === 'audio' || c.type === 'video') && c.audio.fadeInSec === 0 && c.audio.fadeOutSec === 0
  );
  const videoClips = timeline.clips.filter((c) => c.type === 'video');

  if (!hasText && timeline.clips.length > 0) {
    suggestions.push({
      id: 'sug_intro_title',
      title: 'Add an Opening Title',
      description: 'Your timeline has no text overlays yet. Adding a 3s animated title boosts viewer retention.',
      actionType: 'add-intro-title',
    });
  }

  if (hasAudioWithoutFade) {
    suggestions.push({
      id: 'sug_audio_fade',
      title: 'Smooth Audio Transitions',
      description: 'Apply a 0.5s fade-in and fade-out to audio clips to prevent abrupt cuts.',
      actionType: 'add-fade',
    });
  }

  if (videoClips.length >= 2) {
    const missingTransition = videoClips.some((c) => c.transitionIn.type === 'none');
    if (missingTransition) {
      suggestions.push({
        id: 'sug_crossfade',
        title: 'Add Crossfade Between Clips',
        description: 'Multiple video clips detected without transitions. A 0.5s crossfade will polish scene changes.',
        actionType: 'normalize-audio',
      });
    }
  }

  return suggestions;
}
