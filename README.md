# EditFlow

Professional, free, local-first multi-track video editing platform built with Next.js, TypeScript, HTML5 Canvas, Web Audio API, WebCodecs, and Node.js/Express.

## Quick Start

```bash
npm install
npm run dev
```

- **Web App**: http://localhost:3000
- **API Server**: http://localhost:4000

## Monorepo Structure
- `apps/web`: Next.js frontend & video editor workspace
- `apps/api`: Express + Mongoose backend API (with local JSON fallback)
- `packages/shared-types`: Shared TypeScript contracts
- `packages/timeline-engine`: Deterministic multi-track timeline math
- `packages/editor-core`: Undo/redo command engine & project templates
- `packages/video-engine`: Real-time Canvas compositor & preview player
- `packages/audio-engine`: Web Audio API mixer, waveforms, voiceover & offline audio renderer
- `packages/rendering-engine`: WebCodecs MP4/WebM & MediaRecorder export pipeline
- `packages/ui`: Shared UI components

## Testing
```bash
npm run typecheck
npm test
```
