'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FileAudio,
  Film,
  Image as ImageIcon,
  LayoutTemplate,
  Mic,
  Music,
  Plus,
  Sparkles,
  Square,
  Sticker,
  Type,
  Upload,
  Volume2,
  Download,
  Wand2,
} from 'lucide-react';
import type { BuiltInMusicTrack, GraphicShapeType, MediaAsset, TextClipProps } from '@editflow/shared-types';
import {
  BUILT_IN_MUSIC_TRACKS,
  computePeaksFromAudioBuffer,
  synthesizeMusicBuffer,
  VoiceoverRecorder,
} from '@editflow/audio-engine';
import { generateLocalAiSuggestions, getBuiltInTemplates } from '@editflow/editor-core';
import {
  addTrack,
  createDefaultClip,
  exportSrt,
  parseSrt,
  srtEntriesToTextClips,
} from '@editflow/timeline-engine';
import { Button, PanelHeader } from '@editflow/ui';
import { api } from '@/lib/api';
import { processMediaFile } from '@/lib/mediaStorage';
import { useEditorStore } from '@/store/editorStore';

type SidebarTab = 'media' | 'audio' | 'text' | 'graphics' | 'templates' | 'ai';

const TEXT_PRESETS: Array<{ label: string; desc: string; props: Partial<TextClipProps> }> = [
  {
    label: 'Hero Title',
    desc: 'Bold centered headline',
    props: {
      text: 'YOUR TITLE HERE',
      fontSize: 72,
      fontWeight: '800',
      color: '#ffffff',
      animation: 'pop',
    },
  },
  {
    label: 'Lower Third',
    desc: 'Name & role banner',
    props: {
      text: 'Alex Rivera • Creator',
      fontSize: 38,
      fontWeight: 'bold',
      color: '#f4f4f5',
      backgroundColor: 'rgba(79, 70, 229, 0.85)',
      animation: 'slide-up',
    },
  },
  {
    label: 'Social Hook',
    desc: 'High-contrast yellow caption',
    props: {
      text: 'WATCH TILL THE END',
      fontSize: 56,
      fontWeight: '800',
      color: '#facc15',
      strokeColor: '#000000',
      strokeWidth: 5,
      animation: 'bounce',
    },
  },
  {
    label: 'Typewriter Subtitle',
    desc: 'Clean narrative caption',
    props: {
      text: 'Subtitles make videos 2x more engaging.',
      fontSize: 34,
      fontWeight: 'normal',
      color: '#ffffff',
      backgroundColor: 'rgba(9, 9, 11, 0.75)',
      animation: 'typewriter',
      isSubtitle: true,
    },
  },
];

const GRAPHIC_SHAPES: Array<{ shape: GraphicShapeType; label: string; color: string }> = [
  { shape: 'rect', label: 'Rectangle', color: '#6366f1' },
  { shape: 'circle', label: 'Circle', color: '#0ea5e9' },
  { shape: 'star', label: 'Star', color: '#f59e0b' },
  { shape: 'arrow', label: 'Arrow', color: '#10b981' },
  { shape: 'badge', label: 'Badge', color: '#ef4444' },
];

const EMOJI_STICKERS = ['🔥', '✨', '🚀', '❤️', '👍', '🎬', '⚡', '🎉', '💡', '🎯', '🏆', '🎵'];

export const LeftSidebar: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SidebarTab>('media');
  const [uploading, setUploading] = useState(false);
  const [synthLoadingId, setSynthLoadingId] = useState<string | null>(null);
  const [srtInput, setSrtInput] = useState('');
  const [ttsText, setTtsText] = useState('Welcome to EditFlow! Let us create something amazing.');

  // Voiceover recorder state
  const recorderRef = useRef<VoiceoverRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const project = useEditorStore((s) => s.project);
  const playheadSec = useEditorStore((s) => s.playheadSec);
  const mediaAssets = useEditorStore((s) => s.mediaAssets);
  const registerMediaAsset = useEditorStore((s) => s.registerMediaAsset);
  const addClip = useEditorStore((s) => s.addClip);
  const addClipFromMedia = useEditorStore((s) => s.addClipFromMedia);
  const applyTimeline = useEditorStore((s) => s.applyTimeline);
  const updateProjectMeta = useEditorStore((s) => s.updateProjectMeta);

  useEffect(() => {
    if (!isRecording) {
      setMicLevel(0);
      return;
    }
    let raf = 0;
    const tick = () => {
      if (recorderRef.current) {
        setMicLevel(recorderRef.current.getLevel());
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isRecording]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const processed = await processMediaFile(file);
        registerMediaAsset(processed.asset, processed.element, processed.audioBuffer);

        // Background upload to API if online
        void api.media.upload(file, {
          name: processed.asset.name,
          durationSec: processed.asset.durationSec,
          width: processed.asset.width,
          height: processed.asset.height,
          thumbnailUrl: processed.asset.thumbnailUrl,
          waveformPeaks: processed.asset.waveformPeaks,
        });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAddSynthMusic = async (track: BuiltInMusicTrack) => {
    setSynthLoadingId(track.id);
    try {
      const buffer = await synthesizeMusicBuffer(track.synthPreset, track.durationSec);
      const peaks = computePeaksFromAudioBuffer(buffer, 100);
      const asset: MediaAsset = {
        id: `synth_${track.id}_${Date.now()}`,
        name: `${track.title} (${track.mood})`,
        type: 'audio',
        mimeType: 'audio/wav',
        size: buffer.length * 4,
        durationSec: buffer.duration,
        url: '',
        waveformPeaks: peaks,
        localOnly: true,
        createdAt: new Date().toISOString(),
      };
      registerMediaAsset(asset, undefined, buffer);
      addClipFromMedia(asset, playheadSec);
    } finally {
      setSynthLoadingId(null);
    }
  };

  const handleToggleVoiceover = async () => {
    setMicError(null);
    if (!isRecording) {
      try {
        const rec = new VoiceoverRecorder();
        recorderRef.current = rec;
        await rec.start();
        setIsRecording(true);
      } catch (err) {
        setMicError(err instanceof Error ? err.message : 'Microphone access denied');
      }
    } else if (recorderRef.current) {
      try {
        const result = await recorderRef.current.stop();
        setIsRecording(false);
        const processed = await processMediaFile(
          result.blob,
          `Voiceover_${new Date().toLocaleTimeString().replace(/:/g, '-')}.webm`
        );
        registerMediaAsset(processed.asset, processed.element, processed.audioBuffer);
        addClipFromMedia(processed.asset, Math.max(0, playheadSec - result.durationSec));
      } catch (err) {
        setIsRecording(false);
        setMicError(err instanceof Error ? err.message : 'Failed to save recording');
      }
    }
  };

  const handleAddTextPreset = (preset: (typeof TEXT_PRESETS)[number]) => {
    if (!project) return;
    let timeline = project.timeline;
    let textTrack = timeline.tracks.find((t) => t.type === 'text' && !t.locked);
    if (!textTrack) {
      timeline = addTrack(timeline, { type: 'text', name: 'Text' });
      textTrack = timeline.tracks[timeline.tracks.length - 1];
      applyTimeline(timeline, false);
    }
    const clip = createDefaultClip({
      trackId: textTrack.id,
      type: 'text',
      name: preset.label,
      startSec: playheadSec,
      durationSec: 4,
      sourceDurationSec: 4,
      trimOutSec: 4,
      text: {
        text: preset.props.text ?? 'Title',
        fontFamily: 'Inter, sans-serif',
        fontSize: preset.props.fontSize ?? 56,
        fontWeight: preset.props.fontWeight ?? 'bold',
        color: preset.props.color ?? '#ffffff',
        backgroundColor: preset.props.backgroundColor,
        strokeColor: preset.props.strokeColor,
        strokeWidth: preset.props.strokeWidth,
        align: 'center',
        animation: preset.props.animation ?? 'fade-in',
        isSubtitle: preset.props.isSubtitle,
      },
    });
    addClip(clip);
  };

  const handleImportSrt = () => {
    if (!project || !srtInput.trim()) return;
    const entries = parseSrt(srtInput);
    if (entries.length === 0) return;

    let timeline = project.timeline;
    let textTrack = timeline.tracks.find((t) => t.type === 'text' && !t.locked);
    if (!textTrack) {
      timeline = addTrack(timeline, { type: 'text', name: 'Subtitles' });
      textTrack = timeline.tracks[timeline.tracks.length - 1];
    }

    const newClips = srtEntriesToTextClips(entries, textTrack.id);
    applyTimeline(
      {
        ...timeline,
        clips: [...timeline.clips, ...newClips],
      },
      true
    );
    setSrtInput('');
  };

  const handleExportSrt = () => {
    if (!project) return;
    const srtContent = exportSrt(project.timeline.clips);
    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.replace(/\s+/g, '_')}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddGraphic = (shape: GraphicShapeType, fillColor: string, label: string, emoji?: string) => {
    if (!project) return;
    let timeline = project.timeline;
    let track =
      timeline.tracks.find((t) => t.type === 'sticker' && !t.locked) ??
      timeline.tracks.find((t) => t.type === 'overlay' && !t.locked);
    if (!track) {
      timeline = addTrack(timeline, { type: 'sticker', name: 'Stickers' });
      track = timeline.tracks[timeline.tracks.length - 1];
      applyTimeline(timeline, false);
    }

    const clip = createDefaultClip({
      trackId: track.id,
      type: 'graphic',
      name: emoji ? `Sticker ${emoji}` : label,
      startSec: playheadSec,
      durationSec: 3.5,
      sourceDurationSec: 3.5,
      trimOutSec: 3.5,
      graphic: {
        shape,
        fillColor,
        strokeColor: '#ffffff',
        label: shape === 'badge' ? 'NEW' : undefined,
        emoji,
      },
    });
    addClip(clip);
  };

  const handleApplyAiSuggestion = (actionType: string) => {
    if (!project) return;
    if (actionType === 'add-intro-title') {
      handleAddTextPreset(TEXT_PRESETS[0]);
    } else if (actionType === 'add-fade') {
      const clips = project.timeline.clips.map((c) =>
        c.type === 'audio' || c.type === 'video'
          ? { ...c, audio: { ...c.audio, fadeInSec: 0.5, fadeOutSec: 0.5 } }
          : c
      );
      applyTimeline({ ...project.timeline, clips }, true);
    } else if (actionType === 'normalize-audio') {
      const clips = project.timeline.clips.map((c, idx) =>
        c.type === 'video' && idx > 0 && c.transitionIn.type === 'none'
          ? { ...c, transitionIn: { type: 'crossfade' as const, durationSec: 0.5 } }
          : c
      );
      applyTimeline({ ...project.timeline, clips }, true);
    }
  };

  const handleSpeakTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !ttsText.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(ttsText);
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  };

  const tabs: Array<{ id: SidebarTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'media', label: 'Media', icon: Film },
    { id: 'audio', label: 'Audio', icon: Music },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'graphics', label: 'Stickers', icon: Sticker },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'ai', label: 'AI', icon: Sparkles },
  ];

  const aiSuggestions = project ? generateLocalAiSuggestions(project.timeline) : [];

  return (
    <aside className="w-80 shrink-0 border-r border-zinc-800 bg-zinc-950 flex h-full min-h-0">
      {/* Vertical Icon Rail */}
      <div className="w-16 shrink-0 border-r border-zinc-800/80 bg-zinc-950 flex flex-col items-center py-2 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`w-12 py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                  : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Drawer */}
      <div className="flex-1 min-w-0 flex flex-col bg-zinc-900/30">
        {activeTab === 'media' && (
          <>
            <PanelHeader
              title="Media Library"
              subtitle={`${mediaAssets.length} items`}
              right={
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload className="w-3 h-3" />
                  {uploading ? 'Loading...' : 'Import'}
                </Button>
              }
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="video/*,audio/*,image/*"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFiles(e.dataTransfer.files);
              }}
              className="flex-1 overflow-y-auto p-3 space-y-3"
            >
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-zinc-700 hover:border-indigo-500 rounded-xl p-4 text-center cursor-pointer transition-colors bg-zinc-950/40"
              >
                <Upload className="w-5 h-5 text-zinc-400 mx-auto mb-1.5" />
                <p className="text-xs text-zinc-300 font-medium">Drop video, audio, or images</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">Stored locally in IndexedDB</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {mediaAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="group rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden flex flex-col"
                  >
                    <div className="h-20 bg-zinc-950 relative flex items-center justify-center overflow-hidden">
                      {asset.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={asset.thumbnailUrl}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                      ) : asset.type === 'audio' ? (
                        <FileAudio className="w-6 h-6 text-emerald-400" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-zinc-500" />
                      )}
                      <button
                        type="button"
                        onClick={() => addClipFromMedia(asset, playheadSec)}
                        title="Add to Timeline"
                        className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow opacity-90 group-hover:opacity-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-zinc-200">
                        {asset.durationSec.toFixed(1)}s
                      </span>
                    </div>
                    <div className="p-1.5 text-[11px] text-zinc-300 truncate">{asset.name}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'audio' && (
          <>
            <PanelHeader title="Audio & Voiceover" subtitle="Synth Music & Mic" />
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {/* Voiceover Recorder */}
              <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-rose-400" />
                    Voiceover Recorder
                  </span>
                  {isRecording && (
                    <span className="text-[10px] font-mono text-rose-400 animate-pulse">REC</span>
                  )}
                </div>

                {/* Live level meter */}
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 transition-all duration-75"
                    style={{ width: `${Math.min(100, Math.round(micLevel * 100))}%` }}
                  />
                </div>

                {micError && <p className="text-[11px] text-red-400">{micError}</p>}

                <Button
                  variant={isRecording ? 'danger' : 'secondary'}
                  size="sm"
                  className="w-full"
                  onClick={handleToggleVoiceover}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Stop & Add to Timeline
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      Start Recording
                    </>
                  )}
                </Button>
              </div>

              {/* Built-in Synth Music */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Built-in Synth Tracks
                </div>
                {BUILT_IN_MUSIC_TRACKS.map((track) => (
                  <div
                    key={track.id}
                    className="p-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">
                        {track.title}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {track.mood} • {track.bpm} BPM • {track.durationSec}s
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={synthLoadingId === track.id}
                      onClick={() => void handleAddSynthMusic(track)}
                    >
                      <Plus className="w-3 h-3" />
                      {synthLoadingId === track.id ? '...' : 'Add'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'text' && (
          <>
            <PanelHeader title="Text & Subtitles" subtitle="Titles & SRT" />
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Title Presets
                </div>
                {TEXT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleAddTextPreset(preset)}
                    className="w-full text-left p-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-indigo-500/60 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-zinc-100">{preset.label}</div>
                    <div className="text-[11px] text-zinc-500">{preset.desc}</div>
                  </button>
                ))}
              </div>

              {/* SRT Import / Export */}
              <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/60 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-200">SRT Captions</div>
                <textarea
                  rows={4}
                  value={srtInput}
                  onChange={(e) => setSrtInput(e.target.value)}
                  placeholder={'1\n00:00:00,000 --> 00:00:02,500\nHello EditFlow!'}
                  className="w-full rounded-lg bg-zinc-900 border border-zinc-800 p-2 text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
                />
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="xs"
                    className="flex-1"
                    onClick={handleImportSrt}
                    disabled={!srtInput.trim()}
                  >
                    Import SRT
                  </Button>
                  <Button variant="secondary" size="xs" onClick={handleExportSrt}>
                    <Download className="w-3 h-3" />
                    Export
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'graphics' && (
          <>
            <PanelHeader title="Graphics & Stickers" subtitle="Shapes & Emoji" />
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                  Vector Shapes
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GRAPHIC_SHAPES.map((item) => (
                    <button
                      key={item.shape}
                      type="button"
                      onClick={() => handleAddGraphic(item.shape, item.color, item.label)}
                      className="p-3 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-indigo-500/60 flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer"
                    >
                      <span
                        className="w-4 h-4 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                  Emoji Stickers
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {EMOJI_STICKERS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleAddGraphic('emoji', '#ffffff', emoji, emoji)}
                      className="h-11 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:border-indigo-500/60 text-xl flex items-center justify-center cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'templates' && (
          <>
            <PanelHeader title="Templates" subtitle="Apply to project" />
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {getBuiltInTemplates().map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3 rounded-xl border border-zinc-800 bg-zinc-900/60 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{tpl.name}</span>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {tpl.resolution.width}×{tpl.resolution.height}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">{tpl.description}</p>
                  <Button
                    variant="secondary"
                    size="xs"
                    className="w-full"
                    onClick={() => {
                      updateProjectMeta({
                        resolution: tpl.resolution,
                        fps: tpl.fps,
                        backgroundColor: tpl.backgroundColor,
                      });
                      applyTimeline(structuredClone(tpl.timeline), true);
                    }}
                  >
                    Apply Template
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'ai' && (
          <>
            <PanelHeader title="AI Assistant" subtitle="Smart Edits & TTS" />
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Timeline Suggestions
                </div>
                {aiSuggestions.length === 0 ? (
                  <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/50 text-xs text-zinc-400">
                    Your timeline looks great! Add more clips to receive smart polish suggestions.
                  </div>
                ) : (
                  aiSuggestions.map((sug) => (
                    <div
                      key={sug.id}
                      className="p-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 space-y-2"
                    >
                      <div className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5" />
                        {sug.title}
                      </div>
                      <p className="text-[11px] text-zinc-400">{sug.description}</p>
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => handleApplyAiSuggestion(sug.actionType)}
                      >
                        Apply Fix
                      </Button>
                    </div>
                  ))
                )}
              </div>

              {/* Web Speech TTS */}
              <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/60 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                  AI Script Voice Preview (TTS)
                </div>
                <textarea
                  rows={3}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  className="w-full rounded-lg bg-zinc-900 border border-zinc-800 p-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
                />
                <Button variant="secondary" size="xs" className="w-full" onClick={handleSpeakTts}>
                  Preview Speech
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
