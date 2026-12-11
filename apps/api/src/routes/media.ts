import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { Router, type Response } from 'express';
import multer from 'multer';
import type { MediaAsset, MediaType } from '@editflow/shared-types';
import { MAX_UPLOAD_BYTES, UPLOAD_DIR } from '../config.js';
import { store } from '../db/store.js';
import { getOwnerScope, optionalAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();
router.use(optionalAuth);

export class InvalidMediaTypeError extends Error {
  constructor(mimeType: string) {
    super(`Unsupported media MIME type: ${mimeType}. Allowed: video/*, audio/*, image/*.`);
    this.name = 'InvalidMediaTypeError';
  }
}

function getMediaTypeFromMime(mimeType: string): MediaType | null {
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('video/')) return 'video';
  if (lower.startsWith('audio/')) return 'audio';
  if (lower.startsWith('image/')) return 'image';
  return null;
}

function sanitizeFilename(originalname: string): string {
  const base = path.basename(originalname || 'upload');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (cleaned || 'file').slice(-100);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const safeName = sanitizeFilename(file.originalname);
    cb(null, `${crypto.randomUUID()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const mediaType = getMediaTypeFromMime(file.mimetype);
    if (!mediaType) {
      cb(new InvalidMediaTypeError(file.mimetype));
      return;
    }
    cb(null, true);
  },
});

function parseOptionalNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function parseOptionalPeaks(val: unknown): number[] | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  try {
    const parsed = JSON.parse(val);
    if (Array.isArray(parsed) && parsed.every((n) => typeof n === 'number' && Number.isFinite(n))) {
      return parsed;
    }
  } catch {
    // Ignore invalid waveformPeaks JSON
  }
  return undefined;
}

router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const media = await store.listMedia(owner);
    res.json({ media });
  } catch (err) {
    console.error('[media] list error:', err);
    res.status(500).json({ error: 'Failed to list media assets' });
  }
});

router.post(
  '/upload',
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No media file uploaded (field name: "file")' });
        return;
      }

      const mediaType = getMediaTypeFromMime(file.mimetype);
      if (!mediaType) {
        await fsPromises.unlink(file.path).catch(() => undefined);
        res.status(400).json({ error: 'Unsupported media MIME type' });
        return;
      }

      const owner = getOwnerScope(req);
      const body = req.body ?? {};
      const durationSec = parseOptionalNumber(body.durationSec) ?? (mediaType === 'image' ? 5 : 0);
      const width = parseOptionalNumber(body.width);
      const height = parseOptionalNumber(body.height);
      const waveformPeaks = parseOptionalPeaks(body.waveformPeaks);
      const displayName =
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim().slice(0, 160)
          : path.basename(file.originalname);

      const asset: MediaAsset = {
        id: `med_${crypto.randomUUID()}`,
        name: displayName,
        type: mediaType,
        mimeType: file.mimetype,
        size: file.size,
        durationSec,
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
        url: `/uploads/${file.filename}`,
        ...(waveformPeaks !== undefined ? { waveformPeaks } : {}),
        localOnly: false,
        createdAt: new Date().toISOString(),
      };

      const created = await store.createMedia(asset, owner, file.filename);
      res.status(201).json({ asset: created });
    } catch (err) {
      console.error('[media] upload error:', err);
      res.status(500).json({ error: 'Failed to upload media asset' });
    }
  }
);

router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const id = String(req.params.id);
    const { deleted, storedFilename } = await store.deleteMedia(id, owner);
    if (!deleted) {
      res.status(404).json({ error: 'Media asset not found' });
      return;
    }

    if (storedFilename) {
      const safeBase = path.basename(storedFilename);
      const resolvedUploadDir = path.resolve(UPLOAD_DIR);
      const targetPath = path.resolve(resolvedUploadDir, safeBase);
      if (targetPath.startsWith(`${resolvedUploadDir}${path.sep}`)) {
        await fsPromises.unlink(targetPath).catch(() => undefined);
      }
    }

    res.json({ ok: true, id });
  } catch (err) {
    console.error('[media] delete error:', err);
    res.status(500).json({ error: 'Failed to delete media asset' });
  }
});

export default router;
