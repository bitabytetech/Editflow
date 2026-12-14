import { NextResponse } from 'next/server';
import {
  findUserById,
  getBearerUserId,
  handleAuthRouteError,
  toPublicUser,
  updateUserProfile,
} from '@/lib/server/auth';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const userId = getBearerUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const storedUser = await findUserById(userId);
    if (!storedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (!storedUser.emailVerified) {
      return NextResponse.json({ error: 'Email verification required' }, { status: 401 });
    }
    return NextResponse.json({ user: toPublicUser(storedUser) });
  } catch (err) {
    return handleAuthRouteError('load profile', err);
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = getBearerUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = (await req.json().catch(() => null)) as {
      name?: unknown;
      avatarUrl?: unknown;
    } | null;

    const patch: { name?: string; avatarUrl?: string } = {};

    if (body?.name !== undefined) {
      if (
        typeof body.name !== 'string' ||
        body.name.trim().length < 1 ||
        body.name.trim().length > 80
      ) {
        return NextResponse.json(
          { error: 'Name must be between 1 and 80 characters' },
          { status: 400 }
        );
      }
      patch.name = body.name.trim();
    }

    if (body?.avatarUrl !== undefined) {
      if (typeof body.avatarUrl !== 'string' || body.avatarUrl.length > 2048) {
        return NextResponse.json({ error: 'Invalid avatarUrl' }, { status: 400 });
      }
      const trimmed = body.avatarUrl.trim();
      if (
        trimmed !== '' &&
        !trimmed.startsWith('https://') &&
        !trimmed.startsWith('http://') &&
        !trimmed.startsWith('data:image/')
      ) {
        return NextResponse.json(
          { error: 'avatarUrl must be an http(s) or image data URL' },
          { status: 400 }
        );
      }
      patch.avatarUrl = trimmed;
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'No valid fields provided to update' }, { status: 400 });
    }

    const user = await updateUserProfile(userId, patch);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    return NextResponse.json({ user });
  } catch (err) {
    return handleAuthRouteError('update profile', err);
  }
}
