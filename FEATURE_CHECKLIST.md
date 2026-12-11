# EditFlow — Feature Checklist

## A. User Management
- [x] Registration (`POST /api/auth/register`)
- [x] Login / Logout (`POST /api/auth/login`, `POST /api/auth/logout`)
- [x] Profile (`GET /api/auth/me`, `PATCH /api/auth/me`)
- [x] Project Dashboard (`/dashboard` + Guest mode)

## B. Media Management
- [x] Video / Image / Audio upload (IndexedDB + `POST /api/media/upload`)
- [x] Thumbnail generation & metadata extraction
- [x] Media library

## C. Video Editor
- [x] Multi-track timeline
- [x] Trim, Split, Merge, Duplicate, Delete
- [x] Crop, Resize, Rotate, Flip
- [x] Speed adjustment, Reverse, Freeze frame
- [x] Picture-in-picture, Overlays
- [x] Undo / Redo (`HistoryManager`)

## D. Audio Editor
- [x] Built-in Music library (5 procedural Web Audio synth tracks)
- [x] Multiple audio tracks
- [x] Volume, Mute, Solo, Fade-in, Fade-out, Pan
- [x] Waveforms (`extractWaveformPeaks`)
- [x] Voiceover recording (`VoiceoverRecorder`)
- [x] Audio effects (Voice Enhance EQ/Compressor, Bass/Treble boost)

## E. Text Editor
- [x] Titles, Captions, Subtitles
- [x] Fonts, styling, animated text (`fade-in`, `slide-up`, `typewriter`, `pop`, `bounce`)
- [x] SRT import and export (`parseSrt`, `exportSrt`)

## F. Effects & Transitions
- [x] Filters & Color correction
- [x] Blur, Glitch, Film effects, Green screen (Chroma Key)
- [x] Transitions (`crossfade`, `slide-*`, `wipe-left`, `zoom-*`) & Keyframes

## G. Assets & Templates
- [x] Stickers, Shapes, Graphics, Backgrounds
- [x] Pre-built Templates (`getBuiltInTemplates`, `/api/templates`)

## H. Export
- [x] MP4 (WebCodecs + `mp4-muxer`) & WebM (`webm-muxer` / `MediaRecorder` fallback)
- [x] 720p, 1080p, 1440p, 4K
- [x] 24, 25, 30, 50, 60 FPS
- [x] Export progress, Download, Error recovery

## I. Optional Local AI Features
- [x] AI editing assistant & suggestions (`generateLocalAiSuggestions`)
- [x] Auto subtitles helper & TTS (Web Speech Synthesis)
- [x] Voice enhancement (Web Audio EQ/compressor)
