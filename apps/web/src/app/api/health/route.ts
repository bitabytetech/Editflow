import { NextResponse } from 'next/server';
import { connectAuthDatabase, handleAuthRouteError } from '@/lib/server/auth';
import { isEmailConfigured } from '@/lib/server/email';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const authStorage = await connectAuthDatabase();
    return NextResponse.json({
      status: 'ok',
      authStorage,
      emailVerificationConfigured: isEmailConfigured(),
      mediaStorage: 'browser-only',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return handleAuthRouteError('check health', err);
  }
}
