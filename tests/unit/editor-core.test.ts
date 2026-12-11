import { describe, expect, it } from 'vitest';
import {
  HistoryManager,
  createNewProject,
  generateLocalAiSuggestions,
  getBuiltInTemplates,
} from '@editflow/editor-core';
import {
  addClip,
  createDefaultClip,
  createEmptyTimeline,
} from '@editflow/timeline-engine';

describe('editor-core unit tests', () => {
  describe('HistoryManager', () => {
    it('supports push, undo, redo, and clear', () => {
      const history = new HistoryManager<{ count: number }>();
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
      expect(history.undo({ count: 0 })).toBeNull();
      expect(history.redo({ count: 0 })).toBeNull();

      let current = { count: 0 };
      history.push(current);
      current = { count: 1 };
      history.push(current);
      current = { count: 2 };

      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(false);

      const undone1 = history.undo(current);
      expect(undone1).toEqual({ count: 1 });
      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(true);

      const undone2 = history.undo(undone1!);
      expect(undone2).toEqual({ count: 0 });
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(true);

      const redone1 = history.redo(undone2!);
      expect(redone1).toEqual({ count: 1 });
      const redone2 = history.redo(redone1!);
      expect(redone2).toEqual({ count: 2 });
      expect(history.canRedo()).toBe(false);

      history.clear();
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('deep-clones snapshots on push so external mutations do not corrupt history', () => {
      const history = new HistoryManager<{ nested: { value: string } }>();
      const state = { nested: { value: 'initial' } };
      history.push(state);
      state.nested.value = 'mutated';

      const restored = history.undo({ nested: { value: 'current' } });
      expect(restored).toEqual({ nested: { value: 'initial' } });
    });

    it('enforces maxHistory cap by evicting oldest snapshots', () => {
      const history = new HistoryManager<number>(3);
      history.push(1);
      history.push(2);
      history.push(3);
      history.push(4); // evicts 1

      expect(history.undo(5)).toBe(4);
      expect(history.undo(4)).toBe(3);
      expect(history.undo(3)).toBe(2);
      expect(history.undo(2)).toBeNull();
      expect(history.canUndo()).toBe(false);
    });

    it('clears redo branch when a new snapshot is pushed after undo', () => {
      const history = new HistoryManager<string>();
      history.push('A');
      history.push('B');

      const afterUndo = history.undo('C');
      expect(afterUndo).toBe('B');
      expect(history.canRedo()).toBe(true);

      history.push('B-branch');
      expect(history.canRedo()).toBe(false);
      expect(history.redo('D')).toBeNull();
      expect(history.undo('D')).toBe('B-branch');
    });
  });

  describe('createNewProject', () => {
    it('creates a default 1080p 30fps project with an empty timeline', () => {
      const project = createNewProject('My Video');
      expect(project.id).toMatch(/^proj_/);
      expect(project.title).toBe('My Video');
      expect(project.resolution).toEqual({ width: 1920, height: 1080, label: '1080p HD' });
      expect(project.fps).toBe(30);
      expect(project.backgroundColor).toBe('#09090b');
      expect(project.timeline.tracks.map((t) => t.type)).toEqual([
        'video',
        'overlay',
        'sticker',
        'text',
        'audio',
      ]);
      expect(project.timeline.clips).toEqual([]);
      expect(new Date(project.createdAt).toISOString()).toBe(project.createdAt);
      expect(new Date(project.updatedAt).toISOString()).toBe(project.updatedAt);
    });

    it('respects custom id, resolution, and fps options', () => {
      const project = createNewProject('4K 60fps', {
        id: 'custom-id',
        width: 3840,
        height: 2160,
        fps: 60,
      });

      expect(project.id).toBe('custom-id');
      expect(project.resolution.width).toBe(3840);
      expect(project.resolution.height).toBe(2160);
      expect(project.fps).toBe(60);
    });

    it('clones template properties and timeline when created from a template', () => {
      const templates = getBuiltInTemplates();
      const ytTemplate = templates.find((t) => t.id === 'tpl_youtube_intro')!;
      const project = createNewProject('YT Intro Copy', { template: ytTemplate });

      expect(project.resolution).toEqual(ytTemplate.resolution);
      expect(project.fps).toBe(ytTemplate.fps);
      expect(project.backgroundColor).toBe(ytTemplate.backgroundColor);
      expect(project.timeline.clips.length).toBe(ytTemplate.timeline.clips.length);

      // Mutating project timeline must not mutate the template
      project.timeline.clips.pop();
      expect(project.timeline.clips.length).toBe(ytTemplate.timeline.clips.length - 1);
    });
  });

  describe('getBuiltInTemplates', () => {
    it('returns starter templates with valid metadata and timelines', () => {
      const templates = getBuiltInTemplates();
      expect(templates.length).toBeGreaterThanOrEqual(4);

      const ids = templates.map((t) => t.id);
      expect(ids).toContain('tpl_blank_1080p');
      expect(ids).toContain('tpl_youtube_intro');
      expect(ids).toContain('tpl_reels_vertical');
      expect(ids).toContain('tpl_product_promo');

      for (const tpl of templates) {
        expect(tpl.name.length).toBeGreaterThan(0);
        expect(tpl.category.length).toBeGreaterThan(0);
        expect(tpl.resolution.width).toBeGreaterThan(0);
        expect(tpl.resolution.height).toBeGreaterThan(0);
        expect(tpl.timeline.tracks.length).toBeGreaterThan(0);
      }
    });
  });

  describe('generateLocalAiSuggestions', () => {
    it('returns no suggestions for an empty timeline', () => {
      const tl = createEmptyTimeline(true);
      expect(generateLocalAiSuggestions(tl)).toEqual([]);
    });

    it('suggests intro title and audio fade when a single video clip lacks text and fades', () => {
      let tl = createEmptyTimeline(true);
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'v1',
          trackId: 'track-video-1',
          type: 'video',
          startSec: 0,
          durationSec: 5,
        })
      );

      const suggestions = generateLocalAiSuggestions(tl);
      const actionTypes = suggestions.map((s) => s.actionType);
      expect(actionTypes).toContain('add-intro-title');
      expect(actionTypes).toContain('add-fade');
      expect(suggestions.find((s) => s.id === 'sug_crossfade')).toBeUndefined();
    });

    it('suggests crossfade when 2+ video clips lack transitionIn and omits resolved suggestions', () => {
      let tl = createEmptyTimeline(true);
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'v1',
          trackId: 'track-video-1',
          type: 'video',
          startSec: 0,
          durationSec: 4,
          audio: {
            volume: 1,
            muted: false,
            fadeInSec: 0.5,
            fadeOutSec: 0.5,
            pan: 0,
            voiceEnhance: false,
            bassBoost: 0,
            trebleBoost: 0,
          },
        })
      );
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'v2',
          trackId: 'track-video-1',
          type: 'video',
          startSec: 4,
          durationSec: 4,
          audio: {
            volume: 1,
            muted: false,
            fadeInSec: 0.5,
            fadeOutSec: 0.5,
            pan: 0,
            voiceEnhance: false,
            bassBoost: 0,
            trebleBoost: 0,
          },
        })
      );
      tl = addClip(
        tl,
        createDefaultClip({
          id: 't1',
          trackId: 'track-text-1',
          type: 'text',
          startSec: 0,
          durationSec: 3,
        })
      );

      const suggestions = generateLocalAiSuggestions(tl);
      expect(suggestions.map((s) => s.id)).toEqual(['sug_crossfade']);
    });
  });
});
