# EditFlow — Product Requirements Document (PRD)

## 1. Vision
EditFlow is a free, local-first, professional multi-track video editing application inspired by Canva Video Editor, CapCut, and Clipchamp. Users can edit videos, mix multiple audio tracks, apply filters/effects/transitions, animate text & captions, use templates, and export high-resolution MP4/WebM videos locally without watermarks or paid subscriptions.

## 2. Core Pillars
- **Editor Engine**: Deterministic, undoable multi-track timeline operations (trim, split, merge, speed, transform, keyframes).
- **Preview Engine**: Real-time 60fps HTML5 Canvas + Web Audio API playback synchronized to the timeline playhead.
- **Rendering Engine**: Frame-accurate export to MP4 (WebCodecs + `mp4-muxer`) and WebM (`webm-muxer` / `MediaRecorder`) with OfflineAudioContext audio mixing.

## 3. Feature Modules
- **User Management**: Registration, Login, Logout, Profile, Project Dashboard.
- **Media Management**: Video/Image/Audio upload, thumbnail generation, metadata extraction, IndexedDB local storage + API persistence.
- **Video Editor**: Multi-track timeline, trim, split, merge, crop, resize, rotate, flip, speed (0.25x–4x), reverse, freeze frame, PiP, overlays.
- **Audio Editor**: Built-in royalty-free synth/music tracks, multi-track audio, volume, mute, solo, fade-in/out, waveforms, voiceover recording, audio effects (EQ, compressor).
- **Text & Captions**: Titles, captions, subtitles, fonts, styling, animations, SRT import/export.
- **Effects & Transitions**: Filters, color correction (brightness, contrast, saturation, hue, temperature), blur, glitch, film grain/vignette, chroma key (green screen), transitions (crossfade, slide, wipe, zoom), keyframes.
- **Assets & Templates**: Stickers, shapes, graphics, backgrounds, pre-built video templates.
- **Export**: MP4 & WebM, 720p/1080p/1440p/4K, 24/25/30/50/60 FPS, progress tracking, download, error recovery.
- **Optional Local AI Assistant**: Client-side editing suggestions, auto-captioning helper (Web Speech / local heuristics), TTS (Web Speech Synthesis), background removal (chroma/segmentation), voice enhancement (Web Audio EQ/compressor).
