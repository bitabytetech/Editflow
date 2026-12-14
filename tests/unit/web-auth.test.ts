import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GET as getHealth } from '../../apps/web/src/app/api/health/route';
import { POST as registerUser } from '../../apps/web/src/app/api/auth/register/route';
import { POST as loginUser } from '../../apps/web/src/app/api/auth/login/route';
import { POST as verifyEmail } from '../../apps/web/src/app/api/auth/verify-email/route';
import { GET as getMe, PATCH as patchMe } from '../../apps/web/src/app/api/auth/me/route';
import { getLastDevOtp } from '../../apps/web/src/lib/server/email';

const DEV_USERS_FILE = path.join(os.tmpdir(), 'bitabyte-studio-dev-users.json');

describe('apps/web Next.js auth & email verification API routes', () => {
  let originalUsersContent: string | null = null;

  afterAll(async () => {
    if (originalUsersContent !== null) {
      await fs.writeFile(DEV_USERS_FILE, originalUsersContent, 'utf8');
    } else {
      await fs.rm(DEV_USERS_FILE, { force: true });
    }
  });

  it('GET /api/health reports browser-only media storage', async () => {
    try {
      originalUsersContent = await fs.readFile(DEV_USERS_FILE, 'utf8');
    } catch {
      originalUsersContent = null;
    }

    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; mediaStorage: string };
    expect(body.status).toBe('ok');
    expect(body.mediaStorage).toBe('browser-only');
  });

  it('supports register -> unverified login blocked -> verify OTP -> duplicate check -> login -> me', async () => {
    const email = `bitabyte-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@bitabyte.in`;
    const password = 'strongpassword123';

    // 1. Register sends OTP and requires verification
    const regRes = await registerUser(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Deepak K', email, password }),
      })
    );
    expect(regRes.status).toBe(201);
    const regBody = (await regRes.json()) as {
      requiresVerification: boolean;
      email: string;
    };
    expect(regBody.requiresVerification).toBe(true);
    expect(regBody.email).toBe(email);

    const otp = getLastDevOtp(email);
    expect(otp).toMatch(/^\d{6}$/);

    // 2. Login before verification returns 403 requiresVerification
    const unverifiedLogin = await loginUser(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
    );
    expect(unverifiedLogin.status).toBe(403);
    const unverifiedBody = (await unverifiedLogin.json()) as { requiresVerification: boolean };
    expect(unverifiedBody.requiresVerification).toBe(true);

    // 3. Wrong OTP fails with 400
    const wrongOtp = otp === '000000' ? '111111' : '000000';
    const badVerify = await verifyEmail(
      new Request('http://localhost/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: wrongOtp }),
      })
    );
    expect(badVerify.status).toBe(400);

    // 4. Correct OTP verifies user and returns token
    const verifyRes = await verifyEmail(
      new Request('http://localhost/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: otp }),
      })
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = (await verifyRes.json()) as {
      user: { id: string; name: string; email: string };
      token: string;
    };
    expect(verifyBody.user.email).toBe(email);
    expect(verifyBody.token).toBeTruthy();

    // 5. Duplicate registration for verified account returns 409
    const dupRes = await registerUser(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Deepak K', email, password }),
      })
    );
    expect(dupRes.status).toBe(409);

    // 6. Invalid password fails with 401
    const badLogin = await loginUser(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'wrongpassword' }),
      })
    );
    expect(badLogin.status).toBe(401);

    // 7. Verified login succeeds
    const loginRes = await loginUser(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
    );
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { token: string };
    expect(loginBody.token).toBeTruthy();

    // 8. Unauthenticated /me fails with 401
    const unauthMe = await getMe(new Request('http://localhost/api/auth/me'));
    expect(unauthMe.status).toBe(401);

    // 9. Authenticated /me returns user
    const authMe = await getMe(
      new Request('http://localhost/api/auth/me', {
        headers: { Authorization: `Bearer ${loginBody.token}` },
      })
    );
    expect(authMe.status).toBe(200);
    const meBody = (await authMe.json()) as { user: { name: string } };
    expect(meBody.user.name).toBe('Deepak K');

    // 10. PATCH /me updates name
    const patchRes = await patchMe(
      new Request('http://localhost/api/auth/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${loginBody.token}`,
        },
        body: JSON.stringify({ name: 'BitaByte Creator' }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as { user: { name: string } };
    expect(patchBody.user.name).toBe('BitaByte Creator');
  });
});
