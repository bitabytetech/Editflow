import type { MediaAsset, MediaType } from '@editflow/shared-types';
import { extractWaveformPeaks } from '@editflow/audio-engine';

const DB_NAME = 'editflow-media-db';
const DB_VERSION = 1;
const STORE_NAME = 'media';

interface StoredMediaRecord {
  id: string;
  asset: MediaAsset;
  blob: Blob;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveLocalMediaRecord(asset: MediaAsset, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ id: asset.id, asset, blob } satisfies StoredMediaRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op if IndexedDB is unavailable
  }
}

export async function getAllLocalMediaRecords(): Promise<StoredMediaRecord[]> {
  try {
    const db = await openMediaDb();
    const records = await new Promise<StoredMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return records;
  } catch {
    return [];
  }
}

export async function deleteLocalMediaRecord(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function detectMediaType(mimeType: string, filename = ''): MediaType {
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('video/')) return 'video';
  if (lower.startsWith('audio/')) return 'audio';
  if (lower.startsWith('image/')) return 'image';

  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'ogg', 'aac', 'm4a', 'flac'].includes(ext)) return 'audio';
  return 'image';
}

async function generateImageThumbnail(url: string): Promise<{
  width: number;
  height: number;
  thumbnailUrl: string;
  element: HTMLImageElement;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxW = 320;
      const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, w, h);
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        thumbnailUrl: canvas.toDataURL('image/jpeg', 0.72),
        element: img,
      });
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
}

async function generateVideoMetadataAndThumbnail(url: string): Promise<{
  durationSec: number;
  width: number;
  height: number;
  thumbnailUrl: string;
  element: HTMLVideoElement;
}> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({
          durationSec: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5,
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          thumbnailUrl: '',
          element: video,
        });
      }
    }, 4000);

    video.onloadedmetadata = () => {
      const seekTarget = Math.min(0.25, Math.max(0, (video.duration || 1) * 0.1));
      try {
        video.currentTime = seekTarget;
      } catch {
        // ignore seek error
      }
    };

    video.onseeked = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      const maxW = 320;
      const scale = Math.min(1, maxW / vw);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vw * scale));
      canvas.height = Math.max(1, Math.round(vh * scale));
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);

      resolve({
        durationSec: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5,
        width: vw,
        height: vh,
        thumbnailUrl: canvas.toDataURL('image/jpeg', 0.72),
        element: video,
      });
    };

    video.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error('Failed to load video metadata'));
    };

    video.src = url;
  });
}

async function extractAudioInfo(
  blob: Blob,
  url: string
): Promise<{
  durationSec: number;
  waveformPeaks: number[];
  audioBuffer?: AudioBuffer;
}> {
  let durationSec = 5;
  let waveformPeaks: number[] = [];
  let audioBuffer: AudioBuffer | undefined;

  try {
    const arrayBuffer = await blob.arrayBuffer();
    waveformPeaks = await extractWaveformPeaks(arrayBuffer, 100);

    const AudioCtx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      try {
        audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        if (audioBuffer.duration > 0) {
          durationSec = audioBuffer.duration;
        }
      } finally {
        await ctx.close().catch(() => undefined);
      }
    }
  } catch {
    // Fallback to HTMLAudioElement duration if decodeAudioData fails
    durationSec = await new Promise<number>((resolve) => {
      const audio = new Audio();
      audio.onloadedmetadata = () =>
        resolve(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 5);
      audio.onerror = () => resolve(5);
      audio.src = url;
    });
  }

  return { durationSec, waveformPeaks, audioBuffer };
}

export interface ProcessedMediaResult {
  asset: MediaAsset;
  element?: HTMLVideoElement | HTMLImageElement;
  audioBuffer?: AudioBuffer;
  blob: Blob;
}

export async function processMediaFile(
  file: File | Blob,
  customName?: string
): Promise<ProcessedMediaResult> {
  const name = customName ?? (file instanceof File ? file.name : `recording-${Date.now()}.webm`);
  const mimeType = file.type || 'application/octet-stream';
  const type = detectMediaType(mimeType, name);
  const objectUrl = URL.createObjectURL(file);
  const id = `med_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  let durationSec = 5;
  let width: number | undefined;
  let height: number | undefined;
  let thumbnailUrl: string | undefined;
  let waveformPeaks: number[] | undefined;
  let element: HTMLVideoElement | HTMLImageElement | undefined;
  let audioBuffer: AudioBuffer | undefined;

  if (type === 'image') {
    const imgInfo = await generateImageThumbnail(objectUrl);
    width = imgInfo.width;
    height = imgInfo.height;
    thumbnailUrl = imgInfo.thumbnailUrl;
    element = imgInfo.element;
    durationSec = 5;
  } else if (type === 'video') {
    const vidInfo = await generateVideoMetadataAndThumbnail(objectUrl);
    durationSec = vidInfo.durationSec;
    width = vidInfo.width;
    height = vidInfo.height;
    thumbnailUrl = vidInfo.thumbnailUrl;
    element = vidInfo.element;

    // Also try extracting audio waveform/buffer from video if present
    try {
      const audioInfo = await extractAudioInfo(file, objectUrl);
      waveformPeaks = audioInfo.waveformPeaks;
      audioBuffer = audioInfo.audioBuffer;
    } catch {
      // Video may not have an audio track
    }
  } else if (type === 'audio') {
    const audioInfo = await extractAudioInfo(file, objectUrl);
    durationSec = audioInfo.durationSec;
    waveformPeaks = audioInfo.waveformPeaks;
    audioBuffer = audioInfo.audioBuffer;
  }

  const asset: MediaAsset = {
    id,
    name,
    type,
    mimeType,
    size: file.size,
    durationSec,
    width,
    height,
    url: objectUrl,
    thumbnailUrl,
    waveformPeaks,
    localOnly: true,
    createdAt: new Date().toISOString(),
  };

  await saveLocalMediaRecord(asset, file);

  return {
    asset,
    element,
    audioBuffer,
    blob: file,
  };
}

export async function hydrateStoredMedia(): Promise<ProcessedMediaResult[]> {
  const records = await getAllLocalMediaRecords();
  const results: ProcessedMediaResult[] = [];

  for (const rec of records) {
    const objectUrl = URL.createObjectURL(rec.blob);
    const asset: MediaAsset = {
      ...rec.asset,
      url: objectUrl,
    };

    let element: HTMLVideoElement | HTMLImageElement | undefined;
    let audioBuffer: AudioBuffer | undefined;

    if (asset.type === 'image') {
      const img = new Image();
      img.src = objectUrl;
      element = img;
    } else if (asset.type === 'video') {
      const vid = document.createElement('video');
      vid.preload = 'auto';
      vid.muted = true;
      vid.playsInline = true;
      vid.src = objectUrl;
      element = vid;
    }

    if (asset.type === 'audio' || asset.type === 'video') {
      try {
        const AudioCtx =
          globalThis.AudioContext ??
          (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          try {
            const arr = await rec.blob.arrayBuffer();
            audioBuffer = await ctx.decodeAudioData(arr.slice(0));
          } finally {
            await ctx.close().catch(() => undefined);
          }
        }
      } catch {
        // ignore audio decode failure
      }
    }

    results.push({ asset, element, audioBuffer, blob: rec.blob });
  }

  return results;
}
