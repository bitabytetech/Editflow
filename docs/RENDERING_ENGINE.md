# EditFlow — Rendering Engine Specification

## Pipeline Overview
1. **Timeline Evaluation**: At each frame `t = frameIndex / fps`, `timeline-engine` determines all active clips across video, overlay, image, sticker, and text tracks, sorted by track z-order.
2. **Frame Compositing**: `video-engine` draws background, applies clip transforms (position, scale, rotation, flip, crop, opacity), keyframe interpolations, color adjustments, filters (blur, glitch, vignette, film, chroma key), and transitions (crossfade, slide, wipe, zoom).
3. **Audio Mixing**: `audio-engine` renders all active audio clips and video-clip audio into an `OfflineAudioContext` at 48kHz stereo, applying clip volume, mute/solo, fade-in/out envelopes, speed rate, and EQ/compressor.
4. **Encoding & Muxing**:
   - Primary (WebCodecs): `VideoEncoder` (H.264 `avc1.42001f` for MP4 or VP9 `vp09.00.10.08` for WebM) + `AudioEncoder` (AAC for MP4 or Opus for WebM) muxed via `mp4-muxer` / `webm-muxer` into an in-memory `Blob` for instant zero-watermark download.
   - Fallback: `canvas.captureStream(fps)` + Web Audio `MediaStreamDestination` -> `MediaRecorder` -> WebM Blob.
