import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import type { Project, Resolution, TimelineState } from '@editflow/shared-types';
import { store } from '../db/store.js';
import { getOwnerScope, optionalAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();
router.use(optionalAuth);

const VALID_FPS = new Set([24, 25, 30, 50, 60]);

function createDefaultTimeline(): TimelineState {
  return {
    tracks: [
      {
        id: 'track-video-1',
        name: 'Video 1',
        type: 'video',
        order: 0,
        muted: false,
        solo: false,
        locked: false,
        visible: true,
        volume: 1,
      },
      {
        id: 'track-overlay-1',
        name: 'Overlay 1',
        type: 'overlay',
        order: 1,
        muted: false,
        solo: false,
        locked: false,
        visible: true,
        volume: 1,
      },
      {
        id: 'track-text-1',
        name: 'Text 1',
        type: 'text',
        order: 2,
        muted: false,
        solo: false,
        locked: false,
        visible: true,
        volume: 1,
      },
      {
        id: 'track-audio-1',
        name: 'Audio 1',
        type: 'audio',
        order: 3,
        muted: false,
        solo: false,
        locked: false,
        visible: true,
        volume: 1,
      },
    ],
    clips: [],
    markers: [],
    durationSec: 30,
  };
}

function isValidResolution(res: unknown): res is Resolution {
  if (!res || typeof res !== 'object') return false;
  const r = res as Record<string, unknown>;
  return (
    typeof r.width === 'number' &&
    Number.isFinite(r.width) &&
    r.width >= 120 &&
    r.width <= 7680 &&
    typeof r.height === 'number' &&
    Number.isFinite(r.height) &&
    r.height >= 120 &&
    r.height <= 4320
  );
}

function isValidTimeline(timeline: unknown): timeline is TimelineState {
  if (!timeline || typeof timeline !== 'object') return false;
  const t = timeline as Record<string, unknown>;
  return (
    Array.isArray(t.tracks) &&
    Array.isArray(t.clips) &&
    Array.isArray(t.markers) &&
    typeof t.durationSec === 'number' &&
    Number.isFinite(t.durationSec) &&
    t.durationSec >= 0
  );
}

router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const projects = await store.listProjects(owner);
    res.json({ projects });
  } catch (err) {
    console.error('[projects] list error:', err);
    res.status(500).json({ error: 'Failed to list projects' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const body = req.body ?? {};

    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : 'Untitled Project';

    const resolution: Resolution = body.resolution !== undefined
      ? body.resolution
      : { width: 1920, height: 1080, label: '1080p' };
    if (!isValidResolution(resolution)) {
      res.status(400).json({ error: 'Invalid resolution dimensions' });
      return;
    }

    const fps = body.fps !== undefined ? body.fps : 30;
    if (typeof fps !== 'number' || !VALID_FPS.has(fps)) {
      res.status(400).json({ error: 'fps must be one of 24, 25, 30, 50, 60' });
      return;
    }

    const backgroundColor =
      typeof body.backgroundColor === 'string' && body.backgroundColor.trim()
        ? body.backgroundColor.trim()
        : '#000000';

    const timeline = body.timeline !== undefined ? body.timeline : createDefaultTimeline();
    if (!isValidTimeline(timeline)) {
      res.status(400).json({ error: 'Invalid timeline structure' });
      return;
    }

    const now = new Date().toISOString();
    const project: Project = {
      id:
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim().slice(0, 64)
          : `prj_${crypto.randomUUID()}`,
      ...(owner.userId ? { userId: owner.userId } : {}),
      title,
      ...(typeof body.description === 'string' ? { description: body.description.slice(0, 500) } : {}),
      ...(typeof body.thumbnailUrl === 'string' ? { thumbnailUrl: body.thumbnailUrl } : {}),
      resolution,
      fps: fps as Project['fps'],
      backgroundColor,
      timeline,
      createdAt: now,
      updatedAt: now,
    };

    const created = await store.createProject(project, owner);
    res.status(201).json({ project: created });
  } catch (err) {
    console.error('[projects] create error:', err);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

router.get('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const project = await store.findProjectById(String(req.params.id), owner);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project });
  } catch (err) {
    console.error('[projects] get error:', err);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

router.put('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const body = req.body ?? {};
    const patch: Partial<Omit<Project, 'id' | 'userId' | 'createdAt'>> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim()) {
        res.status(400).json({ error: 'Project title cannot be empty' });
        return;
      }
      patch.title = body.title.trim().slice(0, 120);
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string') {
        res.status(400).json({ error: 'Invalid description' });
        return;
      }
      patch.description = body.description.slice(0, 500);
    }

    if (body.thumbnailUrl !== undefined) {
      if (typeof body.thumbnailUrl !== 'string') {
        res.status(400).json({ error: 'Invalid thumbnailUrl' });
        return;
      }
      patch.thumbnailUrl = body.thumbnailUrl;
    }

    if (body.resolution !== undefined) {
      if (!isValidResolution(body.resolution)) {
        res.status(400).json({ error: 'Invalid resolution dimensions' });
        return;
      }
      patch.resolution = body.resolution;
    }

    if (body.fps !== undefined) {
      if (typeof body.fps !== 'number' || !VALID_FPS.has(body.fps)) {
        res.status(400).json({ error: 'fps must be one of 24, 25, 30, 50, 60' });
        return;
      }
      patch.fps = body.fps as Project['fps'];
    }

    if (body.backgroundColor !== undefined) {
      if (typeof body.backgroundColor !== 'string' || !body.backgroundColor.trim()) {
        res.status(400).json({ error: 'Invalid backgroundColor' });
        return;
      }
      patch.backgroundColor = body.backgroundColor.trim();
    }

    if (body.timeline !== undefined) {
      if (!isValidTimeline(body.timeline)) {
        res.status(400).json({ error: 'Invalid timeline structure' });
        return;
      }
      patch.timeline = body.timeline;
    }

    const updated = await store.updateProject(String(req.params.id), owner, patch);
    if (!updated) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project: updated });
  } catch (err) {
    console.error('[projects] update error:', err);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const owner = getOwnerScope(req);
    const id = String(req.params.id);
    const deleted = await store.deleteProject(id, owner);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ ok: true, id });
  } catch (err) {
    console.error('[projects] delete error:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

export default router;
