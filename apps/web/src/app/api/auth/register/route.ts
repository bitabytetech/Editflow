import { NextResponse } from 'next/server';
import type { AuthResponse } from '@editflow/shared-types';
import {
  createUser,
  EMAIL_REGEX,
  findUserByEmail,
  handleAuthRouteError,
  signAuthToken,
} from '@/lib/server/auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      name?: unknown;
      email?: unknown;
      password?: unknown;
    } | null;

    const name = body?.name;
    const email = body?.email;
    const password = body?.password;

    if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 80) {
      return NextResponse.json(
        { error: 'Name must be between 1 and 80 characters' },
        { status: 400 }
      );
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 });
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      return NextResponse.json(
        { error: 'Password must be between 6 and 128 characters' },
        { status: 400 }
      );
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    const user = await createUser({ name, email, password });
    const token = signAuthToken(user.id);
    const response: AuthResponse = { user, token };
    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    return handleAuthRouteError('register user', err);
  }
}
