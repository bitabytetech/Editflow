import fs from 'node:fs/promises';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AuthResponse, Project, ProjectTemplate } from '@editflow/shared-types';
import { DB_FILE_PATH } from '../../apps/api/src/config.js';
import { connectDatabase } from '../../apps/api/src/db/store.js';
import { createApp } from '../../apps/api/src/index.js';

describe('apps/api integration tests', () => {
  let server: http.Server;
  let baseUrl: string;
  let originalDbContent: string | null = null;

  beforeAll(async () => {
    try {
      originalDbContent = await fs.readFile(DB_FILE_PATH, 'utf8');
    } catch {
      originalDbContent = null;
    }

    await connectDatabase();
    const app = createApp();

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }

    if (originalDbContent !== null) {
      await fs.writeFile(DB_FILE_PATH, originalDbContent, 'utf8');
    } else {
      await fs.rm(DB_FILE_PATH, { force: true });
    }
  });

  async function requestJson<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<{ status: number; body: T }> {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const body = (await res.json()) as T;
    return { status: res.status, body };
  }

  it('GET /api/health returns status ok and storage mode', async () => {
    const { status, body } = await requestJson<{
      status: string;
      storage: string;
      timestamp: string;
    }>('/api/health');

    expect(status).toBe(200);
    expect(body.status).toBe('ok');
    expect(['json', 'mongodb']).toContain(body.storage);
    expect(typeof body.timestamp).toBe('string');
  });

  it('auth flow: register -> login -> me', async () => {
    const email = `qa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@editflow.test`;
    const password = 'supersecretpassword';

    // Unauthenticated /me should fail with 401
    const unauth = await requestJson<{ error: string }>('/api/auth/me');
    expect(unauth.status).toBe(401);

    // Register
    const reg = await requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'QA Engineer',
        email,
        password,
      }),
    });
    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe(email.toLowerCase());
    expect(reg.body.user.name).toBe('QA Engineer');
    expect(typeof reg.body.token).toBe('string');

    // Duplicate registration should fail with 409
    const dup = await requestJson<{ error: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Duplicate', email, password }),
    });
    expect(dup.status).toBe(409);

    // Wrong password should fail with 401
    const badLogin = await requestJson<{ error: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'wrong-password' }),
    });
    expect(badLogin.status).toBe(401);

    // Login
    const login = await requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    expect(login.status).toBe(200);
    expect(login.body.user.id).toBe(reg.body.user.id);
    expect(typeof login.body.token).toBe('string');

    // GET /api/auth/me
    const me = await requestJson<{ user: AuthResponse['user'] }>('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${login.body.token}`,
      },
    });
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(reg.body.user.id);
    expect(me.body.user.email).toBe(email.toLowerCase());
  });

  it('projects CRUD flow: POST -> GET -> PUT -> DELETE', async () => {
    const email = `proj-qa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@editflow.test`;
    const reg = await requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Project Tester',
        email,
        password: 'password123',
      }),
    });
    expect(reg.status).toBe(201);
    const authHeader = { Authorization: `Bearer ${reg.body.token}` };

    // Create project
    const created = await requestJson<{ project: Project }>('/api/projects', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        title: 'Integration Test Cut',
        fps: 30,
        resolution: { width: 1920, height: 1080, label: '1080p' },
      }),
    });
    expect(created.status).toBe(201);
    expect(created.body.project.title).toBe('Integration Test Cut');
    expect(created.body.project.fps).toBe(30);
    const projectId = created.body.project.id;

    // List projects
    const list = await requestJson<{ projects: Project[] }>('/api/projects', {
      headers: authHeader,
    });
    expect(list.status).toBe(200);
    expect(list.body.projects.some((p) => p.id === projectId)).toBe(true);

    // Update project
    const updated = await requestJson<{ project: Project }>(`/api/projects/${projectId}`, {
      method: 'PUT',
      headers: authHeader,
      body: JSON.stringify({
        title: 'Updated Cut',
        fps: 60,
      }),
    });
    expect(updated.status).toBe(200);
    expect(updated.body.project.title).toBe('Updated Cut');
    expect(updated.body.project.fps).toBe(60);

    // Delete project
    const deleted = await requestJson<{ ok: boolean; id: string }>(
      `/api/projects/${projectId}`,
      {
        method: 'DELETE',
        headers: authHeader,
      }
    );
    expect(deleted.status).toBe(200);
    expect(deleted.body.ok).toBe(true);
    expect(deleted.body.id).toBe(projectId);

    // Confirm deleted project returns 404
    const afterDelete = await requestJson<{ error: string }>(`/api/projects/${projectId}`, {
      headers: authHeader,
    });
    expect(afterDelete.status).toBe(404);
  });

  it('GET /api/templates returns starter templates', async () => {
    const { status, body } = await requestJson<{ templates: ProjectTemplate[] }>('/api/templates');
    expect(status).toBe(200);
    expect(Array.isArray(body.templates)).toBe(true);
    expect(body.templates.length).toBeGreaterThan(0);

    for (const tpl of body.templates) {
      expect(typeof tpl.id).toBe('string');
      expect(typeof tpl.name).toBe('string');
      expect(tpl.resolution.width).toBeGreaterThan(0);
      expect(tpl.resolution.height).toBeGreaterThan(0);
      expect(Array.isArray(tpl.timeline.tracks)).toBe(true);
    }
  });
});
