import type { BuiltInMusicTrack } from '@editflow/shared-types';

export const BUILT_IN_MUSIC_TRACKS: BuiltInMusicTrack[] = [
  {
    id: 'music-lofi-chill',
    title: 'Midnight Study',
    artist: 'EditFlow Studio',
    mood: 'Chill / Lo-Fi',
    bpm: 78,
    durationSec: 30,
    synthPreset: 'lofi-chill',
  },
  {
    id: 'music-upbeat-pop',
    title: 'Sunny Horizon',
    artist: 'EditFlow Studio',
    mood: 'Upbeat / Happy',
    bpm: 118,
    durationSec: 30,
    synthPreset: 'upbeat-pop',
  },
  {
    id: 'music-cinematic-pad',
    title: 'Starlight Drift',
    artist: 'EditFlow Studio',
    mood: 'Cinematic / Emotional',
    bpm: 70,
    durationSec: 30,
    synthPreset: 'cinematic-pad',
  },
  {
    id: 'music-ambient-pulse',
    title: 'Deep Focus',
    artist: 'EditFlow Studio',
    mood: 'Ambient / Minimal',
    bpm: 90,
    durationSec: 30,
    synthPreset: 'ambient-pulse',
  },
  {
    id: 'music-corporate-tech',
    title: 'Future Forward',
    artist: 'EditFlow Studio',
    mood: 'Corporate / Tech',
    bpm: 110,
    durationSec: 30,
    synthPreset: 'corporate-tech',
  },
];

interface PresetConfig {
  bpm: number;
  chords: number[][];
  bass: number[];
  arp: number[];
  padWave: OscillatorType;
  arpWave: OscillatorType;
  padFilterHz: number;
  arpFilterHz: number;
  padGain: number;
  arpGain: number;
  bassGain: number;
  arpSubdivision: number; // notes per beat (e.g. 2 = eighth notes, 4 = sixteenth)
  drumStyle: 'lofi' | 'pop' | 'pulse' | 'none';
  padAttack: number;
}

const PRESET_CONFIGS: Record<BuiltInMusicTrack['synthPreset'], PresetConfig> = {
  'lofi-chill': {
    bpm: 78,
    // Fmaj7 - Em7 - Dm7 - Cmaj7
    chords: [
      [53, 57, 60, 64],
      [52, 55, 59, 62],
      [50, 53, 57, 60],
      [48, 52, 55, 59],
    ],
    bass: [41, 40, 38, 36],
    arp: [69, 72, 76, 72, 67, 71, 74, 71, 65, 69, 72, 69, 64, 67, 71, 67],
    padWave: 'triangle',
    arpWave: 'sine',
    padFilterHz: 950,
    arpFilterHz: 1400,
    padGain: 0.14,
    arpGain: 0.09,
    bassGain: 0.18,
    arpSubdivision: 2,
    drumStyle: 'lofi',
    padAttack: 0.18,
  },
  'upbeat-pop': {
    bpm: 118,
    // C - G - Am - F
    chords: [
      [60, 64, 67],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
    ],
    bass: [36, 43, 45, 41],
    arp: [72, 76, 79, 76, 71, 74, 79, 74, 69, 72, 76, 72, 69, 72, 77, 72],
    padWave: 'sawtooth',
    arpWave: 'triangle',
    padFilterHz: 2200,
    arpFilterHz: 3400,
    padGain: 0.09,
    arpGain: 0.12,
    bassGain: 0.2,
    arpSubdivision: 2,
    drumStyle: 'pop',
    padAttack: 0.06,
  },
  'cinematic-pad': {
    bpm: 70,
    // Am9 - Fmaj7 - Cmaj7 - Gsus4
    chords: [
      [45, 52, 55, 59, 64],
      [41, 48, 53, 57, 60],
      [48, 55, 59, 64, 67],
      [43, 50, 55, 60, 62],
    ],
    bass: [33, 29, 36, 31],
    arp: [64, 67, 71, 76, 60, 64, 69, 72, 64, 67, 71, 74, 62, 67, 72, 74],
    padWave: 'sawtooth',
    arpWave: 'sine',
    padFilterHz: 1100,
    arpFilterHz: 1800,
    padGain: 0.11,
    arpGain: 0.07,
    bassGain: 0.2,
    arpSubdivision: 1,
    drumStyle: 'none',
    padAttack: 0.65,
  },
  'ambient-pulse': {
    bpm: 90,
    // Dm9 - Bbmaj7 - Fmaj7 - C
    chords: [
      [50, 57, 60, 64],
      [46, 53, 57, 62],
      [53, 57, 60, 64],
      [48, 55, 60, 64],
    ],
    bass: [38, 34, 41, 36],
    arp: [62, 69, 72, 76, 65, 69, 74, 77, 65, 69, 72, 76, 64, 67, 72, 76],
    padWave: 'sine',
    arpWave: 'triangle',
    padFilterHz: 1400,
    arpFilterHz: 1600,
    padGain: 0.13,
    arpGain: 0.08,
    bassGain: 0.16,
    arpSubdivision: 2,
    drumStyle: 'pulse',
    padAttack: 0.35,
  },
  'corporate-tech': {
    bpm: 110,
    // Em - C - G - D
    chords: [
      [52, 55, 59, 64],
      [48, 55, 60, 64],
      [55, 59, 62, 67],
      [50, 57, 62, 66],
    ],
    bass: [40, 36, 43, 38],
    arp: [64, 67, 71, 76, 60, 64, 67, 72, 67, 71, 74, 79, 66, 69, 74, 78],
    padWave: 'triangle',
    arpWave: 'sine',
    padFilterHz: 1900,
    arpFilterHz: 3000,
    padGain: 0.11,
    arpGain: 0.11,
    bassGain: 0.18,
    arpSubdivision: 4,
    drumStyle: 'pop',
    padAttack: 0.08,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function scheduleTone(
  ctx: BaseAudioContext,
  destination: AudioNode,
  freq: number,
  startTime: number,
  duration: number,
  options: {
    wave: OscillatorType;
    gain: number;
    attack: number;
    release: number;
    filterHz: number;
    detuneCents?: number;
  },
): void {
  if (duration <= 0.01) return;

  const osc = ctx.createOscillator();
  osc.type = options.wave;
  osc.frequency.setValueAtTime(freq, startTime);
  if (options.detuneCents) {
    osc.detune.setValueAtTime(options.detuneCents, startTime);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(options.filterHz, startTime);
  filter.Q.setValueAtTime(0.8, startTime);

  const env = ctx.createGain();
  const attack = Math.min(options.attack, duration * 0.4);
  const release = Math.min(options.release, duration * 0.5);
  const sustainStart = startTime + attack;
  const releaseStart = Math.max(sustainStart, startTime + duration - release);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(options.gain, sustainStart);
  env.gain.setValueAtTime(options.gain, releaseStart);
  env.gain.linearRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(env);
  env.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic pseudo-random noise for reproducible offline synthesis
  let seed = 1337;
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

function scheduleKick(
  ctx: BaseAudioContext,
  destination: AudioNode,
  startTime: number,
  gainAmount: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(130, startTime);
  osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);

  const env = ctx.createGain();
  env.gain.setValueAtTime(gainAmount, startTime);
  env.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);

  osc.connect(env);
  env.connect(destination);
  osc.start(startTime);
  osc.stop(startTime + 0.24);
}

function scheduleHat(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  startTime: number,
  gainAmount: number,
  highpassHz = 6500,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(highpassHz, startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(gainAmount, startTime);
  env.gain.exponentialRampToValueAtTime(0.001, startTime + 0.06);

  src.connect(filter);
  filter.connect(env);
  env.connect(destination);
  src.start(startTime);
  src.stop(startTime + 0.07);
}

/**
 * Generates a pleasant, royalty-free procedural music loop using OfflineAudioContext
 * oscillators, filters, and envelopes so the built-in Music Library works 100% offline.
 */
export async function synthesizeMusicBuffer(
  preset: BuiltInMusicTrack['synthPreset'],
  durationSec: number,
  sampleRate = 44100,
): Promise<AudioBuffer> {
  const safeDuration = Math.max(0.5, durationSec);
  const totalFrames = Math.ceil(safeDuration * sampleRate);
  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const config = PRESET_CONFIGS[preset];

  // Master bus: gentle compressor + fade-in/fade-out for seamless looping
  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 10;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.15;

  const masterGain = offlineCtx.createGain();
  masterGain.gain.setValueAtTime(0.0001, 0);
  masterGain.gain.linearRampToValueAtTime(0.85, Math.min(0.08, safeDuration * 0.1));
  const fadeOutStart = Math.max(0.08, safeDuration - 0.25);
  masterGain.gain.setValueAtTime(0.85, fadeOutStart);
  masterGain.gain.linearRampToValueAtTime(0.0001, safeDuration);

  compressor.connect(masterGain);
  masterGain.connect(offlineCtx.destination);

  const beatSec = 60 / config.bpm;
  const barSec = beatSec * 4;
  const noiseBuffer = createNoiseBuffer(offlineCtx, 0.1);

  let barIndex = 0;
  for (let barStart = 0; barStart < safeDuration; barStart += barSec) {
    const chordIdx = barIndex % config.chords.length;
    const chord = config.chords[chordIdx];
    const barDuration = Math.min(barSec, safeDuration - barStart);

    // 1. Warm Chord Pad
    for (let i = 0; i < chord.length; i++) {
      const freq = midiToFreq(chord[i]);
      scheduleTone(offlineCtx, compressor, freq, barStart, barDuration, {
        wave: config.padWave,
        gain: config.padGain / Math.sqrt(chord.length),
        attack: config.padAttack,
        release: 0.25,
        filterHz: config.padFilterHz,
        detuneCents: i % 2 === 0 ? -4 : 4,
      });
    }

    // 2. Bassline (one root note per bar, or pulsing on pop/tech)
    const bassFreq = midiToFreq(config.bass[chordIdx]);
    if (config.drumStyle === 'pop') {
      for (let b = 0; b < 4; b++) {
        const noteStart = barStart + b * beatSec;
        if (noteStart >= safeDuration) break;
        scheduleTone(
          offlineCtx,
          compressor,
          bassFreq,
          noteStart,
          Math.min(beatSec * 0.85, safeDuration - noteStart),
          {
            wave: 'triangle',
            gain: config.bassGain,
            attack: 0.01,
            release: 0.08,
            filterHz: 500,
          },
        );
      }
    } else {
      scheduleTone(offlineCtx, compressor, bassFreq, barStart, barDuration, {
        wave: 'sine',
        gain: config.bassGain,
        attack: 0.04,
        release: 0.2,
        filterHz: 400,
      });
    }

    // 3. Melodic Arpeggio
    const stepSec = beatSec / config.arpSubdivision;
    const stepsPerBar = Math.floor(4 * config.arpSubdivision);
    const arpSliceStart = chordIdx * 4;
    for (let s = 0; s < stepsPerBar; s++) {
      const noteStart = barStart + s * stepSec;
      if (noteStart >= safeDuration) break;
      const arpNote =
        config.arp[(arpSliceStart + (s % 4)) % config.arp.length];
      scheduleTone(
        offlineCtx,
        compressor,
        midiToFreq(arpNote),
        noteStart,
        Math.min(stepSec * 0.8, safeDuration - noteStart),
        {
          wave: config.arpWave,
          gain: config.arpGain,
          attack: 0.01,
          release: Math.min(0.15, stepSec * 0.4),
          filterHz: config.arpFilterHz,
        },
      );
    }

    // 4. Subtle Percussion
    if (config.drumStyle !== 'none') {
      for (let b = 0; b < 4; b++) {
        const beatTime = barStart + b * beatSec;
        if (beatTime >= safeDuration) break;

        if (config.drumStyle === 'lofi') {
          if (b === 0 || b === 2) {
            scheduleKick(offlineCtx, compressor, beatTime, 0.28);
          }
          const hatTime = beatTime + beatSec * 0.5;
          if (hatTime < safeDuration) {
            scheduleHat(offlineCtx, compressor, noiseBuffer, hatTime, 0.04, 5000);
          }
        } else if (config.drumStyle === 'pop') {
          scheduleKick(offlineCtx, compressor, beatTime, 0.26);
          const offBeat = beatTime + beatSec * 0.5;
          if (offBeat < safeDuration) {
            scheduleHat(offlineCtx, compressor, noiseBuffer, offBeat, 0.055, 7000);
          }
        } else if (config.drumStyle === 'pulse') {
          if (b === 0) {
            scheduleKick(offlineCtx, compressor, beatTime, 0.2);
          }
          scheduleHat(offlineCtx, compressor, noiseBuffer, beatTime, 0.025, 8000);
        }
      }
    }

    barIndex++;
  }

  return offlineCtx.startRendering();
}
