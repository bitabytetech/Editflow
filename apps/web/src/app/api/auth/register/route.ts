import { NextResponse } from 'next/server';
import {
  createOrUpdatePendingUser,
  EMAIL_REGEX,
  handleAuthRouteError,
  issueVerificationCode,
} from '@/lib/server/auth';
import { sendVerificationEmail } from '@/lib/server/email';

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

    let user;
    try {
      user = await createOrUpdatePendingUser({ name, email, password });
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_VERIFIED') {
        return NextResponse.json(
          { error: 'An account with this email already exists' },
          { status: 409 }
        );
      }
      throw err;
    }

    const code = await issueVerificationCode(user.email);
    await sendVerificationEmail({ to: user.email, name: user.name, code });

    return NextResponse.json(
      {
        requiresVerification: true,
        email: user.email,
        message: 'A 6-digit verification code has been sent to your email.',
      },
      { status: 201 }
    );
  } catch (err) {
    return handleAuthRouteError('register user', err);
  }
}
