import { NextResponse } from 'next/server';
import {
  EMAIL_REGEX,
  findUserByEmail,
  handleAuthRouteError,
  issueVerificationCode,
  OTP_RESEND_COOLDOWN_MS,
} from '@/lib/server/auth';
import { sendVerificationEmail } from '@/lib/server/email';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
    const email = body?.email;

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 });
    }

    const storedUser = await findUserByEmail(email);
    if (!storedUser) {
      return NextResponse.json({ error: 'No account found with this email' }, { status: 404 });
    }

    if (storedUser.emailVerified) {
      return NextResponse.json(
        { error: 'This email is already verified. Please sign in.' },
        { status: 400 }
      );
    }

    const lastSentMs = storedUser.verificationSentAt ? Date.parse(storedUser.verificationSentAt) : 0;
    const waitMs = OTP_RESEND_COOLDOWN_MS - (Date.now() - lastSentMs);
    if (waitMs > 0) {
      return NextResponse.json(
        { error: `Please wait ${Math.ceil(waitMs / 1000)}s before requesting another code.` },
        { status: 429 }
      );
    }

    const code = await issueVerificationCode(storedUser.email);
    await sendVerificationEmail({ to: storedUser.email, name: storedUser.name, code });

    return NextResponse.json({
      ok: true,
      message: 'A new 6-digit verification code has been sent to your email.',
    });
  } catch (err) {
    return handleAuthRouteError('resend verification code', err);
  }
}
