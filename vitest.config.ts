import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      '@editflow/shared-types': path.resolve(__dirname, 'packages/shared-types/src/index.ts'),
      '@editflow/timeline-engine': path.resolve(__dirname, 'packages/timeline-engine/src/index.ts'),
      '@editflow/editor-core': path.resolve(__dirname, 'packages/editor-core/src/index.ts'),
      '@editflow/video-engine': path.resolve(__dirname, 'packages/video-engine/src/index.ts'),
      '@editflow/audio-engine': path.resolve(__dirname, 'packages/audio-engine/src/index.ts'),
      '@editflow/rendering-engine': path.resolve(__dirname, 'packages/rendering-engine/src/index.ts'),
      '@editflow/ui': path.resolve(__dirname, 'packages/ui/src/index.tsx'),
      '@': path.resolve(__dirname, 'apps/web/src'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'packages/*/src/**/*.test.ts'],
    testTimeout: 15000,
  },
});
