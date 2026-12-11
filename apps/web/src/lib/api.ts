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

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:4000/api';

const TOKEN_KEY = 'editflow_token';
const USER_KEY = 'editflow_user';
const GUEST_ID_KEY = 'editflow_guest_id';
const LOCAL_PROJECTS_KEY = 'editflow_local_projects';
const LOCAL_EXPORTS_KEY = 'editflow_local_exports';

export class ApiOfflineError extends Error {
  constructor(message = 'API server is unreachable') {
    super(message);
    this.name = 'ApiOfflineError';
  }
}

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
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

export function setAuthSession(auth: AuthResponse): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, auth.token);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function buildHeaders(extra?: HeadersInit, isFormData = false): Headers {
  const headers = new Headers(extra);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  headers.set('x-guest-id', getGuestId());
  return headers;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: buildHeaders(init.headers, isFormData),
    });
  } catch {
    throw new ApiOfflineError();
  }

  if (!res.ok) {
    let msg = `Request failed with status ${res.status}`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) msg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new ApiHttpError(res.status, msg);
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

export const api = {
  auth: {
    async register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
      const data = await request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthSession(data);
      return data;
    },

    async login(payload: { email: string; password: string }): Promise<AuthResponse> {
      const data = await request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthSession(data);
      return data;
    },

    async logout(): Promise<void> {
      try {
        await request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
      } catch {
        // ignore offline logout
      } finally {
        clearAuthSession();
      }
    },

    async me(): Promise<UserProfile | null> {
      try {
        const data = await request<{ user: UserProfile }>('/auth/me');
        return data.user;
      } catch {
        return getStoredUser();
      }
    },
  },

  projects: {
    async list(): Promise<{ projects: Project[]; offline: boolean }> {
      try {
        const data = await request<{ projects: Project[] }>('/projects');
        // Sync to local cache
        for (const p of data.projects) {
          upsertLocalProject(p);
        }
        return { projects: data.projects, offline: false };
      } catch (err) {
        if (err instanceof ApiOfflineError) {
          return { projects: readLocalProjects(), offline: true };
        }
        throw err;
      }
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
      try {
        const body = payload.template
          ? {
              id: payload.id,
              title: payload.title,
              resolution: payload.template.resolution,
              fps: payload.template.fps,
              backgroundColor: payload.template.backgroundColor,
              timeline: payload.template.timeline,
            }
          : payload;
        const data = await request<{ project: Project }>('/projects', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        upsertLocalProject(data.project);
        return { project: data.project, offline: false };
      } catch (err) {
        if (err instanceof ApiOfflineError) {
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
          upsertLocalProject(local);
          return { project: local, offline: true };
        }
        throw err;
      }
    },

    async get(id: string): Promise<{ project: Project | null; offline: boolean }> {
      try {
        const data = await request<{ project: Project }>(`/projects/${encodeURIComponent(id)}`);
        upsertLocalProject(data.project);
        return { project: data.project, offline: false };
      } catch (err) {
        if (err instanceof ApiOfflineError) {
          return { project: getLocalProject(id), offline: true };
        }
        if (err instanceof ApiHttpError && err.status === 404) {
          return { project: getLocalProject(id), offline: false };
        }
        throw err;
      }
    },

    async update(
      id: string,
      patch: Partial<Omit<Project, 'id' | 'userId' | 'createdAt'>>
    ): Promise<{ project: Project; offline: boolean }> {
      const localExisting = getLocalProject(id);
      if (localExisting) {
        upsertLocalProject({
          ...localExisting,
          ...patch,
          updatedAt: new Date().toISOString(),
        });
      }

      try {
        const data = await request<{ project: Project }>(`/projects/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(patch),
        });
        upsertLocalProject(data.project);
        return { project: data.project, offline: false };
      } catch (err) {
        if (err instanceof ApiOfflineError && localExisting) {
          const updated: Project = {
            ...localExisting,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          upsertLocalProject(updated);
          return { project: updated, offline: true };
        }
        throw err;
      }
    },

    async remove(id: string): Promise<{ ok: boolean; offline: boolean }> {
      deleteLocalProject(id);
      try {
        await request<{ ok: boolean }>(`/projects/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        return { ok: true, offline: false };
      } catch (err) {
        if (err instanceof ApiOfflineError) {
          return { ok: true, offline: true };
        }
        throw err;
      }
    },
  },

  media: {
    async list(): Promise<MediaAsset[]> {
      try {
        const data = await request<{ media: MediaAsset[] }>('/media');
        return data.media;
      } catch {
        return [];
      }
    },

    async upload(
      file: File | Blob,
      meta: {
        name?: string;
        durationSec?: number;
        width?: number;
        height?: number;
        thumbnailUrl?: string;
        waveformPeaks?: number[];
      }
    ): Promise<MediaAsset | null> {
      try {
        const formData = new FormData();
        formData.append('file', file, meta.name ?? 'media');
        if (meta.durationSec !== undefined) {
          formData.append('durationSec', String(meta.durationSec));
        }
        if (meta.width !== undefined) {
          formData.append('width', String(meta.width));
        }
        if (meta.height !== undefined) {
          formData.append('height', String(meta.height));
        }
        if (meta.thumbnailUrl) {
          formData.append('thumbnailUrl', meta.thumbnailUrl);
        }
        if (meta.waveformPeaks) {
          formData.append('waveformPeaks', JSON.stringify(meta.waveformPeaks));
        }

        const data = await request<{ media: MediaAsset }>('/media/upload', {
          method: 'POST',
          body: formData,
        });
        return data.media;
      } catch {
        return null;
      }
    },

    async remove(id: string): Promise<void> {
      try {
        await request<{ ok: boolean }>(`/media/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
      } catch {
        // ignore if offline
      }
    },
  },

  templates: {
    async list(): Promise<ProjectTemplate[]> {
      try {
        const data = await request<{ templates: ProjectTemplate[] }>('/templates');
        return data.templates;
      } catch {
        return getBuiltInTemplates();
      }
    },
  },

  exports: {
    async create(payload: {
      projectId: string;
      settings: ExportSettings;
      status?: ExportJob['status'];
      progress?: number;
    }): Promise<ExportJob> {
      try {
        const data = await request<{ exportJob: ExportJob }>('/exports', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return data.exportJob;
      } catch {
        const fallback: ExportJob = {
          id: `exp_${Date.now()}`,
          projectId: payload.projectId,
          settings: payload.settings,
          status: payload.status ?? 'completed',
          progress: payload.progress ?? 100,
          createdAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        };
        const list = readLocalExports();
        list.unshift(fallback);
        writeLocalExports(list.slice(0, 50));
        return fallback;
      }
    },
  },
};
