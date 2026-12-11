import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import type { ExportJob, ExportSettings } from '@editflow/shared-types';
import { store } from '../db/store.js';
import { getOwnerScope, optionalAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();
router.use(optionalAuth);

const VALID_FORMATS = new Set(['mp4', 'webm']);
const VALID_PRESETS = new Set(['720p', '1080p', '1440p', '4k']);
const VALID_FPS = new Set([24, 25, 30, 50, 60]);
const VALID_STATUSES = new Set(['queued', 'processing', 'completed', 'failed']);

function isValidExportSettings(settings: unknown): settings is ExportSettings {
  if (!settings || typeof settings !== 'object') return false;
  const s = settings as Record<string, unknown>;
  return (
    typeof s.format === 'string' &&
    VALID_FORMATS.has(s.format) &&
    typeof s.resolutionPreset === 'string' &&
    VALID_PRESETS.has(s.resolutionPreset) &&
    typeof s.width === 'number' &&
    Number.isFinite(s.width) &&
    s.width >= 120 &&
    typeof s.height === 'number' &&
    Number.isFinite(s.height) &&
    s.height >= 120 &&
    typeof s.fps === 'number' &&
    VALID_FPS.has(s.fps) &&
    typeof s.videoBitrateMbps === 'number' &&
    Number.isFinite(s.videoBitrateMbps) &&
    s.videoBitrateMbps > 0 &&
    typeof s.audioBitrateKbps === 'number' &&
    Number.isFinite(s.audioBitrateKbps) &&
    s.audioBitrateKbps > 0 &&
    typeof s.filename === 'string' &&
    s.filename.trim().length > 0
  );
}

router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const projectId =
      typeof req.query.projectId === 'string' && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : undefined;
    const exportsList = await store.listExports(owner, projectId);
    res.json({ exports: exportsList });
  } catch (err) {
    console.error('[exports] list error:', err);
    res.status(500).json({ error: 'Failed to list export jobs' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const body = req.body ?? {};

    if (typeof body.projectId !== 'string' || !body.projectId.trim()) {
      res.status(400).json({ error: 'projectId is required' });
      return;
    }

    if (!isValidExportSettings(body.settings)) {
      res.status(400).json({ error: 'Invalid export settings' });
      return;
    }

    const status =
      typeof body.status === 'string' && VALID_STATUSES.has(body.status)
        ? (body.status as ExportJob['status'])
        : 'queued';

    const progress =
      typeof body.progress === 'number' && Number.isFinite(body.progress)
        ? Math.min(100, Math.max(0, body.progress))
        : 0;

    const now = new Date().toISOString();
    const job: ExportJob = {
      id:
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim().slice(0, 64)
          : `exp_${crypto.randomUUID()}`,
      projectId: body.projectId.trim(),
      settings: {
        ...body.settings,
        filename: body.settings.filename.trim().slice(0, 160),
      },
      status,
      progress,
      createdAt: now,
      ...(status === 'completed' || status === 'failed' ? { completedAt: now } : {}),
    };

    const created = await store.createExport(job, owner);
    res.status(201).json({ exportJob: created });
  } catch (err) {
    console.error('[exports] create error:', err);
    res.status(500).json({ error: 'Failed to create export job' });
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const body = req.body ?? {};
    const patch: Partial<Pick<ExportJob, 'status' | 'progress' | 'error' | 'completedAt'>> = {};

    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
        res.status(400).json({ error: 'Invalid export status' });
        return;
      }
      patch.status = body.status as ExportJob['status'];
      if (patch.status === 'completed' || patch.status === 'failed') {
        patch.completedAt =
          typeof body.completedAt === 'string' && body.completedAt
            ? body.completedAt
            : new Date().toISOString();
      }
    }

    if (body.progress !== undefined) {
      if (typeof body.progress !== 'number' || !Number.isFinite(body.progress)) {
        res.status(400).json({ error: 'progress must be a number between 0 and 100' });
        return;
      }
      patch.progress = Math.min(100, Math.max(0, body.progress));
    }

    if (body.error !== undefined) {
      if (typeof body.error !== 'string') {
        res.status(400).json({ error: 'error must be a string' });
        return;
      }
      patch.error = body.error.slice(0, 500);
    }

    if (Object.keys(patch).length === 0) {
      res.status(400).json({ error: 'No valid fields provided to update' });
      return;
    }

    const updated = await store.updateExport(String(req.params.id), owner, patch);
    if (!updated) {
      res.status(404).json({ error: 'Export job not found' });
      return;
    }
    res.json({ exportJob: updated });
  } catch (err) {
    console.error('[exports] update error:', err);
    res.status(500).json({ error: 'Failed to update export job' });
  }
});

export default router;
