# EditFlow Engineering & Orchestration Rules

1. **Shared Data Model**: All timeline, clip, track, effect, transition, and export operations must use `@editflow/shared-types`.
2. **Real Operations Only**: Never create fake editing buttons or simulated exports. Preview and Export must share the same project & timeline state.
3. **Local-First**: All core editing and export features must work locally without paid APIs or watermarks.
4. **Type Safety**: Strict TypeScript across all packages (`apps/*`, `packages/*`).
5. **Security**: Validate all file uploads (MIME type, size limits), sanitize inputs, never commit secrets.
6. **Testing**: Every engine module (`timeline-engine`, `editor-core`, `video-engine`, `audio-engine`, `rendering-engine`) must have unit tests.
