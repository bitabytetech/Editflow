import { NextResponse } from 'next/server';
import type { AuthResponse } from '@editflow/shared-types';
import {
  findUserByEmail,
  handleAuthRouteError,
  signAuthToken,
  toPublicUser,
  verifyPassword,
} from '@/lib/server/auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
    } | null;

    const email = body?.email;
    const password = body?.password;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const storedUser = await findUserByEmail(email);
    if (!storedUser) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const matches = await verifyPassword(password, storedUser.passwordHash);
    if (!matches) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const user = toPublicUser(storedUser);
    const token = signAuthToken(user.id);
    const response: AuthResponse = { user, token };
    return NextResponse.json(response);
  } catch (err) {
    return handleAuthRouteError('login', err);
  }
}
