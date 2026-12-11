import { describe, expect, it } from 'vitest';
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
  removeClip,
  removeTrack,
  snapTimeToGridOrClips,
  splitClipAtTime,
  srtEntriesToTextClips,
  trimClip,
  updateClip,
} from '../index.js';

describe('@editflow/timeline-engine', () => {
  it('creates empty timeline and manages tracks and clips', () => {
    let tl = createEmptyTimeline();
    expect(tl.tracks).toHaveLength(0);
    expect(tl.durationSec).toBe(0);

    const track = createDefaultTrack({ id: 't1', type: 'video', order: 0 });
    tl = addTrack(tl, track);
    expect(tl.tracks).toHaveLength(1);

    const clip = createDefaultClip({
      id: 'c1',
      trackId: 't1',
      type: 'video',
      startSec: 2,
      durationSec: 5,
    });
    tl = addClip(tl, clip);
    expect(tl.durationSec).toBe(7);

    tl = moveClip(tl, 'c1', 4);
    expect(tl.clips[0].startSec).toBe(4);
    expect(tl.durationSec).toBe(9);

    tl = updateClip(tl, 'c1', { name: 'Updated' });
    expect(tl.clips[0].name).toBe('Updated');

    tl = duplicateClip(tl, 'c1');
    expect(tl.clips).toHaveLength(2);
    expect(tl.clips[1].startSec).toBe(9);
    expect(tl.durationSec).toBe(14);

    tl = removeClip(tl, tl.clips[1].id);
    expect(tl.clips).toHaveLength(1);
    expect(tl.durationSec).toBe(9);

    tl = removeTrack(tl, 't1');
    expect(tl.tracks).toHaveLength(0);
    expect(tl.clips).toHaveLength(0);
    expect(tl.durationSec).toBe(0);
  });

  it('splits, merges, and trims clips accurately', () => {
    let tl = createEmptyTimeline(true);
    const clip = createDefaultClip({
      id: 'c1',
      trackId: 'track-video-1',
      mediaId: 'm1',
      type: 'video',
      startSec: 0,
      durationSec: 10,
      trimInSec: 0,
      trimOutSec: 10,
      sourceDurationSec: 20,
      keyframes: [
        { id: 'k1', timeOffsetSec: 1, property: 'opacity', value: 0.5, easing: 'linear' },
        { id: 'k2', timeOffsetSec: 8, property: 'opacity', value: 1, easing: 'linear' },
      ],
    });
    tl = addClip(tl, clip);
    tl = splitClipAtTime(tl, 'c1', 4);

    expect(tl.clips).toHaveLength(2);
    expect(tl.clips[0].durationSec).toBe(4);
    expect(tl.clips[0].trimOutSec).toBe(4);
    expect(tl.clips[0].keyframes).toHaveLength(1);

    expect(tl.clips[1].startSec).toBe(4);
    expect(tl.clips[1].durationSec).toBe(6);
    expect(tl.clips[1].trimInSec).toBe(4);
    expect(tl.clips[1].keyframes[0].timeOffsetSec).toBe(4);

    tl = mergeAdjacentClips(tl, tl.clips[0].id, tl.clips[1].id);
    expect(tl.clips).toHaveLength(1);
    expect(tl.clips[0].durationSec).toBe(10);
    expect(tl.clips[0].keyframes).toHaveLength(2);

    tl = trimClip(tl, tl.clips[0].id, 2, 7, true);
    expect(tl.clips[0].trimInSec).toBe(2);
    expect(tl.clips[0].trimOutSec).toBe(7);
    expect(tl.clips[0].durationSec).toBe(5);
    expect(tl.clips[0].startSec).toBe(2);
  });

  it('evaluates keyframes with easing and snaps time', () => {
    const clip = createDefaultClip({
      id: 'c1',
      trackId: 't1',
      startSec: 0,
      durationSec: 4,
      keyframes: [
        { id: 'k1', timeOffsetSec: 0, property: 'x', value: -0.5, easing: 'linear' },
        { id: 'k2', timeOffsetSec: 2, property: 'x', value: 0.5, easing: 'linear' },
      ],
    });

    expect(evaluateKeyframes(clip, 0).x).toBeCloseTo(-0.5);
    expect(evaluateKeyframes(clip, 1).x).toBeCloseTo(0);
    expect(evaluateKeyframes(clip, 2).x).toBeCloseTo(0.5);
    expect(evaluateKeyframes(clip, 3).x).toBeCloseTo(0.5);

    let tl = createEmptyTimeline(true);
    tl = addClip(tl, clip);
    expect(getActiveClipsAtTime(tl, 1)).toHaveLength(1);
    expect(getActiveClipsAtTime(tl, 4)).toHaveLength(0);
    expect(snapTimeToGridOrClips(3.92, tl, { snapThresholdSec: 0.15 })).toBe(4);
  });

  it('parses and exports SRT subtitles', () => {
    const srt = `1\n00:00:01,000 --> 00:00:03,500\nHello EditFlow\n\n2\n00:00:04,000 --> 00:00:06,250\nLine one\nLine two\n`;
    const entries = parseSrt(srt);
    expect(entries).toHaveLength(2);
    expect(entries[0].startSec).toBeCloseTo(1);
    expect(entries[0].endSec).toBeCloseTo(3.5);
    expect(entries[1].text).toBe('Line one\nLine two');

    const clips = srtEntriesToTextClips(entries, 'track-text-1');
    expect(clips).toHaveLength(2);
    expect(clips[0].text?.isSubtitle).toBe(true);

    const exported = exportSrt(clips);
    expect(exported).toContain('00:00:01,000 --> 00:00:03,500');
    expect(exported).toContain('Line one\nLine two');
  });
});
