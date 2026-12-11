import type { SrtEntry, TimelineClip } from '@editflow/shared-types';
import { createDefaultClip } from './factories.js';

const TIMECODE_REGEX =
  /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})/;

function parseTimecodeToSec(h: string, m: string, s: string, ms: string): number {
  return (
    parseInt(h, 10) * 3600 +
    parseInt(m, 10) * 60 +
    parseInt(s, 10) +
    parseInt(ms, 10) / 1000
  );
}

function formatSecToSrtTimecode(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = Math.floor(safe % 60);
  const millis = Math.round((safe - Math.floor(safe)) * 1000);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const mmm = String(millis === 1000 ? 999 : millis).padStart(3, '0');

  return `${hh}:${mm}:${ss},${mmm}`;
}

/**
 * Parses an SRT subtitle string into structured SrtEntry items.
 */
export function parseSrt(srtText: string): SrtEntry[] {
  const cleaned = srtText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\n{2,}/);
  const entries: SrtEntry[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l, idx) => idx > 0 || l.trim().length > 0);

    if (lines.length < 2) continue;

    let timeLineIdx = lines.findIndex((line) => TIMECODE_REGEX.test(line));
    if (timeLineIdx === -1) continue;

    const match = lines[timeLineIdx].match(TIMECODE_REGEX);
    if (!match) continue;

    const index =
      timeLineIdx > 0 && /^\d+$/.test(lines[0].trim())
        ? parseInt(lines[0].trim(), 10)
        : entries.length + 1;

    const startSec = parseTimecodeToSec(match[1], match[2], match[3], match[4]);
    const endSec = parseTimecodeToSec(match[5], match[6], match[7], match[8]);
    const text = lines
      .slice(timeLineIdx + 1)
      .join('\n')
      .trim();

    if (!text) continue;

    entries.push({
      index,
      startSec,
      endSec: Math.max(startSec + 0.05, endSec),
      text,
    });
  }

  return entries;
}

/**
 * Serializes text/subtitle TimelineClips into standard SRT format.
 */
export function exportSrt(clips: TimelineClip[]): string {
  const textClips = clips
    .filter((clip) => clip.type === 'text' && clip.text && clip.text.text.trim().length > 0)
    .slice()
    .sort((a, b) => a.startSec - b.startSec);

  return textClips
    .map((clip, i) => {
      const start = formatSecToSrtTimecode(clip.startSec);
      const end = formatSecToSrtTimecode(clip.startSec + clip.durationSec);
      const content = clip.text!.text.trim();
      return `${i + 1}\n${start} --> ${end}\n${content}`;
    })
    .join('\n\n')
    .concat(textClips.length > 0 ? '\n' : '');
}

/**
 * Converts parsed SrtEntry items into subtitle TimelineClips assigned to trackId.
 */
export function srtEntriesToTextClips(entries: SrtEntry[], trackId: string): TimelineClip[] {
  return entries.map((entry, idx) => {
    const durationSec = Math.max(0.1, entry.endSec - entry.startSec);
    return createDefaultClip({
      trackId,
      type: 'text',
      name: `Subtitle ${entry.index || idx + 1}`,
      startSec: Math.max(0, entry.startSec),
      durationSec,
      sourceDurationSec: durationSec,
      trimInSec: 0,
      trimOutSec: durationSec,
      transform: {
        x: 0,
        y: 0.72,
        scale: 1,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
      },
      text: {
        text: entry.text,
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 36,
        fontWeight: 'bold',
        color: '#ffffff',
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        strokeColor: '#000000',
        strokeWidth: 2,
        align: 'center',
        animation: 'none',
        isSubtitle: true,
      },
    });
  });
}
