'use client';

import React, { useMemo, useRef } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Film,
  Lock,
  Magnet,
  Merge,
  Music,
  Plus,
  Scissors,
  Sticker,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import type { TimelineClip, TimelineTrack, TrackType } from '@editflow/shared-types';
import { snapTimeToGridOrClips } from '@editflow/timeline-engine';
import { useEditorStore } from '@/store/editorStore';

const CLIP_COLORS: Record<TimelineClip['type'], string> = {
  video: 'bg-[#002050] border-[#00A0F0]/70',
  audio: 'bg-emerald-600/80 border-emerald-400/70',
  image: 'bg-amber-600/80 border-amber-400/70',
  text: 'bg-sky-600/80 border-sky-400/70',
  graphic: 'bg-[#F07000]/80 border-[#FF9333]/80',
};

function TrackIcon({ type }: { type: TrackType }) {
  if (type === 'audio') return <Music className="w-3.5 h-3.5 text-emerald-400" />;
  if (type === 'text') return <Type className="w-3.5 h-3.5 text-sky-400" />;
  if (type === 'sticker') return <Sticker className="w-3.5 h-3.5 text-[#F07000]" />;
  return <Film className="w-3.5 h-3.5 text-[#00A0F0]" />;
}

export const TimelinePanel: React.FC = () => {
  const project = useEditorStore((s) => s.project);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const playheadSec = useEditorStore((s) => s.playheadSec);
  const zoomPxPerSec = useEditorStore((s) => s.zoomPxPerSec);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const mediaAssets = useEditorStore((s) => s.mediaAssets);

  const setSelectedClipId = useEditorStore((s) => s.setSelectedClipId);
  const setPlayheadSec = useEditorStore((s) => s.setPlayheadSec);
  const setZoomPxPerSec = useEditorStore((s) => s.setZoomPxPerSec);
  const setSnapEnabled = useEditorStore((s) => s.setSnapEnabled);
  const splitAtPlayhead = useEditorStore((s) => s.splitAtPlayhead);
  const mergeSelected = useEditorStore((s) => s.mergeSelected);
  const duplicateSelected = useEditorStore((s) => s.duplicateSelected);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const addTrack = useEditorStore((s) => s.addTrack);
  const moveClip = useEditorStore((s) => s.moveClip);
  const trimClip = useEditorStore((s) => s.trimClip);
  const commitHistorySnapshot = useEditorStore((s) => s.commitHistorySnapshot);
  const toggleTrackMute = useEditorStore((s) => s.toggleTrackMute);
  const toggleTrackSolo = useEditorStore((s) => s.toggleTrackSolo);
  const toggleTrackLock = useEditorStore((s) => s.toggleTrackLock);
  const toggleTrackVisible = useEditorStore((s) => s.toggleTrackVisible);

  const lanesScrollRef = useRef<HTMLDivElement | null>(null);

  const peaksByMediaId = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const a of mediaAssets) {
      if (a.waveformPeaks?.length) map.set(a.id, a.waveformPeaks);
    }
    return map;
  }, [mediaAssets]);

  if (!project) return null;

  const totalSec = Math.max(30, Math.ceil(project.timeline.durationSec + 10));
  const timelineWidthPx = totalSec * zoomPxPerSec;
  const tickStepSec = zoomPxPerSec >= 60 ? 1 : zoomPxPerSec >= 25 ? 2 : 5;

  const ticks: number[] = [];
  for (let t = 0; t <= totalSec; t += tickStepSec) {
    ticks.push(t);
  }

  const handleRulerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = lanesScrollRef.current;
    if (!container) return;

    const updateFromClientX = (clientX: number) => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left + container.scrollLeft;
      const sec = Math.max(0, x / zoomPxPerSec);
      setPlayheadSec(sec);
    };

    updateFromClientX(e.clientX);

    const onMove = (ev: MouseEvent) => updateFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleClipDrag = (
    e: React.MouseEvent,
    clip: TimelineClip,
    track: TimelineTrack
  ) => {
    e.stopPropagation();
    setSelectedClipId(clip.id);
    if (track.locked) return;

    const startX = e.clientX;
    const origStartSec = clip.startSec;
    const beforeTimeline = structuredClone(project.timeline);
    let moved = false;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 2) moved = true;
      let nextStart = Math.max(0, origStartSec + dx / zoomPxPerSec);
      if (snapEnabled) {
        nextStart = snapTimeToGridOrClips(nextStart, project.timeline, {
          gridStepSec: 0.5,
          snapThresholdSec: 0.15,
          excludeClipId: clip.id,
        });
      }
      moveClip(clip.id, nextStart, undefined, false);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (moved) {
        commitHistorySnapshot(beforeTimeline);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleTrim = (
    e: React.MouseEvent,
    clip: TimelineClip,
    track: TimelineTrack,
    edge: 'left' | 'right'
  ) => {
    e.stopPropagation();
    setSelectedClipId(clip.id);
    if (track.locked) return;

    const startX = e.clientX;
    const origTrimIn = clip.trimInSec;
    const origTrimOut = clip.trimOutSec;
    const speed = Math.max(0.1, clip.speed || 1);
    const beforeTimeline = structuredClone(project.timeline);
    let trimmed = false;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 1) trimmed = true;
      const deltaSourceSec = (dx / zoomPxPerSec) * speed;
      if (edge === 'left') {
        trimClip(clip.id, origTrimIn + deltaSourceSec, origTrimOut, true, false);
      } else {
        trimClip(clip.id, origTrimIn, origTrimOut + deltaSourceSec, false, false);
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (trimmed) {
        commitHistorySnapshot(beforeTimeline);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <section className="h-64 shrink-0 border-t border-[#162B52] bg-[#050C1B] flex flex-col select-none">
      {/* Timeline Toolbar */}
      <div className="h-10 shrink-0 border-b border-[#162B52] px-3 flex items-center justify-between gap-3 bg-[#0A162E]/40">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => splitAtPlayhead()}
            title="Split at Playhead (S)"
            className="px-2 py-1 rounded-md text-xs text-zinc-300 hover:text-white hover:bg-[#0B1B3B] flex items-center gap-1 cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Split</span>
          </button>

          <button
            type="button"
            onClick={mergeSelected}
            disabled={!selectedClipId}
            title="Merge with Adjacent Clip"
            className="px-2 py-1 rounded-md text-xs text-zinc-300 hover:text-white hover:bg-[#0B1B3B] disabled:opacity-35 flex items-center gap-1 cursor-pointer"
          >
            <Merge className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Merge</span>
          </button>

          <button
            type="button"
            onClick={duplicateSelected}
            disabled={!selectedClipId}
            title="Duplicate Selected Clip"
            className="px-2 py-1 rounded-md text-xs text-zinc-300 hover:text-white hover:bg-[#0B1B3B] disabled:opacity-35 flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          <button
            type="button"
            onClick={deleteSelected}
            disabled={!selectedClipId}
            title="Delete Selected Clip (Del)"
            className="px-2 py-1 rounded-md text-xs text-zinc-300 hover:text-red-400 hover:bg-[#0B1B3B] disabled:opacity-35 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>

          <div className="w-px h-4 bg-zinc-800 mx-1" />

          <button
            type="button"
            onClick={() => setSnapEnabled(!snapEnabled)}
            title="Toggle Snap"
            className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 cursor-pointer ${
              snapEnabled
                ? 'bg-[#00A0F0]/15 text-[#38BDF8] border border-[#00A0F0]/40'
                : 'text-zinc-400 hover:text-white hover:bg-[#0B1B3B]'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Snap</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => addTrack('video')}
              className="px-2 py-1 rounded-md text-[11px] bg-[#0A162E] hover:bg-[#0B1B3B] border border-[#162B52] text-zinc-300 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Video
            </button>
            <button
              type="button"
              onClick={() => addTrack('audio')}
              className="px-2 py-1 rounded-md text-[11px] bg-[#0A162E] hover:bg-[#0B1B3B] border border-[#162B52] text-zinc-300 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Audio
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <ZoomIn className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="range"
              min={15}
              max={150}
              value={zoomPxPerSec}
              onChange={(e) => setZoomPxPerSec(Number(e.target.value))}
              className="w-24 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-[#F07000]"
            />
          </div>
        </div>
      </div>

      {/* Tracks & Ruler Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Track Headers */}
        <div className="w-48 shrink-0 border-r border-[#162B52] bg-[#050C1B] flex flex-col">
          <div className="h-7 shrink-0 border-b border-[#162B52] px-3 flex items-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Tracks
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#162B52]/70">
            {project.timeline.tracks.map((track) => (
              <div
                key={track.id}
                className="h-12 px-2.5 flex items-center justify-between gap-1.5 bg-[#0A162E]/20"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <TrackIcon type={track.type} />
                  <span className="text-[11px] font-medium text-zinc-200 truncate">
                    {track.name}
                  </span>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleTrackMute(track.id)}
                    title="Mute Track"
                    className={`p-1 rounded text-[10px] cursor-pointer ${
                      track.muted ? 'text-red-400 bg-red-500/10' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTrackSolo(track.id)}
                    title="Solo Track"
                    className={`px-1 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      track.solo ? 'text-amber-300 bg-amber-500/20' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    S
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTrackLock(track.id)}
                    title="Lock Track"
                    className={`p-1 rounded cursor-pointer ${
                      track.locked ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTrackVisible(track.id)}
                    title="Toggle Visibility"
                    className={`p-1 rounded cursor-pointer ${
                      !track.visible ? 'text-zinc-600' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {track.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Scrollable Ruler & Lanes */}
        <div
          ref={lanesScrollRef}
          className="flex-1 overflow-auto relative bg-[#050C1B]"
          onClick={() => setSelectedClipId(null)}
        >
          <div style={{ width: timelineWidthPx }} className="relative min-h-full">
            {/* Time Ruler */}
            <div
              onMouseDown={handleRulerMouseDown}
              className="sticky top-0 z-20 h-7 border-b border-[#162B52] bg-[#0A162E]/95 cursor-ew-resize relative"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: sec * zoomPxPerSec }}
                  className="absolute top-0 bottom-0 border-l border-zinc-700/80 pl-1 text-[10px] font-mono text-zinc-400 flex items-center"
                >
                  {sec}s
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            <div className="divide-y divide-[#162B52]/70 relative">
              {project.timeline.tracks.map((track) => {
                const trackClips = project.timeline.clips.filter((c) => c.trackId === track.id);
                return (
                  <div key={track.id} className="h-12 relative bg-[#060F21]/80">
                    {trackClips.map((clip) => {
                      const isSelected = clip.id === selectedClipId;
                      const left = clip.startSec * zoomPxPerSec;
                      const width = Math.max(18, clip.durationSec * zoomPxPerSec);
                      const peaks = clip.mediaId ? peaksByMediaId.get(clip.mediaId) : undefined;

                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => handleClipDrag(e, clip, track)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                          }}
                          style={{ left, width }}
                          className={`absolute top-1.5 bottom-1.5 rounded-md border overflow-hidden cursor-grab active:cursor-grabbing flex items-center ${
                            CLIP_COLORS[clip.type]
                          } ${isSelected ? 'ring-2 ring-white shadow-lg z-10' : 'opacity-90 hover:opacity-100'}`}
                        >
                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => handleTrim(e, clip, track, 'left')}
                            className="w-1.5 h-full bg-white/20 hover:bg-white/60 cursor-ew-resize shrink-0"
                          />

                          {/* Clip Label & Waveform */}
                          <div className="flex-1 min-w-0 h-full relative px-1.5 flex items-center">
                            {peaks && peaks.length > 0 && (
                              <div className="absolute inset-0 flex items-end gap-[1px] px-1 opacity-45 pointer-events-none">
                                {peaks.slice(0, 60).map((pk, i) => (
                                  <div
                                    key={i}
                                    className="flex-1 bg-white rounded-t-sm"
                                    style={{ height: `${Math.max(10, Math.round(pk * 85))}%` }}
                                  />
                                ))}
                              </div>
                            )}
                            <span className="relative z-10 text-[11px] font-medium text-white truncate drop-shadow">
                              {clip.name}
                            </span>
                          </div>

                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => handleTrim(e, clip, track, 'right')}
                            className="w-1.5 h-full bg-white/20 hover:bg-white/60 cursor-ew-resize shrink-0"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              style={{ left: playheadSec * zoomPxPerSec }}
              className="absolute top-0 bottom-0 w-px bg-rose-500 z-30 pointer-events-none"
            >
              <div className="w-2.5 h-2.5 -ml-[4.5px] bg-rose-500 rotate-45 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
