import { NextResponse } from 'next/server';
import type { AuthResponse } from '@editflow/shared-types';
import {
  EMAIL_REGEX,
  handleAuthRouteError,
  signAuthToken,
  verifyEmailCode,
} from '@/lib/server/auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      email?: unknown;
      code?: unknown;
    } | null;

    const email = body?.email;
    const code = body?.code;

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 });
    }
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
      return NextResponse.json({ error: 'Please enter a valid 6-digit code' }, { status: 400 });
    }

    const result = await verifyEmailCode(email, code);
    if (!result.ok) {
      const msg =
        result.reason === 'expired'
          ? 'Verification code has expired. Please request a new code.'
          : 'Invalid verification code. Please double-check and try again.';
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const token = signAuthToken(result.user.id);
    const response: AuthResponse = { user: result.user, token };
    return NextResponse.json(response);
  } catch (err) {
    return handleAuthRouteError('verify email', err);
  }
}
