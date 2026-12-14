import type {
  AuthResponse,
  ExportJob,
  ExportSettings,
  MediaAsset,
  Project,
  ProjectTemplate,
  Resolution,
  TimelineState,
  UserProfile,
} from '@editflow/shared-types';
import { createNewProject, getBuiltInTemplates } from '@editflow/editor-core';

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || '/api';

const TOKEN_KEY = 'editflow_token';
const USER_KEY = 'editflow_user';
const GUEST_ID_KEY = 'editflow_guest_id';
const LOCAL_PROJECTS_KEY = 'editflow_local_projects';
const LOCAL_EXPORTS_KEY = 'editflow_local_exports';
const AUTH_CHANGE_EVENT = 'bitabyte-auth-changed';

export class ApiOfflineError extends Error {
  constructor(message = 'Authentication service is unreachable') {
    super(message);
    this.name = 'ApiOfflineError';
  }
}

export class ApiHttpError extends Error {
  status: number;
  requiresVerification?: boolean;
  email?: string;
  constructor(
    status: number,
    message: string,
    extra?: { requiresVerification?: boolean; email?: string }
  ) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.requiresVerification = extra?.requiresVerification;
    this.email = extra?.email;
  }
}

export interface RegisterPendingResponse {
  requiresVerification: true;
  email: string;
  message: string;
}

export function getGuestId(): string {
  if (typeof window === 'undefined') return 'ssr-guest';
  let id = localStorage.getItem(GUEST_ID_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? `guest_${crypto.randomUUID()}`
        : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(GUEST_ID_KEY, id);
  }
  return id;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return Boolean(getAuthToken() && getStoredUser());
}

function emitAuthChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function subscribeAuthChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === TOKEN_KEY || e.key === USER_KEY || e.key === null) {
      listener();
    }
  };
  window.addEventListener(AUTH_CHANGE_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function setAuthSession(auth: AuthResponse): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, auth.token);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
  emitAuthChange();
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  emitAuthChange();
}

function buildAuthHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function authRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: buildAuthHeaders(init.headers),
    });
  } catch {
    throw new ApiOfflineError();
  }

  if (!res.ok) {
    let msg = `Request failed with status ${res.status}`;
    let extra: { requiresVerification?: boolean; email?: string } | undefined;
    try {
      const data = (await res.json()) as {
        error?: string;
        requiresVerification?: boolean;
        email?: string;
      };
      if (data?.error) msg = data.error;
      if (data?.requiresVerification) {
        extra = { requiresVerification: true, email: data.email };
      }
    } catch {
      // ignore json parse error
    }
    throw new ApiHttpError(res.status, msg, extra);
  }

  return (await res.json()) as T;
}

function readLocalProjects(): Project[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    return raw ? (JSON.parse(raw) as Project[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProjects(projects: Project[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects));
}

export function upsertLocalProject(project: Project): void {
  const existing = readLocalProjects();
  const idx = existing.findIndex((p) => p.id === project.id);
  if (idx >= 0) {
    existing[idx] = project;
  } else {
    existing.unshift(project);
  }
  writeLocalProjects(existing);
}

export function deleteLocalProject(id: string): void {
  writeLocalProjects(readLocalProjects().filter((p) => p.id !== id));
}

export function getLocalProject(id: string): Project | null {
  return readLocalProjects().find((p) => p.id === id) ?? null;
}

function readLocalExports(): ExportJob[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_EXPORTS_KEY);
    return raw ? (JSON.parse(raw) as ExportJob[]) : [];
  } catch {
    return [];
  }
}

function writeLocalExports(jobs: ExportJob[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCAL_EXPORTS_KEY, JSON.stringify(jobs));
}

/**
 * Client API facade:
 * - Auth routes (/api/auth/*) run against MongoDB Atlas (login/register/profile only).
 * - Projects, media assets, and export logs stay 100% local in browser storage (zero server media storage).
 */
export const api = {
  auth: {
    async register(payload: {
      name: string;
      email: string;
      password: string;
    }): Promise<RegisterPendingResponse> {
      return authRequest<RegisterPendingResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    async verifyEmail(payload: { email: string; code: string }): Promise<AuthResponse> {
      const data = await authRequest<AuthResponse>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthSession(data);
      return data;
    },

    async resendVerification(payload: {
      email: string;
    }): Promise<{ ok: boolean; message: string }> {
      return authRequest<{ ok: boolean; message: string }>('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    async login(payload: { email: string; password: string }): Promise<AuthResponse> {
      const data = await authRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthSession(data);
      return data;
    },

    async logout(): Promise<void> {
      try {
        await authRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' });
      } catch {
        // ignore network errors on logout
      } finally {
        clearAuthSession();
      }
    },

    async me(): Promise<UserProfile | null> {
      const token = getAuthToken();
      if (!token) return null;
      try {
        const data = await authRequest<{ user: UserProfile }>('/auth/me');
        if (typeof window !== 'undefined') {
          localStorage.setItem(USER_KEY, JSON.stringify(data.user));
          emitAuthChange();
        }
        return data.user;
      } catch (err) {
        if (err instanceof ApiHttpError && (err.status === 401 || err.status === 404)) {
          clearAuthSession();
          return null;
        }
        return getStoredUser();
      }
    },
  },

  projects: {
    async list(): Promise<{ projects: Project[]; offline: boolean }> {
      return { projects: readLocalProjects(), offline: false };
    },

    async create(payload: {
      id?: string;
      title: string;
      description?: string;
      resolution?: Resolution;
      fps?: 24 | 25 | 30 | 50 | 60;
      backgroundColor?: string;
      timeline?: TimelineState;
      template?: ProjectTemplate;
    }): Promise<{ project: Project; offline: boolean }> {
      const local = createNewProject(payload.title, {
        id: payload.id,
        width: payload.resolution?.width,
        height: payload.resolution?.height,
        fps: payload.fps,
        template: payload.template,
      });
      if (payload.timeline) {
        local.timeline = payload.timeline;
      }
      if (payload.description !== undefined) {
        local.description = payload.description;
      }
      if (payload.backgroundColor) {
        local.backgroundColor = payload.backgroundColor;
      }
      upsertLocalProject(local);
      return { project: local, offline: false };
    },

    async get(id: string): Promise<{ project: Project | null; offline: boolean }> {
      return { project: getLocalProject(id), offline: false };
    },

    async update(
      id: string,
      patch: Partial<Omit<Project, 'id' | 'userId' | 'createdAt'>>
    ): Promise<{ project: Project; offline: boolean }> {
      const existing = getLocalProject(id);
      const updated: Project = existing
        ? {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          }
        : {
            ...createNewProject(patch.title ?? 'Untitled Project', { id }),
            ...patch,
            id,
            updatedAt: new Date().toISOString(),
          };
      upsertLocalProject(updated);
      return { project: updated, offline: false };
    },

    async remove(id: string): Promise<{ ok: boolean; offline: boolean }> {
      deleteLocalProject(id);
      return { ok: true, offline: false };
    },
  },

  media: {
    async list(): Promise<MediaAsset[]> {
      return [];
    },

    async upload(): Promise<MediaAsset | null> {
      // Media files remain strictly client-side in IndexedDB.
      return null;
    },

    async remove(): Promise<void> {
      // Media files remain strictly client-side in IndexedDB.
    },
  },

  templates: {
    async list(): Promise<ProjectTemplate[]> {
      return getBuiltInTemplates();
    },
  },

  exports: {
    async create(payload: {
      projectId: string;
      settings: ExportSettings;
      status?: ExportJob['status'];
      progress?: number;
    }): Promise<ExportJob> {
      const entry: ExportJob = {
        id: `exp_${Date.now()}`,
        projectId: payload.projectId,
        settings: payload.settings,
        status: payload.status ?? 'completed',
        progress: payload.progress ?? 100,
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      };
      const list = readLocalExports();
      list.unshift(entry);
      writeLocalExports(list.slice(0, 50));
      return entry;
    },
  },
};
