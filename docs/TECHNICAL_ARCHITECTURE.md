# EditFlow — Technical Architecture

## Monorepo Layout
- `apps/web`: Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS + Zustand + TanStack Query + Lucide React.
- `apps/api`: Node.js + Express + TypeScript + Mongoose (with automatic local JSON persistence fallback when MongoDB is offline).
- `packages/shared-types`: Canonical TypeScript interfaces for Project, Timeline, Track, Clip, Effect, Transition, Keyframe, MediaAsset, ExportSettings.
- `packages/timeline-engine`: Pure deterministic timeline math, track/clip CRUD, trim, split, merge, snapping, SRT import/export.
- `packages/editor-core`: Command/Undo-Redo history manager, project serialization, template loader.
- `packages/video-engine`: HTML5 Canvas compositor, color grading, filters, chroma key, glitch, transitions, keyframe interpolation, real-time PreviewPlayer.
- `packages/audio-engine`: Web Audio API multi-track mixer, waveform peak extractor, fade envelopes, EQ/compressor effects, microphone voiceover recorder, OfflineAudioContext renderer.
- `packages/rendering-engine`: Frame-by-frame export pipeline using WebCodecs (`VideoEncoder`/`AudioEncoder`) + `mp4-muxer`/`webm-muxer` with `MediaRecorder` fallback.
- `packages/ui`: Shared dark-mode design system components.

## Preview-to-Export Parity
Both `PreviewPlayer` (`@editflow/video-engine`) and `ExportRenderer` (`@editflow/rendering-engine`) call the same `CompositeFrame` renderer with the exact same `TimelineState` and `timeSec`, guaranteeing that what you see in the preview canvas is what you get in the exported MP4/WebM.
