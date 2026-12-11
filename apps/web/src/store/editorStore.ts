'use client';

import { create } from 'zustand';
import type {
  Keyframe,
  KeyframeProperty,
  MediaAsset,
  Project,
  TimelineClip,
  TimelineState,
  TimelineTrack,
  TrackType,
} from '@editflow/shared-types';
import { HistoryManager } from '@editflow/editor-core';
import {
  addClip as engineAddClip,
  addTrack as engineAddTrack,
  createDefaultClip,
  duplicateClip as engineDuplicateClip,
  generateId,
  mergeAdjacentClips as engineMergeAdjacentClips,
  moveClip as engineMoveClip,
  recalculateDuration,
  removeClip as engineRemoveClip,
  removeTrack as engineRemoveTrack,
  splitClipAtTime as engineSplitClipAtTime,
  trimClip as engineTrimClip,
  updateClip as engineUpdateClip,
} from '@editflow/timeline-engine';

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'offline';

interface EditorState {
  project: Project | null;
  selectedClipId: string | null;
  playheadSec: number;
  isPlaying: boolean;
  zoomPxPerSec: number;
  snapEnabled: boolean;
  saveStatus: SaveStatus;
  history: HistoryManager<TimelineState>;
  canUndo: boolean;
  canRedo: boolean;

  mediaAssets: MediaAsset[];
  mediaElements: Map<string, HTMLVideoElement | HTMLImageElement>;
  audioBuffers: Map<string, AudioBuffer>;

  setProject: (project: Project) => void;
  updateProjectMeta: (patch: Partial<Pick<Project, 'title' | 'description' | 'resolution' | 'fps' | 'backgroundColor'>>) => void;
  setSelectedClipId: (id: string | null) => void;
  setPlayheadSec: (sec: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setZoomPxPerSec: (zoom: number) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setSaveStatus: (status: SaveStatus) => void;

  registerMediaAsset: (
    asset: MediaAsset,
    element?: HTMLVideoElement | HTMLImageElement,
    audioBuffer?: AudioBuffer
  ) => void;
  removeMediaAsset: (mediaId: string) => void;
  setMediaAssets: (assets: MediaAsset[]) => void;

  applyTimeline: (nextTimeline: TimelineState, recordHistory?: boolean) => void;
  addClip: (clip: TimelineClip) => void;
  addClipFromMedia: (asset: MediaAsset, startSec?: number) => void;
  moveClip: (clipId: string, newStartSec: number, newTrackId?: string, recordHistory?: boolean) => void;
  trimClip: (
    clipId: string,
    trimInSec: number,
    trimOutSec: number,
    adjustStartSec?: boolean,
    recordHistory?: boolean
  ) => void;
  splitAtPlayhead: (clipId?: string) => void;
  mergeSelected: () => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  updateClip: (clipId: string, patch: Partial<TimelineClip>, recordHistory?: boolean) => void;
  commitHistorySnapshot: (beforeTimeline: TimelineState) => void;

  addTrack: (type: TrackType, name?: string) => void;
  removeTrack: (trackId: string) => void;
  toggleTrackMute: (trackId: string) => void;
  toggleTrackSolo: (trackId: string) => void;
  toggleTrackLock: (trackId: string) => void;
  toggleTrackVisible: (trackId: string) => void;
  setTrackVolume: (trackId: string, volume: number) => void;

  addKeyframe: (clipId: string, property: KeyframeProperty, value: number, timeOffsetSec?: number) => void;
  removeKeyframe: (clipId: string, keyframeId: string) => void;

  undo: () => void;
  redo: () => void;
}

function findTargetTrack(tracks: TimelineTrack[], clipType: TimelineClip['type']): TimelineTrack | undefined {
  if (clipType === 'audio') {
    return tracks.find((t) => t.type === 'audio' && !t.locked) ?? tracks.find((t) => t.type === 'audio');
  }
  if (clipType === 'text') {
    return tracks.find((t) => t.type === 'text' && !t.locked) ?? tracks.find((t) => t.type === 'text');
  }
  if (clipType === 'graphic') {
    return (
      tracks.find((t) => t.type === 'sticker' && !t.locked) ??
      tracks.find((t) => t.type === 'overlay' && !t.locked) ??
      tracks.find((t) => t.type === 'video' && !t.locked)
    );
  }
  if (clipType === 'image') {
    return (
      tracks.find((t) => t.type === 'overlay' && !t.locked) ??
      tracks.find((t) => t.type === 'video' && !t.locked)
    );
  }
  return tracks.find((t) => t.type === 'video' && !t.locked) ?? tracks[0];
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  selectedClipId: null,
  playheadSec: 0,
  isPlaying: false,
  zoomPxPerSec: 40,
  snapEnabled: true,
  saveStatus: 'saved',
  history: new HistoryManager<TimelineState>(100),
  canUndo: false,
  canRedo: false,

  mediaAssets: [],
  mediaElements: new Map(),
  audioBuffers: new Map(),

  setProject: (project) => {
    const history = new HistoryManager<TimelineState>(100);
    set({
      project,
      selectedClipId: null,
      playheadSec: 0,
      isPlaying: false,
      history,
      canUndo: false,
      canRedo: false,
      saveStatus: 'saved',
    });
  },

  updateProjectMeta: (patch) => {
    const { project } = get();
    if (!project) return;
    set({
      project: {
        ...project,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
      saveStatus: 'unsaved',
    });
  },

  setSelectedClipId: (id) => set({ selectedClipId: id }),
  setPlayheadSec: (sec) => {
    const { project } = get();
    const maxSec = Math.max(30, (project?.timeline.durationSec ?? 30) + 10);
    set({ playheadSec: Math.max(0, Math.min(sec, maxSec)) });
  },
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setZoomPxPerSec: (zoom) => set({ zoomPxPerSec: Math.max(10, Math.min(200, zoom)) }),
  setSnapEnabled: (enabled) => set({ snapEnabled: enabled }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),

  registerMediaAsset: (asset, element, audioBuffer) => {
    set((state) => {
      const exists = state.mediaAssets.some((a) => a.id === asset.id);
      const mediaAssets = exists
        ? state.mediaAssets.map((a) => (a.id === asset.id ? asset : a))
        : [asset, ...state.mediaAssets];

      const nextElements = new Map(state.mediaElements);
      if (element) nextElements.set(asset.id, element);

      const nextBuffers = new Map(state.audioBuffers);
      if (audioBuffer) nextBuffers.set(asset.id, audioBuffer);

      return {
        mediaAssets,
        mediaElements: nextElements,
        audioBuffers: nextBuffers,
      };
    });
  },

  removeMediaAsset: (mediaId) => {
    set((state) => {
      const nextElements = new Map(state.mediaElements);
      nextElements.delete(mediaId);
      const nextBuffers = new Map(state.audioBuffers);
      nextBuffers.delete(mediaId);
      return {
        mediaAssets: state.mediaAssets.filter((a) => a.id !== mediaId),
        mediaElements: nextElements,
        audioBuffers: nextBuffers,
      };
    });
  },

  setMediaAssets: (assets) => set({ mediaAssets: assets }),

  applyTimeline: (nextTimeline, recordHistory = true) => {
    const { project, history } = get();
    if (!project) return;
    if (recordHistory) {
      history.push(project.timeline);
    }
    set({
      project: {
        ...project,
        timeline: recalculateDuration(nextTimeline),
        updatedAt: new Date().toISOString(),
      },
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      saveStatus: 'unsaved',
    });
  },

  commitHistorySnapshot: (beforeTimeline) => {
    const { history } = get();
    history.push(beforeTimeline);
    set({
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
    });
  },

  addClip: (clip) => {
    const { project } = get();
    if (!project) return;
    const nextTimeline = engineAddClip(project.timeline, clip);
    get().applyTimeline(nextTimeline, true);
    set({ selectedClipId: clip.id });
  },

  addClipFromMedia: (asset, startSec) => {
    const { project, playheadSec } = get();
    if (!project) return;
    let track = findTargetTrack(project.timeline.tracks, asset.type);
    let timeline = project.timeline;
    if (!track) {
      timeline = engineAddTrack(timeline, { type: asset.type === 'audio' ? 'audio' : 'video' });
      track = timeline.tracks[timeline.tracks.length - 1];
    }

    const duration = Math.max(0.5, asset.durationSec || 5);
    const clip = createDefaultClip({
      trackId: track.id,
      mediaId: asset.id,
      type: asset.type,
      name: asset.name,
      startSec: startSec ?? playheadSec,
      durationSec: duration,
      sourceDurationSec: duration,
      trimInSec: 0,
      trimOutSec: duration,
    });

    const nextTimeline = engineAddClip(timeline, clip);
    get().applyTimeline(nextTimeline, true);
    set({ selectedClipId: clip.id });
  },

  moveClip: (clipId, newStartSec, newTrackId, recordHistory = true) => {
    const { project } = get();
    if (!project) return;
    const nextTimeline = engineMoveClip(project.timeline, clipId, newStartSec, newTrackId);
    get().applyTimeline(nextTimeline, recordHistory);
  },

  trimClip: (clipId, trimInSec, trimOutSec, adjustStartSec = false, recordHistory = true) => {
    const { project } = get();
    if (!project) return;
    const nextTimeline = engineTrimClip(
      project.timeline,
      clipId,
      trimInSec,
      trimOutSec,
      adjustStartSec
    );
    get().applyTimeline(nextTimeline, recordHistory);
  },

  splitAtPlayhead: (clipId) => {
    const { project, selectedClipId, playheadSec } = get();
    if (!project) return;
    const targetId =
      clipId ??
      selectedClipId ??
      project.timeline.clips.find(
        (c) => playheadSec > c.startSec + 0.1 && playheadSec < c.startSec + c.durationSec - 0.1
      )?.id;

    if (!targetId) return;
    const nextTimeline = engineSplitClipAtTime(project.timeline, targetId, playheadSec);
    if (nextTimeline !== project.timeline) {
      get().applyTimeline(nextTimeline, true);
    }
  },

  mergeSelected: () => {
    const { project, selectedClipId } = get();
    if (!project || !selectedClipId) return;
    const selected = project.timeline.clips.find((c) => c.id === selectedClipId);
    if (!selected) return;

    const selectedEnd = selected.startSec + selected.durationSec;
    const adjacent = project.timeline.clips.find(
      (c) =>
        c.id !== selected.id &&
        c.trackId === selected.trackId &&
        c.type === selected.type &&
        c.mediaId === selected.mediaId &&
        (Math.abs(c.startSec - selectedEnd) <= 0.15 ||
          Math.abs(c.startSec + c.durationSec - selected.startSec) <= 0.15)
    );
    if (!adjacent) return;

    const nextTimeline = engineMergeAdjacentClips(project.timeline, selected.id, adjacent.id);
    if (nextTimeline !== project.timeline) {
      get().applyTimeline(nextTimeline, true);
    }
  },

  duplicateSelected: () => {
    const { project, selectedClipId } = get();
    if (!project || !selectedClipId) return;
    const nextTimeline = engineDuplicateClip(project.timeline, selectedClipId);
    if (nextTimeline !== project.timeline) {
      const newClip = nextTimeline.clips[nextTimeline.clips.length - 1];
      get().applyTimeline(nextTimeline, true);
      if (newClip) set({ selectedClipId: newClip.id });
    }
  },

  deleteSelected: () => {
    const { project, selectedClipId } = get();
    if (!project || !selectedClipId) return;
    const nextTimeline = engineRemoveClip(project.timeline, selectedClipId);
    get().applyTimeline(nextTimeline, true);
    set({ selectedClipId: null });
  },

  updateClip: (clipId, patch, recordHistory = true) => {
    const { project } = get();
    if (!project) return;
    const nextTimeline = engineUpdateClip(project.timeline, clipId, patch);
    get().applyTimeline(nextTimeline, recordHistory);
  },

  addTrack: (type, name) => {
    const { project } = get();
    if (!project) return;
    const count = project.timeline.tracks.filter((t) => t.type === type).length + 1;
    const label = name ?? `${type.charAt(0).toUpperCase() + type.slice(1)} ${count}`;
    const nextTimeline = engineAddTrack(project.timeline, { type, name: label });
    get().applyTimeline(nextTimeline, true);
  },

  removeTrack: (trackId) => {
    const { project, selectedClipId } = get();
    if (!project || project.timeline.tracks.length <= 1) return;
    const nextTimeline = engineRemoveTrack(project.timeline, trackId);
    const stillSelected = nextTimeline.clips.some((c) => c.id === selectedClipId);
    get().applyTimeline(nextTimeline, true);
    if (!stillSelected) set({ selectedClipId: null });
  },

  toggleTrackMute: (trackId) => {
    const { project } = get();
    if (!project) return;
    const tracks = project.timeline.tracks.map((t) =>
      t.id === trackId ? { ...t, muted: !t.muted } : t
    );
    get().applyTimeline({ ...project.timeline, tracks }, true);
  },

  toggleTrackSolo: (trackId) => {
    const { project } = get();
    if (!project) return;
    const tracks = project.timeline.tracks.map((t) =>
      t.id === trackId ? { ...t, solo: !t.solo } : t
    );
    get().applyTimeline({ ...project.timeline, tracks }, true);
  },

  toggleTrackLock: (trackId) => {
    const { project } = get();
    if (!project) return;
    const tracks = project.timeline.tracks.map((t) =>
      t.id === trackId ? { ...t, locked: !t.locked } : t
    );
    get().applyTimeline({ ...project.timeline, tracks }, true);
  },

  toggleTrackVisible: (trackId) => {
    const { project } = get();
    if (!project) return;
    const tracks = project.timeline.tracks.map((t) =>
      t.id === trackId ? { ...t, visible: !t.visible } : t
    );
    get().applyTimeline({ ...project.timeline, tracks }, true);
  },

  setTrackVolume: (trackId, volume) => {
    const { project } = get();
    if (!project) return;
    const tracks = project.timeline.tracks.map((t) =>
      t.id === trackId ? { ...t, volume } : t
    );
    get().applyTimeline({ ...project.timeline, tracks }, false);
  },

  addKeyframe: (clipId, property, value, timeOffsetSec) => {
    const { project, playheadSec } = get();
    if (!project) return;
    const clip = project.timeline.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const offset =
      timeOffsetSec ??
      Math.max(0, Math.min(clip.durationSec, playheadSec - clip.startSec));
    const kf: Keyframe = {
      id: generateId('kf'),
      timeOffsetSec: Number(offset.toFixed(2)),
      property,
      value,
      easing: 'ease-in-out',
    };
    const keyframes = [...clip.keyframes, kf].sort((a, b) => a.timeOffsetSec - b.timeOffsetSec);
    get().updateClip(clipId, { keyframes }, true);
  },

  removeKeyframe: (clipId, keyframeId) => {
    const { project } = get();
    if (!project) return;
    const clip = project.timeline.clips.find((c) => c.id === clipId);
    if (!clip) return;
    get().updateClip(
      clipId,
      { keyframes: clip.keyframes.filter((k) => k.id !== keyframeId) },
      true
    );
  },

  undo: () => {
    const { project, history, selectedClipId } = get();
    if (!project) return;
    const prev = history.undo(project.timeline);
    if (!prev) return;
    const stillSelected = prev.clips.some((c) => c.id === selectedClipId);
    set({
      project: {
        ...project,
        timeline: prev,
        updatedAt: new Date().toISOString(),
      },
      selectedClipId: stillSelected ? selectedClipId : null,
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      saveStatus: 'unsaved',
    });
  },

  redo: () => {
    const { project, history, selectedClipId } = get();
    if (!project) return;
    const next = history.redo(project.timeline);
    if (!next) return;
    const stillSelected = next.clips.some((c) => c.id === selectedClipId);
    set({
      project: {
        ...project,
        timeline: next,
        updatedAt: new Date().toISOString(),
      },
      selectedClipId: stillSelected ? selectedClipId : null,
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      saveStatus: 'unsaved',
    });
  },
}));
