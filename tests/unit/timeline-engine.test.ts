import { describe, expect, it } from 'vitest';
import type { Keyframe, TimelineClip } from '@editflow/shared-types';
import {
  addClip,
  addTrack,
  createDefaultClip,
  createDefaultTrack,
  createEmptyTimeline,
  duplicateClip,
  evaluateKeyframes,
  exportSrt,
  getActiveClipsAtTime,
  mergeAdjacentClips,
  moveClip,
  parseSrt,
  removeTrack,
  splitClipAtTime,
  srtEntriesToTextClips,
  trimClip,
} from '@editflow/timeline-engine';

describe('timeline-engine unit tests', () => {
  describe('createEmptyTimeline, addTrack, removeTrack', () => {
    it('creates an empty timeline with no tracks by default', () => {
      const tl = createEmptyTimeline();
      expect(tl.tracks).toEqual([]);
      expect(tl.clips).toEqual([]);
      expect(tl.markers).toEqual([]);
      expect(tl.durationSec).toBe(0);
    });

    it('creates default starter tracks when withDefaultTracks is true', () => {
      const tl = createEmptyTimeline(true);
      expect(tl.tracks.length).toBe(5);
      expect(tl.tracks.map((t) => t.type)).toEqual([
        'video',
        'overlay',
        'sticker',
        'text',
        'audio',
      ]);
      expect(tl.durationSec).toBe(0);
    });

    it('adds tracks in sorted order and assigns incremental order when omitted', () => {
      let tl = createEmptyTimeline();
      tl = addTrack(tl, { id: 't-audio', type: 'audio', order: 2 });
      tl = addTrack(tl, { id: 't-video', type: 'video', order: 0 });
      tl = addTrack(tl, { id: 't-auto', type: 'text' });

      expect(tl.tracks.map((t) => t.id)).toEqual(['t-video', 't-audio', 't-auto']);
      expect(tl.tracks[2].order).toBe(3);
    });

    it('removes a track along with its clips and recalculates duration', () => {
      let tl = createEmptyTimeline();
      tl = addTrack(tl, createDefaultTrack({ id: 't1', type: 'video', order: 0 }));
      tl = addTrack(tl, createDefaultTrack({ id: 't2', type: 'audio', order: 1 }));
      tl = addClip(tl, createDefaultClip({ id: 'c1', trackId: 't1', startSec: 0, durationSec: 10 }));
      tl = addClip(tl, createDefaultClip({ id: 'c2', trackId: 't2', startSec: 1, durationSec: 3 }));

      expect(tl.durationSec).toBe(10);

      tl = removeTrack(tl, 't1');
      expect(tl.tracks.map((t) => t.id)).toEqual(['t2']);
      expect(tl.clips.map((c) => c.id)).toEqual(['c2']);
      expect(tl.durationSec).toBe(4);
    });
  });

  describe('addClip & moveClip', () => {
    it('adds clips, clamps negative startSec and minimum duration, and updates durationSec', () => {
      let tl = createEmptyTimeline();
      tl = addTrack(tl, createDefaultTrack({ id: 't1', type: 'video', order: 0 }));

      tl = addClip(
        tl,
        createDefaultClip({ id: 'c1', trackId: 't1', startSec: -3, durationSec: 0.001 })
      );
      expect(tl.clips[0].startSec).toBe(0);
      expect(tl.clips[0].durationSec).toBe(0.05);
      expect(tl.durationSec).toBe(0.05);

      tl = addClip(tl, createDefaultClip({ id: 'c2', trackId: 't1', startSec: 2, durationSec: 4 }));
      expect(tl.durationSec).toBe(6);
    });

    it('moves a clip to a new start time and optionally a new track', () => {
      let tl = createEmptyTimeline();
      tl = addTrack(tl, createDefaultTrack({ id: 't1', type: 'video', order: 0 }));
      tl = addTrack(tl, createDefaultTrack({ id: 't2', type: 'overlay', order: 1 }));
      tl = addClip(tl, createDefaultClip({ id: 'c1', trackId: 't1', startSec: 1, durationSec: 3 }));

      tl = moveClip(tl, 'c1', 5, 't2');
      expect(tl.clips[0].startSec).toBe(5);
      expect(tl.clips[0].trackId).toBe('t2');
      expect(tl.durationSec).toBe(8);

      tl = moveClip(tl, 'c1', -2);
      expect(tl.clips[0].startSec).toBe(0);
      expect(tl.durationSec).toBe(3);
    });
  });

  describe('trimClip', () => {
    it('trims end handle without changing startSec', () => {
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c1',
          trackId: 't1',
          type: 'video',
          startSec: 2,
          durationSec: 10,
          sourceDurationSec: 10,
          trimInSec: 0,
          trimOutSec: 10,
        })
      );

      tl = trimClip(tl, 'c1', 0, 6, false);
      const trimmed = tl.clips[0];
      expect(trimmed.startSec).toBe(2);
      expect(trimmed.trimInSec).toBe(0);
      expect(trimmed.trimOutSec).toBe(6);
      expect(trimmed.durationSec).toBe(6);
      expect(tl.durationSec).toBe(8);
    });

    it('trims start handle with adjustStartSec=true so the out-point stays anchored', () => {
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c1',
          trackId: 't1',
          type: 'video',
          startSec: 2,
          durationSec: 8,
          sourceDurationSec: 10,
          trimInSec: 0,
          trimOutSec: 8,
          speed: 1,
        })
      );

      // Out point is at 2 + 8 = 10s. Trimming in by +3s should move startSec to 5s and duration to 5s.
      tl = trimClip(tl, 'c1', 3, 8, true);
      const trimmed = tl.clips[0];
      expect(trimmed.trimInSec).toBe(3);
      expect(trimmed.trimOutSec).toBe(8);
      expect(trimmed.startSec).toBe(5);
      expect(trimmed.durationSec).toBe(5);
      expect(trimmed.startSec + trimmed.durationSec).toBe(10);
    });

    it('respects clip speed when trimming', () => {
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c1',
          trackId: 't1',
          type: 'video',
          startSec: 0,
          durationSec: 5,
          sourceDurationSec: 10,
          trimInSec: 0,
          trimOutSec: 10,
          speed: 2,
        })
      );

      tl = trimClip(tl, 'c1', 2, 8, true);
      const trimmed = tl.clips[0];
      expect(trimmed.durationSec).toBe(3); // (8 - 2) / 2
      expect(trimmed.startSec).toBe(1); // (2 - 0) / 2
    });
  });

  describe('splitClipAtTime & mergeAdjacentClips', () => {
    it('splits a clip at timestamp, preserving keyframes and clearing inner transitions', () => {
      const keyframes: Keyframe[] = [
        { id: 'kf1', property: 'opacity', timeOffsetSec: 1, value: 0.5, easing: 'linear' },
        { id: 'kf2', property: 'opacity', timeOffsetSec: 4, value: 1, easing: 'linear' },
      ];
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c1',
          trackId: 't1',
          type: 'video',
          mediaId: 'media-1',
          startSec: 2,
          durationSec: 6,
          sourceDurationSec: 6,
          trimInSec: 0,
          trimOutSec: 6,
          transitionIn: { type: 'crossfade', durationSec: 0.5 },
          transitionOut: { type: 'crossfade', durationSec: 0.5 },
          keyframes,
        })
      );

      // Split at 5s -> left is [2..5] (duration 3), right is [5..8] (duration 3)
      tl = splitClipAtTime(tl, 'c1', 5);
      expect(tl.clips).toHaveLength(2);

      const [left, right] = tl.clips;
      expect(left.startSec).toBe(2);
      expect(left.durationSec).toBe(3);
      expect(left.trimInSec).toBe(0);
      expect(left.trimOutSec).toBe(3);
      expect(left.transitionIn.type).toBe('crossfade');
      expect(left.transitionOut.type).toBe('none');
      expect(left.keyframes).toHaveLength(1);
      expect(left.keyframes[0].timeOffsetSec).toBe(1);

      expect(right.startSec).toBe(5);
      expect(right.durationSec).toBe(3);
      expect(right.trimInSec).toBe(3);
      expect(right.trimOutSec).toBe(6);
      expect(right.transitionIn.type).toBe('none');
      expect(right.transitionOut.type).toBe('crossfade');
      expect(right.keyframes).toHaveLength(1);
      expect(right.keyframes[0].timeOffsetSec).toBe(1); // 4 - 3
    });

    it('does not split if splitTimeSec is outside clip bounds or too close to edges', () => {
      let tl = createEmptyTimeline();
      tl = addClip(tl, createDefaultClip({ id: 'c1', trackId: 't1', startSec: 2, durationSec: 4 }));

      expect(splitClipAtTime(tl, 'c1', 2.02).clips).toHaveLength(1);
      expect(splitClipAtTime(tl, 'c1', 5.98).clips).toHaveLength(1);
      expect(splitClipAtTime(tl, 'c1', 10).clips).toHaveLength(1);
    });

    it('merges two adjacent compatible clips and shifts second clip keyframes', () => {
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c1',
          trackId: 't1',
          type: 'video',
          mediaId: 'm1',
          startSec: 1,
          durationSec: 4,
          trimInSec: 0,
          trimOutSec: 4,
          keyframes: [{ id: 'k1', property: 'x', timeOffsetSec: 1, value: 10, easing: 'linear' }],
        })
      );
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c2',
          trackId: 't1',
          type: 'video',
          mediaId: 'm1',
          startSec: 5,
          durationSec: 3,
          trimInSec: 4,
          trimOutSec: 7,
          transitionOut: { type: 'crossfade', durationSec: 0.4 },
          keyframes: [{ id: 'k2', property: 'x', timeOffsetSec: 2, value: 50, easing: 'linear' }],
        })
      );

      tl = mergeAdjacentClips(tl, 'c1', 'c2');
      expect(tl.clips).toHaveLength(1);
      const merged = tl.clips[0];
      expect(merged.startSec).toBe(1);
      expect(merged.durationSec).toBe(7);
      expect(merged.trimInSec).toBe(0);
      expect(merged.trimOutSec).toBe(7);
      expect(merged.transitionOut.type).toBe('crossfade');
      expect(merged.keyframes.map((k) => k.timeOffsetSec)).toEqual([1, 6]); // 2 + (5 - 1)
    });

    it('refuses to merge non-adjacent or incompatible clips', () => {
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({ id: 'c1', trackId: 't1', type: 'video', mediaId: 'm1', startSec: 0, durationSec: 2 })
      );
      tl = addClip(
        tl,
        createDefaultClip({ id: 'c2', trackId: 't1', type: 'video', mediaId: 'm1', startSec: 3, durationSec: 2 })
      );
      tl = addClip(
        tl,
        createDefaultClip({ id: 'c3', trackId: 't2', type: 'video', mediaId: 'm1', startSec: 2, durationSec: 2 })
      );

      expect(mergeAdjacentClips(tl, 'c1', 'c2').clips).toHaveLength(3);
      expect(mergeAdjacentClips(tl, 'c1', 'c3').clips).toHaveLength(3);
      expect(mergeAdjacentClips(tl, 'c1', 'c1').clips).toHaveLength(3);
    });
  });

  describe('duplicateClip & getActiveClipsAtTime', () => {
    it('duplicates a clip immediately after original with new IDs', () => {
      let tl = createEmptyTimeline();
      tl = addClip(
        tl,
        createDefaultClip({
          id: 'c1',
          trackId: 't1',
          name: 'Intro',
          startSec: 2,
          durationSec: 4,
          keyframes: [{ id: 'kf1', property: 'opacity', timeOffsetSec: 0, value: 1, easing: 'linear' }],
        })
      );

      tl = duplicateClip(tl, 'c1');
      expect(tl.clips).toHaveLength(2);
      const copy = tl.clips[1];
      expect(copy.id).not.toBe('c1');
      expect(copy.name).toBe('Intro (Copy)');
      expect(copy.startSec).toBe(6);
      expect(copy.durationSec).toBe(4);
      expect(copy.keyframes[0].id).not.toBe('kf1');
      expect(tl.durationSec).toBe(10);
    });

    it('returns active clips ordered by track order and respects visibleOnly', () => {
      let tl = createEmptyTimeline();
      tl = addTrack(tl, createDefaultTrack({ id: 't-top', type: 'text', order: 2, visible: true }));
      tl = addTrack(tl, createDefaultTrack({ id: 't-hidden', type: 'overlay', order: 1, visible: false }));
      tl = addTrack(tl, createDefaultTrack({ id: 't-base', type: 'video', order: 0, visible: true }));

      tl = addClip(tl, createDefaultClip({ id: 'c-top', trackId: 't-top', startSec: 1, durationSec: 4 }));
      tl = addClip(tl, createDefaultClip({ id: 'c-hidden', trackId: 't-hidden', startSec: 0, durationSec: 5 }));
      tl = addClip(tl, createDefaultClip({ id: 'c-base', trackId: 't-base', startSec: 2, durationSec: 3 }));

      // At t=2: all 3 are active, ordered by track order (0, 1, 2)
      expect(getActiveClipsAtTime(tl, 2).map((c) => c.id)).toEqual(['c-base', 'c-hidden', 'c-top']);

      // visibleOnly excludes c-hidden
      expect(getActiveClipsAtTime(tl, 2, { visibleOnly: true }).map((c) => c.id)).toEqual([
        'c-base',
        'c-top',
      ]);

      // Exclusive end boundary: c-base ends at 5s
      expect(getActiveClipsAtTime(tl, 5).map((c) => c.id)).toEqual([]);
    });
  });

  describe('evaluateKeyframes', () => {
    it('evaluates linear interpolation and clamps outside keyframe bounds', () => {
      const clip: TimelineClip = createDefaultClip({
        keyframes: [
          { id: 'k1', property: 'x', timeOffsetSec: 1, value: 0, easing: 'linear' },
          { id: 'k2', property: 'x', timeOffsetSec: 3, value: 100, easing: 'linear' },
          { id: 'k3', property: 'opacity', timeOffsetSec: 0, value: -0.5, easing: 'linear' },
          { id: 'k4', property: 'scale', timeOffsetSec: 0, value: 0, easing: 'linear' },
        ],
      });

      expect(evaluateKeyframes(clip, 0).x).toBe(0);
      expect(evaluateKeyframes(clip, 1.5).x).toBe(25);
      expect(evaluateKeyframes(clip, 2).x).toBe(50);
      expect(evaluateKeyframes(clip, 5).x).toBe(100);
      expect(evaluateKeyframes(clip, 0).opacity).toBe(0);
      expect(evaluateKeyframes(clip, 0).scale).toBe(0.01);
    });

    it('evaluates ease-in, ease-out, and ease-in-out curves accurately', () => {
      const makeClipWithEasing = (easing: Keyframe['easing']) =>
        createDefaultClip({
          keyframes: [
            { id: 'k1', property: 'y', timeOffsetSec: 0, value: 0, easing: 'linear' },
            { id: 'k2', property: 'y', timeOffsetSec: 4, value: 100, easing },
          ],
        });

      // At t=1 (rawT = 0.25):
      // ease-in: 0.25^2 = 0.0625 -> 6.25
      expect(evaluateKeyframes(makeClipWithEasing('ease-in'), 1).y).toBeCloseTo(6.25, 5);
      // ease-out: 1 - (0.75)^2 = 0.4375 -> 43.75
      expect(evaluateKeyframes(makeClipWithEasing('ease-out'), 1).y).toBeCloseTo(43.75, 5);
      // ease-in-out: 2 * 0.25^2 = 0.125 -> 12.5
      expect(evaluateKeyframes(makeClipWithEasing('ease-in-out'), 1).y).toBeCloseTo(12.5, 5);

      // At t=2 (rawT = 0.5):
      expect(evaluateKeyframes(makeClipWithEasing('ease-in'), 2).y).toBeCloseTo(25, 5);
      expect(evaluateKeyframes(makeClipWithEasing('ease-out'), 2).y).toBeCloseTo(75, 5);
      expect(evaluateKeyframes(makeClipWithEasing('ease-in-out'), 2).y).toBeCloseTo(50, 5);
    });
  });

  describe('parseSrt, exportSrt, srtEntriesToTextClips', () => {
    const sampleSrt = `\uFEFF1\r\n00:00:01,500 --> 00:00:04,000\r\nHello EditFlow\r\nSecond line\r\n\r\n2\r\n00:00:05.250 --> 00:00:08.750\r\nFinal subtitle\r\n`;

    it('parses SRT with BOM, CRLF, comma/dot millis, and multiline captions', () => {
      const entries = parseSrt(sampleSrt);
      expect(entries).toHaveLength(2);
      expect(entries[0]).toEqual({
        index: 1,
        startSec: 1.5,
        endSec: 4.0,
        text: 'Hello EditFlow\nSecond line',
      });
      expect(entries[1]).toEqual({
        index: 2,
        startSec: 5.25,
        endSec: 8.75,
        text: 'Final subtitle',
      });
    });

    it('converts SRT entries into subtitle text clips and round-trips via exportSrt', () => {
      const entries = parseSrt(sampleSrt);
      const clips = srtEntriesToTextClips(entries, 'track-text-1');

      expect(clips).toHaveLength(2);
      expect(clips[0].trackId).toBe('track-text-1');
      expect(clips[0].type).toBe('text');
      expect(clips[0].startSec).toBe(1.5);
      expect(clips[0].durationSec).toBe(2.5);
      expect(clips[0].text?.isSubtitle).toBe(true);
      expect(clips[0].text?.text).toBe('Hello EditFlow\nSecond line');

      const nonTextClip = createDefaultClip({ type: 'video', startSec: 0, durationSec: 5 });
      const exported = exportSrt([nonTextClip, ...clips]);

      expect(exported).toContain('1\n00:00:01,500 --> 00:00:04,000\nHello EditFlow\nSecond line');
      expect(exported).toContain('2\n00:00:05,250 --> 00:00:08,750\nFinal subtitle');

      const reparsed = parseSrt(exported);
      expect(reparsed).toEqual(entries);
    });
  });
});
