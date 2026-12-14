'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PreviewPlayer } from '@editflow/video-engine';
import { AudioMixer } from '@editflow/audio-engine';
import { useEditorStore } from '@/store/editorStore';

function formatTimecode(sec: number, fps: number): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export const PreviewCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerRef = useRef<PreviewPlayer | null>(null);
  const mixerRef = useRef<AudioMixer | null>(null);

  const project = useEditorStore((s) => s.project);
  const playheadSec = useEditorStore((s) => s.playheadSec);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const mediaElements = useEditorStore((s) => s.mediaElements);
  const audioBuffers = useEditorStore((s) => s.audioBuffers);
  const setPlayheadSec = useEditorStore((s) => s.setPlayheadSec);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);

  const [zoomMode, setZoomMode] = useState<'fit' | '50' | '100'>('fit');
  const [masterMuted, setMasterMuted] = useState(false);

  const width = project?.resolution.width ?? 1920;
  const height = project?.resolution.height ?? 1080;
  const fps = project?.fps ?? 30;
  const durationSec = project?.timeline.durationSec ?? 30;

  // Initialize PreviewPlayer & AudioMixer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !project) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let mixer: AudioMixer | null = null;
    try {
      mixer = new AudioMixer();
      mixerRef.current = mixer;
    } catch {
      mixerRef.current = null;
    }

    const player = new PreviewPlayer({
      ctx,
      timeline: project.timeline,
      mediaElements,
      backgroundColor: project.backgroundColor,
      onTimeUpdate: (t) => {
        useEditorStore.setState({ playheadSec: t });
        const state = useEditorStore.getState();
        if (mixerRef.current && state.project) {
          mixerRef.current.syncToTime(
            state.project.timeline,
            t,
            true,
            state.audioBuffers
          );
        }
      },
      onPlayStateChange: (playing) => {
        useEditorStore.setState({ isPlaying: playing });
        const state = useEditorStore.getState();
        if (mixerRef.current && state.project && !playing) {
          mixerRef.current.syncToTime(
            state.project.timeline,
            state.playheadSec,
            false,
            state.audioBuffers
          );
        }
      },
      onEnded: () => {
        useEditorStore.setState({ isPlaying: false });
        if (mixerRef.current && useEditorStore.getState().project) {
          mixerRef.current.syncToTime(
            useEditorStore.getState().project!.timeline,
            0,
            false,
            useEditorStore.getState().audioBuffers
          );
        }
      },
    });

    playerRef.current = player;
    player.seek(useEditorStore.getState().playheadSec);

    return () => {
      player.destroy();
      playerRef.current = null;
      mixerRef.current?.dispose();
      mixerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, width, height]);

  // Sync timeline changes
  useEffect(() => {
    if (!playerRef.current || !project) return;
    playerRef.current.setTimeline(project.timeline);
    playerRef.current.setBackgroundColor(project.backgroundColor);
  }, [project?.timeline, project?.backgroundColor, project]);

  // Sync media elements
  useEffect(() => {
    if (!playerRef.current) return;
    playerRef.current.setMediaElements(mediaElements);

    // Register HTMLVideoElement fallback audio sources if no AudioBuffer decoded
    if (mixerRef.current) {
      mediaElements.forEach((el, id) => {
        if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
          if (!audioBuffers.has(id)) {
            try {
              mixerRef.current?.registerMediaElement(id, el);
            } catch {
              // ignore already registered
            }
          }
        }
      });
    }
  }, [mediaElements, audioBuffers]);

  // Sync external playhead seeks (e.g. clicking ruler)
  useEffect(() => {
    if (!playerRef.current) return;
    if (!isPlaying && Math.abs(playerRef.current.getCurrentTime() - playheadSec) > 0.002) {
      playerRef.current.seek(playheadSec);
    }
  }, [playheadSec, isPlaying]);

  // Sync play/pause state driven by store (e.g. Spacebar shortcut)
  useEffect(() => {
    if (!playerRef.current) return;
    if (isPlaying && !playerRef.current.isPlaying()) {
      void mixerRef.current?.resume();
      playerRef.current.play();
    } else if (!isPlaying && playerRef.current.isPlaying()) {
      playerRef.current.pause();
    }
  }, [isPlaying]);

  // Master mute toggle
  useEffect(() => {
    mixerRef.current?.setMasterVolume(masterMuted ? 0 : 1);
  }, [masterMuted]);

  const handleTogglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pause();
      setIsPlaying(false);
    } else {
      void mixerRef.current?.resume();
      playerRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (sec: number) => {
    setPlayheadSec(sec);
    playerRef.current?.seek(sec);
  };

  const handleStepFrame = (dir: -1 | 1) => {
    if (isPlaying) {
      playerRef.current?.pause();
      setIsPlaying(false);
    }
    const next = Math.max(0, playheadSec + dir * (1 / fps));
    handleSeek(next);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#050C1B] select-none">
      {/* Canvas Stage */}
      <div className="flex-1 min-h-0 p-4 flex items-center justify-center overflow-auto relative">
        <div
          className="relative shadow-2xl shadow-black/80 border border-[#162B52]/90 rounded-lg overflow-hidden bg-black flex items-center justify-center"
          style={
            zoomMode === 'fit'
              ? {
                  aspectRatio: `${width} / ${height}`,
                  maxHeight: '100%',
                  maxWidth: '100%',
                  height: height > width ? '100%' : 'auto',
                  width: width >= height ? '100%' : 'auto',
                }
              : {
                  width: zoomMode === '50' ? width * 0.5 : width,
                  height: zoomMode === '50' ? height * 0.5 : height,
                }
          }
        >
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {/* Transport Bar */}
      <div className="h-12 shrink-0 border-t border-[#162B52] bg-[#050C1B]/90 px-4 flex items-center justify-between gap-4">
        {/* Timecode */}
        <div className="flex items-center gap-2 font-mono text-xs min-w-[165px]">
          <span className="text-[#00A0F0] font-semibold">{formatTimecode(playheadSec, fps)}</span>
          <span className="text-zinc-600">/</span>
          <span className="text-zinc-400">{formatTimecode(durationSec, fps)}</span>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSeek(0)}
            title="Jump to Start"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#0B1B3B] transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleStepFrame(-1)}
            title="Previous Frame (Left Arrow)"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#0B1B3B] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            title="Play / Pause (Space)"
            className="w-8 h-8 rounded-full bg-[#F07000] hover:bg-[#ff7f14] text-white flex items-center justify-center shadow-md shadow-[#F07000]/30 transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleStepFrame(1)}
            title="Next Frame (Right Arrow)"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#0B1B3B] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Scrub + Zoom + Mute */}
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={Math.max(1, durationSec)}
            step={0.01}
            value={Math.min(playheadSec, Math.max(1, durationSec))}
            onChange={(e) => handleSeek(parseFloat(e.target.value))}
            className="hidden lg:block w-28 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-[#F07000]"
          />

          <button
            type="button"
            onClick={() => setMasterMuted((m) => !m)}
            title={masterMuted ? 'Unmute Preview' : 'Mute Preview'}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#0B1B3B] cursor-pointer"
          >
            {masterMuted ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <select
            value={zoomMode}
            onChange={(e) => setZoomMode(e.target.value as 'fit' | '50' | '100')}
            className="bg-[#0A162E] border border-[#162B52] rounded-md px-2 py-1 text-[11px] text-zinc-300 focus:outline-none"
          >
            <option value="fit">Fit</option>
            <option value="50">50%</option>
            <option value="100">100%</option>
          </select>
        </div>
      </div>
    </div>
  );
};
