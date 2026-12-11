import {
  ArrayBufferTarget as Mp4ArrayBufferTarget,
  Muxer as Mp4Muxer,
} from 'mp4-muxer';
import {
  ArrayBufferTarget as WebmArrayBufferTarget,
  Muxer as WebmMuxer,
} from 'webm-muxer';
import type {
  ExportProgress,
  ExportSettings,
  TimelineState,
} from '@editflow/shared-types';
import {
  CompositeFrame,
  type Canvas2DContext,
  type MediaElementMap,
  computeClipSourceTime,
  createScratchSurface,
} from '@editflow/video-engine';

export type OfflineAudioRenderer = (
  timeline: TimelineState,
  signal?: AbortSignal
) => Promise<AudioBuffer | null>;

export interface ExportRendererOptions {
  timeline: TimelineState;
  mediaElements: MediaElementMap;
  settings: ExportSettings;
  backgroundColor?: string;
  audioBuffer?: AudioBuffer | null;
  renderAudio?: OfflineAudioRenderer;
  onProgress?: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  filename: string;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled by user', 'AbortError');
  }
}

async function seekVideoElement(
  video: HTMLVideoElement,
  targetTimeSec: number,
  signal?: AbortSignal
): Promise<void> {
  if (Math.abs(video.currentTime - targetTimeSec) <= 0.005 && video.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', onSeeked);
      clearTimeout(timer);
      resolve();
    };
    const onSeeked = () => finish();
    const timer = setTimeout(finish, 300);

    video.addEventListener('seeked', onSeeked, { once: true });
    try {
      video.currentTime = targetTimeSec;
    } catch {
      finish();
    }

    if (signal?.aborted) {
      finish();
    }
  });
}

async function syncMediaElementsForFrame(
  timeline: TimelineState,
  timeSec: number,
  mediaElements: MediaElementMap,
  signal?: AbortSignal
): Promise<void> {
  const seekPromises: Promise<void>[] = [];

  for (const clip of timeline.clips) {
    if (clip.type !== 'video' || !clip.mediaId) continue;
    if (timeSec < clip.startSec || timeSec >= clip.startSec + clip.durationSec) continue;

    const el = mediaElements.get(clip.mediaId);
    if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
      if (!el.paused) el.pause();
      const targetTime = computeClipSourceTime(
        clip,
        timeSec,
        isFinite(el.duration) ? el.duration : undefined
      );
      seekPromises.push(seekVideoElement(el, targetTime, signal));
    }
  }

  if (seekPromises.length > 0) {
    await Promise.all(seekPromises);
  }
}

function selectSupportedMediaRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    return 'video/webm';
  }
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

/**
 * Exports a TimelineState to MP4 or WebM using WebCodecs (primary)
 * or MediaRecorder (fallback when WebCodecs is unavailable).
 */
export class ExportRenderer {
  private readonly timeline: TimelineState;
  private readonly mediaElements: MediaElementMap;
  private readonly settings: ExportSettings;
  private readonly backgroundColor: string;
  private readonly audioBuffer?: AudioBuffer | null;
  private readonly renderAudio?: OfflineAudioRenderer;
  private readonly onProgress?: (progress: ExportProgress) => void;
  private readonly signal?: AbortSignal;

  constructor(options: ExportRendererOptions) {
    this.timeline = options.timeline;
    this.mediaElements = options.mediaElements;
    this.settings = options.settings;
    this.backgroundColor = options.backgroundColor ?? '#000000';
    this.audioBuffer = options.audioBuffer;
    this.renderAudio = options.renderAudio;
    this.onProgress = options.onProgress;
    this.signal = options.signal;
  }

  private emitProgress(progress: ExportProgress): void {
    this.onProgress?.(progress);
  }

  public async export(): Promise<ExportResult> {
    throwIfAborted(this.signal);

    const durationSec = Math.max(0.1, this.timeline.durationSec);
    const totalFrames = Math.max(1, Math.ceil(durationSec * this.settings.fps));

    this.emitProgress({
      phase: 'preparing',
      progress: 0,
      currentFrame: 0,
      totalFrames,
      message: 'Preparing export pipeline...',
    });

    let resolvedAudio: AudioBuffer | null = this.audioBuffer ?? null;
    if (resolvedAudio === null && this.renderAudio) {
      this.emitProgress({
        phase: 'rendering-audio',
        progress: 5,
        currentFrame: 0,
        totalFrames,
        message: 'Rendering offline audio mix...',
      });
      resolvedAudio = await this.renderAudio(this.timeline, this.signal);
      throwIfAborted(this.signal);
    }

    const webCodecsConfig = await this.findSupportedWebCodecsConfig();
    if (webCodecsConfig) {
      try {
        return await this.exportWithWebCodecs(
          durationSec,
          totalFrames,
          resolvedAudio,
          webCodecsConfig
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        // Fall through to MediaRecorder fallback if WebCodecs fails at runtime
      }
    }

    throwIfAborted(this.signal);
    return await this.exportWithMediaRecorder(durationSec, totalFrames, resolvedAudio);
  }

  private async findSupportedWebCodecsConfig(): Promise<{
    codec: string;
    container: 'mp4' | 'webm';
    muxerCodec: 'avc' | 'V_VP9' | 'V_VP8';
  } | null> {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
      return null;
    }

    const { width, height, fps, videoBitrateMbps, format } = this.settings;
    const bitrate = Math.max(500_000, Math.round(videoBitrateMbps * 1_000_000));

    const candidates: Array<{
      codec: string;
      container: 'mp4' | 'webm';
      muxerCodec: 'avc' | 'V_VP9' | 'V_VP8';
    }> =
      format === 'mp4'
        ? [
            { codec: 'avc1.4d002a', container: 'mp4', muxerCodec: 'avc' },
            { codec: 'avc1.42001f', container: 'mp4', muxerCodec: 'avc' },
          ]
        : [
            { codec: 'vp09.00.10.08', container: 'webm', muxerCodec: 'V_VP9' },
            { codec: 'vp8', container: 'webm', muxerCodec: 'V_VP8' },
          ];

    for (const candidate of candidates) {
      try {
        const support = await VideoEncoder.isConfigSupported({
          codec: candidate.codec,
          width,
          height,
          bitrate,
          framerate: fps,
        });
        if (support.supported) {
          return candidate;
        }
      } catch {
        // Try next candidate
      }
    }

    return null;
  }

  private async exportWithWebCodecs(
    durationSec: number,
    totalFrames: number,
    audioBuffer: AudioBuffer | null,
    videoConfig: {
      codec: string;
      container: 'mp4' | 'webm';
      muxerCodec: 'avc' | 'V_VP9' | 'V_VP8';
    }
  ): Promise<ExportResult> {
    const { width, height, fps, videoBitrateMbps, audioBitrateKbps, filename } = this.settings;
    const videoBitrate = Math.max(500_000, Math.round(videoBitrateMbps * 1_000_000));
    const audioBitrate = Math.max(64_000, Math.round(audioBitrateKbps * 1_000));

    let audioCodecConfig: { codec: string; sampleRate: number; numberOfChannels: number } | null =
      null;

    if (audioBuffer && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
      const candidateAudioCodec = videoConfig.container === 'mp4' ? 'mp4a.40.2' : 'opus';
      try {
        const audioSupport = await AudioEncoder.isConfigSupported({
          codec: candidateAudioCodec,
          sampleRate: audioBuffer.sampleRate,
          numberOfChannels: audioBuffer.numberOfChannels,
          bitrate: audioBitrate,
        });
        if (audioSupport.supported) {
          audioCodecConfig = {
            codec: candidateAudioCodec,
            sampleRate: audioBuffer.sampleRate,
            numberOfChannels: audioBuffer.numberOfChannels,
          };
        }
      } catch {
        audioCodecConfig = null;
      }
    }

    const mp4Target = videoConfig.container === 'mp4' ? new Mp4ArrayBufferTarget() : null;
    const webmTarget = videoConfig.container === 'webm' ? new WebmArrayBufferTarget() : null;

    const mp4Muxer = mp4Target
      ? new Mp4Muxer({
          target: mp4Target,
          video: {
            codec: 'avc',
            width,
            height,
          },
          audio: audioCodecConfig
            ? {
                codec: 'aac',
                numberOfChannels: audioCodecConfig.numberOfChannels,
                sampleRate: audioCodecConfig.sampleRate,
              }
            : undefined,
          fastStart: 'in-memory',
        })
      : null;

    const webmMuxer = webmTarget
      ? new WebmMuxer({
          target: webmTarget,
          video: {
            codec: videoConfig.muxerCodec === 'V_VP8' ? 'V_VP8' : 'V_VP9',
            width,
            height,
            frameRate: fps,
          },
          audio: audioCodecConfig
            ? {
                codec: 'A_OPUS',
                numberOfChannels: audioCodecConfig.numberOfChannels,
                sampleRate: audioCodecConfig.sampleRate,
              }
            : undefined,
        })
      : null;

    let encoderError: Error | null = null;

    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) {
          mp4Muxer.addVideoChunk(chunk, meta);
        } else if (webmMuxer) {
          webmMuxer.addVideoChunk(chunk, meta);
        }
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    videoEncoder.configure({
      codec: videoConfig.codec,
      width,
      height,
      bitrate: videoBitrate,
      framerate: fps,
    });

    let audioEncoder: AudioEncoder | null = null;
    if (audioCodecConfig && audioBuffer) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          if (mp4Muxer) {
            mp4Muxer.addAudioChunk(chunk, meta);
          } else if (webmMuxer) {
            webmMuxer.addAudioChunk(chunk, meta);
          }
        },
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      audioEncoder.configure({
        codec: audioCodecConfig.codec,
        sampleRate: audioCodecConfig.sampleRate,
        numberOfChannels: audioCodecConfig.numberOfChannels,
        bitrate: audioBitrate,
      });
    }

    const surface = createScratchSurface(width, height);
    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyFrameInterval = Math.max(1, fps * 2);

    try {
      for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
        throwIfAborted(this.signal);
        if (encoderError) throw encoderError;

        const timeSec = frameIdx / fps;
        await syncMediaElementsForFrame(this.timeline, timeSec, this.mediaElements, this.signal);
        throwIfAborted(this.signal);

        CompositeFrame(surface.ctx as Canvas2DContext, this.timeline, timeSec, this.mediaElements, {
          width,
          height,
          backgroundColor: this.backgroundColor,
        });

        const timestampUs = Math.round(timeSec * 1_000_000);
        const videoFrame = new VideoFrame(surface.canvas as CanvasImageSource, {
          timestamp: timestampUs,
          duration: frameDurationUs,
        });

        try {
          videoEncoder.encode(videoFrame, { keyFrame: frameIdx % keyFrameInterval === 0 });
        } finally {
          videoFrame.close();
        }

        if (videoEncoder.encodeQueueSize > 8) {
          await videoEncoder.flush();
        }

        const pct = 10 + Math.round(((frameIdx + 1) / totalFrames) * 75);
        this.emitProgress({
          phase: 'encoding-video',
          progress: pct,
          currentFrame: frameIdx + 1,
          totalFrames,
          message: `Encoding frame ${frameIdx + 1} of ${totalFrames}...`,
        });
      }

      if (audioEncoder && audioBuffer) {
        await this.encodeAudioBuffer(audioEncoder, audioBuffer);
        await audioEncoder.flush();
      }

      this.emitProgress({
        phase: 'muxing',
        progress: 90,
        currentFrame: totalFrames,
        totalFrames,
        message: 'Finalizing container...',
      });

      await videoEncoder.flush();
      if (encoderError) throw encoderError;

      let buffer: ArrayBuffer;
      let mimeType: string;

      if (mp4Muxer && mp4Target) {
        mp4Muxer.finalize();
        buffer = mp4Target.buffer;
        mimeType = 'video/mp4';
      } else if (webmMuxer && webmTarget) {
        webmMuxer.finalize();
        buffer = webmTarget.buffer;
        mimeType = 'video/webm';
      } else {
        throw new Error('No muxer initialized');
      }

      const blob = new Blob([buffer], { type: mimeType });
      this.emitProgress({
        phase: 'completed',
        progress: 100,
        currentFrame: totalFrames,
        totalFrames,
        message: 'Export complete',
      });

      return {
        blob,
        mimeType,
        durationSec,
        filename: filename.endsWith(`.${videoConfig.container}`)
          ? filename
          : `${filename}.${videoConfig.container}`,
      };
    } finally {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    }
  }

  private async encodeAudioBuffer(
    audioEncoder: AudioEncoder,
    audioBuffer: AudioBuffer
  ): Promise<void> {
    const chunkSize = 4096;
    const totalSamples = audioBuffer.length;
    const channels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      throwIfAborted(this.signal);
      const framesInChunk = Math.min(chunkSize, totalSamples - offset);
      const planar = new Float32Array(framesInChunk * channels);

      for (let ch = 0; ch < channels; ch++) {
        const channelData = audioBuffer.getChannelData(ch);
        planar.set(channelData.subarray(offset, offset + framesInChunk), ch * framesInChunk);
      }

      const timestampUs = Math.round((offset / sampleRate) * 1_000_000);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: framesInChunk,
        numberOfChannels: channels,
        timestamp: timestampUs,
        data: planar,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }
    }
  }

  private async exportWithMediaRecorder(
    durationSec: number,
    totalFrames: number,
    audioBuffer: AudioBuffer | null
  ): Promise<ExportResult> {
    if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
      throw new Error('Neither WebCodecs nor MediaRecorder is supported in this environment');
    }

    const { width, height, fps, videoBitrateMbps, filename } = this.settings;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D context for MediaRecorder export');
    }

    const stream = canvas.captureStream(fps);
    let audioCtx: AudioContext | null = null;
    let audioSource: AudioBufferSourceNode | null = null;

    if (audioBuffer && typeof AudioContext !== 'undefined') {
      audioCtx = new AudioContext({ sampleRate: audioBuffer.sampleRate });
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = audioBuffer;
      audioSource.connect(dest);
      for (const track of dest.stream.getAudioTracks()) {
        stream.addTrack(track);
      }
    }

    const mimeType = selectSupportedMediaRecorderMimeType();
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: Math.max(500_000, Math.round(videoBitrateMbps * 1_000_000)),
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const stoppedPromise = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error('MediaRecorder error during export'));
    });

    recorder.start(250);
    if (audioSource) {
      audioSource.start(0);
    }

    const frameIntervalMs = 1000 / fps;

    try {
      for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
        throwIfAborted(this.signal);
        const timeSec = frameIdx / fps;

        await syncMediaElementsForFrame(this.timeline, timeSec, this.mediaElements, this.signal);
        CompositeFrame(ctx, this.timeline, timeSec, this.mediaElements, {
          width,
          height,
          backgroundColor: this.backgroundColor,
        });

        const pct = 10 + Math.round(((frameIdx + 1) / totalFrames) * 80);
        this.emitProgress({
          phase: 'encoding-video',
          progress: pct,
          currentFrame: frameIdx + 1,
          totalFrames,
          message: `Recording frame ${frameIdx + 1} of ${totalFrames}...`,
        });

        await new Promise((r) => setTimeout(r, frameIntervalMs));
      }

      this.emitProgress({
        phase: 'muxing',
        progress: 95,
        currentFrame: totalFrames,
        totalFrames,
        message: 'Finalizing WebM recording...',
      });

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      await stoppedPromise;

      const blob = new Blob(chunks, { type: mimeType });
      this.emitProgress({
        phase: 'completed',
        progress: 100,
        currentFrame: totalFrames,
        totalFrames,
        message: 'Export complete',
      });

      return {
        blob,
        mimeType,
        durationSec,
        filename: filename.endsWith('.webm') ? filename : `${filename}.webm`,
      };
    } finally {
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      if (audioSource) {
        try {
          audioSource.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtx) {
        await audioCtx.close().catch(() => {});
      }
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
  }
}
