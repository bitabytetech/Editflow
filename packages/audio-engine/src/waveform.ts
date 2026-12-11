/**
 * Extracts normalized waveform peak bars (0..1) from raw audio file bytes.
 *
 * Uses `AudioContext.decodeAudioData` to decode the audio and downsamples
 * across all channels into `samplesCount` peak amplitude buckets.
 */
export async function extractWaveformPeaks(
  arrayBuffer: ArrayBuffer,
  samplesCount = 120,
): Promise<number[]> {
  if (samplesCount <= 0 || arrayBuffer.byteLength === 0) {
    return [];
  }

  const AudioCtx =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    throw new Error('Web Audio API AudioContext is not supported in this environment');
  }

  const audioCtx = new AudioCtx();
  try {
    // Copy the buffer because decodeAudioData detaches the passed ArrayBuffer.
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    return computePeaksFromAudioBuffer(audioBuffer, samplesCount);
  } finally {
    await audioCtx.close().catch(() => undefined);
  }
}

/**
 * Computes normalized peak bars (0..1) directly from an already-decoded AudioBuffer.
 */
export function computePeaksFromAudioBuffer(
  audioBuffer: AudioBuffer,
  samplesCount = 120,
): number[] {
  if (samplesCount <= 0 || audioBuffer.length === 0 || audioBuffer.numberOfChannels === 0) {
    return [];
  }

  const count = Math.floor(samplesCount);
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  const totalSamples = audioBuffer.length;
  const blockSize = totalSamples / count;
  const peaks = new Array<number>(count).fill(0);
  let maxPeak = 0;

  for (let i = 0; i < count; i++) {
    const start = Math.floor(i * blockSize);
    const end = Math.min(totalSamples, Math.max(start + 1, Math.floor((i + 1) * blockSize)));

    let bucketPeak = 0;
    for (let ch = 0; ch < channels.length; ch++) {
      const channelData = channels[ch];
      for (let s = start; s < end; s++) {
        const abs = Math.abs(channelData[s]);
        if (abs > bucketPeak) {
          bucketPeak = abs;
        }
      }
    }

    peaks[i] = bucketPeak;
    if (bucketPeak > maxPeak) {
      maxPeak = bucketPeak;
    }
  }

  if (maxPeak > 0) {
    for (let i = 0; i < count; i++) {
      peaks[i] = peaks[i] / maxPeak;
    }
  }

  return peaks;
}
