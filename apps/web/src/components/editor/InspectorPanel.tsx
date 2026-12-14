'use client';

import React, { useState } from 'react';
import {
  FlipHorizontal,
  FlipVertical,
  KeyRound,
  Palette,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import type {
  FilterPreset,
  KeyframeProperty,
  TextAnimationType,
  TransitionType,
} from '@editflow/shared-types';
import { Button, PanelHeader, SliderField } from '@editflow/ui';
import { useEditorStore } from '@/store/editorStore';

type InspectorTab = 'transform' | 'color' | 'motion' | 'audio' | 'content';

const FILTER_PRESETS: FilterPreset[] = [
  'none',
  'cinematic',
  'vintage',
  'bw',
  'warm',
  'cool',
  'vivid',
  'film-grain',
  'glitch',
  'blur',
];

const TRANSITIONS: TransitionType[] = [
  'none',
  'crossfade',
  'slide-left',
  'slide-right',
  'slide-up',
  'wipe-left',
  'zoom-in',
  'zoom-out',
];

const TEXT_ANIMATIONS: TextAnimationType[] = [
  'none',
  'fade-in',
  'slide-up',
  'typewriter',
  'pop',
  'bounce',
];

export const InspectorPanel: React.FC = () => {
  const project = useEditorStore((s) => s.project);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const playheadSec = useEditorStore((s) => s.playheadSec);
  const updateClip = useEditorStore((s) => s.updateClip);
  const updateProjectMeta = useEditorStore((s) => s.updateProjectMeta);
  const addKeyframe = useEditorStore((s) => s.addKeyframe);
  const removeKeyframe = useEditorStore((s) => s.removeKeyframe);

  const [tab, setTab] = useState<InspectorTab>('transform');
  const [kfProp, setKfProp] = useState<KeyframeProperty>('scale');

  const clip = project?.timeline.clips.find((c) => c.id === selectedClipId) ?? null;

  if (!project) return null;

  if (!clip) {
    return (
      <aside className="w-76 shrink-0 border-l border-[#162B52] bg-[#050C1B] flex flex-col h-full min-h-0">
        <PanelHeader title="Project Properties" subtitle="Canvas & Output" />
        <div className="p-4 space-y-4 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1.5">Background Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={project.backgroundColor}
                onChange={(e) => updateProjectMeta({ backgroundColor: e.target.value })}
                className="w-8 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
              />
              <span className="font-mono text-zinc-300">{project.backgroundColor}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-[#162B52] bg-[#0A162E]/50 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-zinc-500">Resolution</span>
              <span className="font-mono text-zinc-200">
                {project.resolution.width}×{project.resolution.height}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Frame Rate</span>
              <span className="font-mono text-zinc-200">{project.fps} FPS</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Duration</span>
              <span className="font-mono text-zinc-200">
                {project.timeline.durationSec.toFixed(2)}s
              </span>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Select any clip on the timeline to edit its transform, color grading, filters,
            transitions, keyframes, audio, or text properties.
          </p>
        </div>
      </aside>
    );
  }

  const hasVisual = clip.type !== 'audio';
  const hasAudio = clip.type === 'audio' || clip.type === 'video';
  const hasContent = clip.type === 'text' || clip.type === 'graphic';

  const allTabs: Array<{
    id: InspectorTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    show: boolean;
  }> = [
    { id: 'transform', label: 'Transform', icon: Sliders, show: hasVisual },
    { id: 'color', label: 'Color', icon: Palette, show: hasVisual },
    { id: 'motion', label: 'FX', icon: Sparkles, show: hasVisual },
    { id: 'audio', label: 'Audio', icon: Volume2, show: hasAudio },
    { id: 'content', label: clip.type === 'text' ? 'Text' : 'Shape', icon: Type, show: hasContent },
  ];
  const tabs = allTabs.filter((t) => t.show);

  const activeTab = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id ?? 'audio';

  return (
    <aside className="w-76 shrink-0 border-l border-[#162B52] bg-[#050C1B] flex flex-col h-full min-h-0">
      <PanelHeader
        title="Inspector"
        subtitle={clip.name}
        right={
          <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
            {clip.type}
          </span>
        }
      />

      {/* Sub-tabs */}
      <div className="flex border-b border-[#162B52] px-2 pt-1.5 gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1.5 rounded-t-lg text-[11px] font-medium flex items-center gap-1 border-b-2 transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'border-[#00A0F0] text-white bg-[#0A162E]/75'
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon className="w-3 h-3" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {activeTab === 'transform' && (
          <>
            <SliderField
              label="Position X"
              value={clip.transform.x}
              min={-960}
              max={960}
              step={1}
              unit="px"
              onChange={(x) => updateClip(clip.id, { transform: { ...clip.transform, x } }, false)}
            />
            <SliderField
              label="Position Y"
              value={clip.transform.y}
              min={-540}
              max={540}
              step={1}
              unit="px"
              onChange={(y) => updateClip(clip.id, { transform: { ...clip.transform, y } }, false)}
            />
            <SliderField
              label="Scale"
              value={clip.transform.scale}
              min={0.1}
              max={3}
              step={0.05}
              unit="x"
              onChange={(scale) =>
                updateClip(clip.id, { transform: { ...clip.transform, scale } }, false)
              }
            />
            <SliderField
              label="Rotation"
              value={clip.transform.rotation}
              min={-180}
              max={180}
              step={1}
              unit="°"
              onChange={(rotation) =>
                updateClip(clip.id, { transform: { ...clip.transform, rotation } }, false)
              }
            />
            <SliderField
              label="Opacity"
              value={clip.transform.opacity}
              min={0}
              max={1}
              step={0.01}
              onChange={(opacity) =>
                updateClip(clip.id, { transform: { ...clip.transform, opacity } }, false)
              }
            />

            <div className="flex gap-2">
              <Button
                variant={clip.transform.flipX ? 'primary' : 'secondary'}
                size="xs"
                className="flex-1"
                onClick={() =>
                  updateClip(clip.id, {
                    transform: { ...clip.transform, flipX: !clip.transform.flipX },
                  })
                }
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                Flip X
              </Button>
              <Button
                variant={clip.transform.flipY ? 'primary' : 'secondary'}
                size="xs"
                className="flex-1"
                onClick={() =>
                  updateClip(clip.id, {
                    transform: { ...clip.transform, flipY: !clip.transform.flipY },
                  })
                }
              >
                <FlipVertical className="w-3.5 h-3.5" />
                Flip Y
              </Button>
            </div>

            <div className="pt-3 border-t border-[#162B52] space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Crop
              </div>
              <SliderField
                label="Top"
                value={clip.crop.top}
                min={0}
                max={0.45}
                step={0.01}
                onChange={(top) => updateClip(clip.id, { crop: { ...clip.crop, top } }, false)}
              />
              <SliderField
                label="Bottom"
                value={clip.crop.bottom}
                min={0}
                max={0.45}
                step={0.01}
                onChange={(bottom) =>
                  updateClip(clip.id, { crop: { ...clip.crop, bottom } }, false)
                }
              />
              <SliderField
                label="Left"
                value={clip.crop.left}
                min={0}
                max={0.45}
                step={0.01}
                onChange={(left) => updateClip(clip.id, { crop: { ...clip.crop, left } }, false)}
              />
              <SliderField
                label="Right"
                value={clip.crop.right}
                min={0}
                max={0.45}
                step={0.01}
                onChange={(right) => updateClip(clip.id, { crop: { ...clip.crop, right } }, false)}
              />
            </div>

            {clip.type === 'video' && (
              <div className="pt-3 border-t border-[#162B52] space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Speed & Time
                </div>
                <SliderField
                  label="Playback Speed"
                  value={clip.speed}
                  min={0.25}
                  max={4}
                  step={0.05}
                  unit="x"
                  onChange={(speed) => updateClip(clip.id, { speed })}
                />
                <div className="flex gap-2">
                  <Button
                    variant={clip.reversed ? 'primary' : 'secondary'}
                    size="xs"
                    className="flex-1"
                    onClick={() => updateClip(clip.id, { reversed: !clip.reversed })}
                  >
                    Reverse
                  </Button>
                  <Button
                    variant={clip.freezeFrameSec !== undefined ? 'primary' : 'secondary'}
                    size="xs"
                    className="flex-1"
                    onClick={() => {
                      if (clip.freezeFrameSec !== undefined) {
                        updateClip(clip.id, { freezeFrameSec: undefined });
                      } else {
                        const local = Math.max(0, playheadSec - clip.startSec) * clip.speed;
                        updateClip(clip.id, { freezeFrameSec: clip.trimInSec + local });
                      }
                    }}
                  >
                    Freeze Frame
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'color' && (
          <>
            <div>
              <label className="block text-zinc-400 mb-1.5">Filter Preset</label>
              <select
                value={clip.filter}
                onChange={(e) => updateClip(clip.id, { filter: e.target.value as FilterPreset })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#0A162E] border border-[#162B52] text-zinc-100 focus:outline-none focus:border-[#00A0F0]"
              >
                {FILTER_PRESETS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <SliderField
              label="Brightness"
              value={clip.color.brightness}
              min={-100}
              max={100}
              onChange={(brightness) =>
                updateClip(clip.id, { color: { ...clip.color, brightness } }, false)
              }
            />
            <SliderField
              label="Contrast"
              value={clip.color.contrast}
              min={-100}
              max={100}
              onChange={(contrast) =>
                updateClip(clip.id, { color: { ...clip.color, contrast } }, false)
              }
            />
            <SliderField
              label="Saturation"
              value={clip.color.saturation}
              min={-100}
              max={100}
              onChange={(saturation) =>
                updateClip(clip.id, { color: { ...clip.color, saturation } }, false)
              }
            />
            <SliderField
              label="Temperature"
              value={clip.color.temperature}
              min={-100}
              max={100}
              onChange={(temperature) =>
                updateClip(clip.id, { color: { ...clip.color, temperature } }, false)
              }
            />
            <SliderField
              label="Hue"
              value={clip.color.hue}
              min={-180}
              max={180}
              unit="°"
              onChange={(hue) => updateClip(clip.id, { color: { ...clip.color, hue } }, false)}
            />

            <div className="pt-3 border-t border-[#162B52] space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Effects
              </div>
              <SliderField
                label="Blur"
                value={clip.blurAmount}
                min={0}
                max={20}
                step={0.5}
                unit="px"
                onChange={(blurAmount) => updateClip(clip.id, { blurAmount }, false)}
              />
              <SliderField
                label="Glitch"
                value={clip.glitchIntensity}
                min={0}
                max={1}
                step={0.05}
                onChange={(glitchIntensity) => updateClip(clip.id, { glitchIntensity }, false)}
              />
              <SliderField
                label="Vignette"
                value={clip.vignette}
                min={0}
                max={1}
                step={0.05}
                onChange={(vignette) => updateClip(clip.id, { vignette }, false)}
              />
            </div>

            <div className="pt-3 border-t border-[#162B52] space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Chroma Key (Green Screen)
                </span>
                <input
                  type="checkbox"
                  checked={clip.chromaKey.enabled}
                  onChange={(e) =>
                    updateClip(clip.id, {
                      chromaKey: { ...clip.chromaKey, enabled: e.target.checked },
                    })
                  }
                  className="accent-[#F07000]"
                />
              </label>
              {clip.chromaKey.enabled && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Key Color</span>
                    <input
                      type="color"
                      value={clip.chromaKey.color}
                      onChange={(e) =>
                        updateClip(clip.id, {
                          chromaKey: { ...clip.chromaKey, color: e.target.value },
                        })
                      }
                      className="w-8 h-6 rounded border border-zinc-700 bg-transparent cursor-pointer"
                    />
                  </div>
                  <SliderField
                    label="Similarity"
                    value={clip.chromaKey.similarity}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(similarity) =>
                      updateClip(clip.id, { chromaKey: { ...clip.chromaKey, similarity } }, false)
                    }
                  />
                  <SliderField
                    label="Smoothness"
                    value={clip.chromaKey.smoothness}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(smoothness) =>
                      updateClip(clip.id, { chromaKey: { ...clip.chromaKey, smoothness } }, false)
                    }
                  />
                </>
              )}
            </div>
          </>
        )}

        {activeTab === 'motion' && (
          <>
            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Transition In
              </div>
              <select
                value={clip.transitionIn.type}
                onChange={(e) =>
                  updateClip(clip.id, {
                    transitionIn: {
                      ...clip.transitionIn,
                      type: e.target.value as TransitionType,
                    },
                  })
                }
                className="w-full px-2.5 py-2 rounded-lg bg-[#0A162E] border border-[#162B52] text-zinc-100"
              >
                {TRANSITIONS.map((tr) => (
                  <option key={tr} value={tr}>
                    {tr}
                  </option>
                ))}
              </select>
              <SliderField
                label="In Duration"
                value={clip.transitionIn.durationSec}
                min={0.1}
                max={3}
                step={0.1}
                unit="s"
                onChange={(durationSec) =>
                  updateClip(clip.id, {
                    transitionIn: { ...clip.transitionIn, durationSec },
                  })
                }
              />
            </div>

            <div className="pt-3 border-t border-[#162B52] space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Transition Out
              </div>
              <select
                value={clip.transitionOut.type}
                onChange={(e) =>
                  updateClip(clip.id, {
                    transitionOut: {
                      ...clip.transitionOut,
                      type: e.target.value as TransitionType,
                    },
                  })
                }
                className="w-full px-2.5 py-2 rounded-lg bg-[#0A162E] border border-[#162B52] text-zinc-100"
              >
                {TRANSITIONS.map((tr) => (
                  <option key={tr} value={tr}>
                    {tr}
                  </option>
                ))}
              </select>
              <SliderField
                label="Out Duration"
                value={clip.transitionOut.durationSec}
                min={0.1}
                max={3}
                step={0.1}
                unit="s"
                onChange={(durationSec) =>
                  updateClip(clip.id, {
                    transitionOut: { ...clip.transitionOut, durationSec },
                  })
                }
              />
            </div>

            <div className="pt-3 border-t border-[#162B52] space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Keyframes
              </div>
              <div className="flex gap-2">
                <select
                  value={kfProp}
                  onChange={(e) => setKfProp(e.target.value as KeyframeProperty)}
                  className="flex-1 px-2 py-1.5 rounded-lg bg-[#0A162E] border border-[#162B52] text-zinc-100"
                >
                  <option value="x">Position X</option>
                  <option value="y">Position Y</option>
                  <option value="scale">Scale</option>
                  <option value="rotation">Rotation</option>
                  <option value="opacity">Opacity</option>
                </select>
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => addKeyframe(clip.id, kfProp, clip.transform[kfProp])}
                >
                  <KeyRound className="w-3 h-3" />
                  Add
                </Button>
              </div>

              {clip.keyframes.length === 0 ? (
                <p className="text-[11px] text-zinc-500">No keyframes yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {clip.keyframes.map((kf) => (
                    <div
                      key={kf.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0A162E] border border-[#162B52]"
                    >
                      <span className="font-mono text-[11px] text-zinc-300">
                        {kf.property} @ {kf.timeOffsetSec.toFixed(2)}s = {kf.value.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeKeyframe(clip.id, kf.id)}
                        className="text-zinc-500 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'audio' && (
          <>
            <SliderField
              label="Volume"
              value={clip.audio.volume}
              min={0}
              max={2}
              step={0.05}
              unit="x"
              onChange={(volume) =>
                updateClip(clip.id, { audio: { ...clip.audio, volume } }, false)
              }
            />
            <div className="flex gap-2">
              <Button
                variant={clip.audio.muted ? 'danger' : 'secondary'}
                size="xs"
                className="flex-1"
                onClick={() =>
                  updateClip(clip.id, { audio: { ...clip.audio, muted: !clip.audio.muted } })
                }
              >
                {clip.audio.muted ? 'Muted' : 'Mute Clip'}
              </Button>
              <Button
                variant={clip.audio.voiceEnhance ? 'primary' : 'secondary'}
                size="xs"
                className="flex-1"
                onClick={() =>
                  updateClip(clip.id, {
                    audio: { ...clip.audio, voiceEnhance: !clip.audio.voiceEnhance },
                  })
                }
              >
                Voice Enhance
              </Button>
            </div>
            <SliderField
              label="Fade In"
              value={clip.audio.fadeInSec}
              min={0}
              max={5}
              step={0.1}
              unit="s"
              onChange={(fadeInSec) =>
                updateClip(clip.id, { audio: { ...clip.audio, fadeInSec } }, false)
              }
            />
            <SliderField
              label="Fade Out"
              value={clip.audio.fadeOutSec}
              min={0}
              max={5}
              step={0.1}
              unit="s"
              onChange={(fadeOutSec) =>
                updateClip(clip.id, { audio: { ...clip.audio, fadeOutSec } }, false)
              }
            />
            <SliderField
              label="Stereo Pan"
              value={clip.audio.pan}
              min={-1}
              max={1}
              step={0.05}
              onChange={(pan) => updateClip(clip.id, { audio: { ...clip.audio, pan } }, false)}
            />
            <SliderField
              label="Bass Boost"
              value={clip.audio.bassBoost}
              min={-12}
              max={12}
              step={1}
              unit="dB"
              onChange={(bassBoost) =>
                updateClip(clip.id, { audio: { ...clip.audio, bassBoost } }, false)
              }
            />
            <SliderField
              label="Treble Boost"
              value={clip.audio.trebleBoost}
              min={-12}
              max={12}
              step={1}
              unit="dB"
              onChange={(trebleBoost) =>
                updateClip(clip.id, { audio: { ...clip.audio, trebleBoost } }, false)
              }
            />
          </>
        )}

        {activeTab === 'content' && clip.text && (
          <>
            <div>
              <label className="block text-zinc-400 mb-1.5">Text Content</label>
              <textarea
                rows={3}
                value={clip.text.text}
                onChange={(e) =>
                  updateClip(clip.id, { text: { ...clip.text!, text: e.target.value } }, false)
                }
                className="w-full rounded-lg bg-[#0A162E] border border-[#162B52] p-2 text-xs text-white focus:outline-none focus:border-[#00A0F0]"
              />
            </div>

            <SliderField
              label="Font Size"
              value={clip.text.fontSize}
              min={14}
              max={160}
              step={2}
              unit="px"
              onChange={(fontSize) =>
                updateClip(clip.id, { text: { ...clip.text!, fontSize } }, false)
              }
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-zinc-400 mb-1">Text Color</label>
                <input
                  type="color"
                  value={clip.text.color}
                  onChange={(e) =>
                    updateClip(clip.id, { text: { ...clip.text!, color: e.target.value } })
                  }
                  className="w-full h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Animation</label>
                <select
                  value={clip.text.animation}
                  onChange={(e) =>
                    updateClip(clip.id, {
                      text: { ...clip.text!, animation: e.target.value as TextAnimationType },
                    })
                  }
                  className="w-full h-8 px-2 rounded-lg bg-[#0A162E] border border-[#162B52] text-zinc-100"
                >
                  {TEXT_ANIMATIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        {activeTab === 'content' && clip.graphic && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Fill Color</span>
              <input
                type="color"
                value={clip.graphic.fillColor}
                onChange={(e) =>
                  updateClip(clip.id, {
                    graphic: { ...clip.graphic!, fillColor: e.target.value },
                  })
                }
                className="w-10 h-8 rounded border border-zinc-700 bg-transparent cursor-pointer"
              />
            </div>
            {clip.graphic.shape === 'badge' && (
              <div>
                <label className="block text-zinc-400 mb-1">Badge Label</label>
                <input
                  type="text"
                  value={clip.graphic.label ?? ''}
                  onChange={(e) =>
                    updateClip(clip.id, {
                      graphic: { ...clip.graphic!, label: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A162E] border border-[#162B52] text-white"
                />
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
