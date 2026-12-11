export interface VoiceoverRecordingResult {
  blob: Blob;
  durationSec: number;
  mimeType: string;
}

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

function selectSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    return '';
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Microphone voiceover recorder wrapping `getUserMedia`, `MediaRecorder`,
 * and a live `AnalyserNode` level meter.
 */
export class VoiceoverRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private levelBuffer: Uint8Array<ArrayBuffer> | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAtMs = 0;
  private activeMimeType = 'audio/webm';
  private recording = false;

  isRecording(): boolean {
    return this.recording;
  }

  /**
   * Requests microphone access, sets up the live AnalyserNode level meter,
   * and starts recording audio.
   */
  async start(): Promise<void> {
    if (this.recording) {
      throw new Error('VoiceoverRecorder is already recording');
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      throw new Error('Microphone recording is not supported in this environment');
    }

    const AudioCtx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) {
      throw new Error('Web Audio API AudioContext is not supported in this environment');
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.stream = stream;

    try {
      const audioCtx = new AudioCtx();
      this.audioCtx = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.3;
      source.connect(analyser);

      this.analyser = analyser;
      this.levelBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));

      const mimeType = selectSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      this.activeMimeType = recorder.mimeType || mimeType || 'audio/webm';
      this.chunks = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      this.mediaRecorder = recorder;
      this.startedAtMs = performance.now();
      this.recording = true;
      recorder.start(100);
    } catch (err) {
      this.cleanup();
      throw err;
    }
  }

  /**
   * Returns the current normalized microphone input level (0..1) from the live AnalyserNode.
   */
  getLevel(): number {
    if (!this.recording || !this.analyser || !this.levelBuffer) {
      return 0;
    }

    this.analyser.getByteTimeDomainData(this.levelBuffer);
    let sumSquares = 0;
    for (let i = 0; i < this.levelBuffer.length; i++) {
      const normalized = (this.levelBuffer[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / this.levelBuffer.length);
    return Math.min(1, rms * 2.5);
  }

  /**
   * Stops recording and resolves with the recorded audio Blob, duration, and mimeType.
   */
  async stop(): Promise<VoiceoverRecordingResult> {
    if (!this.recording || !this.mediaRecorder) {
      throw new Error('VoiceoverRecorder is not currently recording');
    }

    const recorder = this.mediaRecorder;
    const durationSec = Math.max(0.01, (performance.now() - this.startedAtMs) / 1000);
    const mimeType = this.activeMimeType;

    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        resolve(new Blob(this.chunks, { type: mimeType }));
      };
      recorder.onerror = () => {
        reject(new Error('MediaRecorder encountered an error while stopping'));
      };
      if (recorder.state === 'inactive') {
        resolve(new Blob(this.chunks, { type: mimeType }));
      } else {
        recorder.stop();
      }
    });

    this.cleanup();
    return { blob, durationSec, mimeType };
  }

  /**
   * Aborts an active recording and releases microphone and audio resources.
   */
  cancel(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.onerror = null;
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore stop errors during cancel
      }
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.recording = false;
    this.mediaRecorder = null;
    this.analyser = null;
    this.levelBuffer = null;
    this.chunks = [];

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }

    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
  }
}
