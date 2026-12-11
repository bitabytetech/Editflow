import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import type { AuthResponse } from '@editflow/shared-types';
import { store } from '../db/store.js';
import {
  requireAuth,
  signToken,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 80) {
      res.status(400).json({ error: 'Name must be between 1 and 80 characters' });
      return;
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      res.status(400).json({ error: 'A valid email address is required' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await store.findUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await store.createUser({
      id: `usr_${crypto.randomUUID()}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      createdAt: new Date().toISOString(),
    });

    const token = signToken(user.id);
    const response: AuthResponse = { user, token };
    res.status(201).json(response);
  } catch (err) {
    console.error('[auth] register error:', err);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const storedUser = await store.findUserByEmail(email.trim().toLowerCase());
    if (!storedUser) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const matches = await bcrypt.compare(password, storedUser.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const user = {
      id: storedUser.id,
      name: storedUser.name,
      email: storedUser.email,
      ...(storedUser.avatarUrl !== undefined ? { avatarUrl: storedUser.avatarUrl } : {}),
      createdAt: storedUser.createdAt,
    };

    const token = signToken(user.id);
    const response: AuthResponse = { user, token };
    res.json(response);
  } catch (err) {
    console.error('[auth] login error:', err);
    res.status(500).json({ error: 'Failed to login' });
  }
});

router.post('/logout', (_req: Request, res: Response): void => {
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.userId ? await store.findUserById(req.userId) : null;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error('[auth] me error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

router.patch('/me', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const { name, avatarUrl } = req.body ?? {};
    const patch: { name?: string; avatarUrl?: string } = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 80) {
        res.status(400).json({ error: 'Name must be between 1 and 80 characters' });
        return;
      }
      patch.name = name.trim();
    }

    if (avatarUrl !== undefined) {
      if (typeof avatarUrl !== 'string' || avatarUrl.length > 2048) {
        res.status(400).json({ error: 'Invalid avatarUrl' });
        return;
      }
      const trimmed = avatarUrl.trim();
      if (
        trimmed !== '' &&
        !trimmed.startsWith('https://') &&
        !trimmed.startsWith('http://') &&
        !trimmed.startsWith('/uploads/') &&
        !trimmed.startsWith('data:image/')
      ) {
        res.status(400).json({ error: 'avatarUrl must be an http(s), /uploads/, or image data URL' });
        return;
      }
      patch.avatarUrl = trimmed;
    }

    if (Object.keys(patch).length === 0) {
      res.status(400).json({ error: 'No valid fields provided to update' });
      return;
    }

    const user = await store.updateUser(req.userId, patch);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error('[auth] update me error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

export default router;
