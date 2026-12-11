import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import type { ExportJob, MediaAsset, Project, UserProfile } from '@editflow/shared-types';
import { DATA_DIR, DB_FILE_PATH, MONGODB_URI } from '../config.js';
import { UserModel, type UserDocument } from '../models/User.js';
import { ProjectModel, type ProjectDocument } from '../models/Project.js';
import { MediaAssetModel, type MediaAssetDocument } from '../models/MediaAsset.js';
import { ExportJobModel, type ExportJobDocument } from '../models/ExportJob.js';

export type StorageMode = 'mongodb' | 'json';

export interface OwnerScope {
  userId?: string;
  guestId: string;
}

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface StoredMediaAsset extends MediaAsset {
  userId?: string;
  guestId?: string;
  storedFilename?: string;
}

interface JsonDatabase {
  users: StoredUser[];
  projects: ProjectDocument[];
  media: StoredMediaAsset[];
  exports: ExportJobDocument[];
}

const EMPTY_DB: JsonDatabase = {
  users: [],
  projects: [],
  media: [],
  exports: [],
};

let storageMode: StorageMode = 'json';
let jsonCache: JsonDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function getStorageMode(): StorageMode {
  return storageMode;
}

async function ensureJsonDb(): Promise<JsonDatabase> {
  if (jsonCache) {
    return jsonCache;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<JsonDatabase>;
    jsonCache = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
      exports: Array.isArray(parsed.exports) ? parsed.exports : [],
    };
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code !== 'ENOENT') {
      console.warn('[db] Failed to read db.json, initializing fresh store:', nodeErr.message);
    }
    jsonCache = structuredClone(EMPTY_DB);
    await persistJsonDb();
  }
  return jsonCache;
}

function persistJsonDb(): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    if (!jsonCache) return;
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_FILE_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(jsonCache, null, 2), 'utf8');
    await fs.rename(tmpPath, DB_FILE_PATH);
  });
  return writeQueue;
}

/**
 * Connects to MongoDB if MONGODB_URI is provided and responds within 2 seconds;
 * otherwise falls back to the local JSON file store at apps/api/data/db.json.
 */
export async function connectDatabase(): Promise<StorageMode> {
  if (!MONGODB_URI) {
    storageMode = 'json';
    await ensureJsonDb();
    console.log(`[db] MONGODB_URI not set. Using local JSON store at ${DB_FILE_PATH}`);
    return storageMode;
  }

  try {
    await Promise.race([
      mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 2000,
        connectTimeoutMS: 2000,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('MongoDB connection timed out after 2000ms')), 2000)
      ),
    ]);
    storageMode = 'mongodb';
    console.log('[db] Connected to MongoDB.');
    return storageMode;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[db] MongoDB unavailable (${message}). Falling back to local JSON store.`);
    try {
      await mongoose.disconnect();
    } catch {
      // Ignore disconnect errors after failed connect
    }
    storageMode = 'json';
    await ensureJsonDb();
    return storageMode;
  }
}

function buildMongoOwnerFilter(owner: OwnerScope): Record<string, unknown> {
  if (owner.userId) {
    return { userId: owner.userId };
  }
  return { guestId: owner.guestId, $or: [{ userId: { $exists: false } }, { userId: null }] };
}

function matchesJsonOwner(record: { userId?: string; guestId?: string }, owner: OwnerScope): boolean {
  if (owner.userId) {
    return record.userId === owner.userId;
  }
  return !record.userId && record.guestId === owner.guestId;
}

function toPublicUser(doc: UserDocument | StoredUser): UserProfile {
  return {
    id: doc.id,
    name: doc.name,
    email: doc.email,
    ...(doc.avatarUrl !== undefined ? { avatarUrl: doc.avatarUrl } : {}),
    createdAt: doc.createdAt,
  };
}

function toPublicProject(doc: ProjectDocument): Project {
  return {
    id: doc.id,
    ...(doc.userId ? { userId: doc.userId } : {}),
    title: doc.title,
    ...(doc.description !== undefined ? { description: doc.description } : {}),
    ...(doc.thumbnailUrl !== undefined ? { thumbnailUrl: doc.thumbnailUrl } : {}),
    resolution: doc.resolution,
    fps: doc.fps,
    backgroundColor: doc.backgroundColor,
    timeline: doc.timeline,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toPublicMedia(doc: MediaAssetDocument | StoredMediaAsset): MediaAsset {
  return {
    id: doc.id,
    name: doc.name,
    type: doc.type,
    mimeType: doc.mimeType,
    size: doc.size,
    durationSec: doc.durationSec,
    ...(doc.width !== undefined ? { width: doc.width } : {}),
    ...(doc.height !== undefined ? { height: doc.height } : {}),
    url: doc.url,
    ...(doc.thumbnailUrl !== undefined ? { thumbnailUrl: doc.thumbnailUrl } : {}),
    ...(doc.waveformPeaks !== undefined ? { waveformPeaks: doc.waveformPeaks } : {}),
    ...(doc.localOnly !== undefined ? { localOnly: doc.localOnly } : {}),
    createdAt: doc.createdAt,
  };
}

function toPublicExportJob(doc: ExportJobDocument): ExportJob {
  return {
    id: doc.id,
    projectId: doc.projectId,
    settings: doc.settings,
    status: doc.status,
    progress: doc.progress,
    ...(doc.error !== undefined ? { error: doc.error } : {}),
    createdAt: doc.createdAt,
    ...(doc.completedAt !== undefined ? { completedAt: doc.completedAt } : {}),
  };
}

export const store = {
  // ---- Users ----
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.toLowerCase().trim();
    if (storageMode === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? { ...toPublicUser(doc), passwordHash: doc.passwordHash } : null;
    }
    const db = await ensureJsonDb();
    return db.users.find((u) => u.email === normalized) ?? null;
  },

  async findUserById(id: string): Promise<UserProfile | null> {
    if (storageMode === 'mongodb') {
      const doc = await UserModel.findOne({ id }).lean();
      return doc ? toPublicUser(doc) : null;
    }
    const db = await ensureJsonDb();
    const user = db.users.find((u) => u.id === id);
    return user ? toPublicUser(user) : null;
  },

  async createUser(user: StoredUser): Promise<UserProfile> {
    if (storageMode === 'mongodb') {
      await UserModel.create(user);
      return toPublicUser(user);
    }
    const db = await ensureJsonDb();
    db.users.push(user);
    await persistJsonDb();
    return toPublicUser(user);
  },

  async updateUser(
    id: string,
    patch: { name?: string; avatarUrl?: string }
  ): Promise<UserProfile | null> {
    if (storageMode === 'mongodb') {
      const doc = await UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return doc ? toPublicUser(doc) : null;
    }
    const db = await ensureJsonDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) return null;
    if (patch.name !== undefined) user.name = patch.name;
    if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
    await persistJsonDb();
    return toPublicUser(user);
  },

  // ---- Projects ----
  async listProjects(owner: OwnerScope): Promise<Project[]> {
    if (storageMode === 'mongodb') {
      const docs = await ProjectModel.find(buildMongoOwnerFilter(owner))
        .sort({ updatedAt: -1 })
        .lean();
      return docs.map(toPublicProject);
    }
    const db = await ensureJsonDb();
    return db.projects
      .filter((p) => matchesJsonOwner(p, owner))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(toPublicProject);
  },

  async findProjectById(id: string, owner: OwnerScope): Promise<Project | null> {
    if (storageMode === 'mongodb') {
      const doc = await ProjectModel.findOne({ id, ...buildMongoOwnerFilter(owner) }).lean();
      return doc ? toPublicProject(doc) : null;
    }
    const db = await ensureJsonDb();
    const project = db.projects.find((p) => p.id === id && matchesJsonOwner(p, owner));
    return project ? toPublicProject(project) : null;
  },

  async createProject(project: Project, owner: OwnerScope): Promise<Project> {
    const doc: ProjectDocument = {
      ...project,
      ...(owner.userId ? { userId: owner.userId } : { guestId: owner.guestId }),
    };
    if (storageMode === 'mongodb') {
      await ProjectModel.create(doc);
      return toPublicProject(doc);
    }
    const db = await ensureJsonDb();
    db.projects.push(doc);
    await persistJsonDb();
    return toPublicProject(doc);
  },

  async updateProject(
    id: string,
    owner: OwnerScope,
    patch: Partial<Omit<Project, 'id' | 'userId' | 'createdAt'>>
  ): Promise<Project | null> {
    if (storageMode === 'mongodb') {
      const doc = await ProjectModel.findOneAndUpdate(
        { id, ...buildMongoOwnerFilter(owner) },
        { $set: patch },
        { new: true }
      ).lean();
      return doc ? toPublicProject(doc) : null;
    }
    const db = await ensureJsonDb();
    const idx = db.projects.findIndex((p) => p.id === id && matchesJsonOwner(p, owner));
    if (idx === -1) return null;
    db.projects[idx] = { ...db.projects[idx], ...patch };
    await persistJsonDb();
    return toPublicProject(db.projects[idx]);
  },

  async deleteProject(id: string, owner: OwnerScope): Promise<boolean> {
    if (storageMode === 'mongodb') {
      const res = await ProjectModel.deleteOne({ id, ...buildMongoOwnerFilter(owner) });
      return res.deletedCount > 0;
    }
    const db = await ensureJsonDb();
    const before = db.projects.length;
    db.projects = db.projects.filter((p) => !(p.id === id && matchesJsonOwner(p, owner)));
    if (db.projects.length === before) return false;
    await persistJsonDb();
    return true;
  },

  // ---- Media ----
  async listMedia(owner: OwnerScope): Promise<MediaAsset[]> {
    if (storageMode === 'mongodb') {
      const docs = await MediaAssetModel.find(buildMongoOwnerFilter(owner))
        .sort({ createdAt: -1 })
        .lean();
      return docs.map(toPublicMedia);
    }
    const db = await ensureJsonDb();
    return db.media
      .filter((m) => matchesJsonOwner(m, owner))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicMedia);
  },

  async createMedia(
    asset: MediaAsset,
    owner: OwnerScope,
    storedFilename?: string
  ): Promise<MediaAsset> {
    const doc: StoredMediaAsset = {
      ...asset,
      ...(owner.userId ? { userId: owner.userId } : { guestId: owner.guestId }),
      ...(storedFilename ? { storedFilename } : {}),
    };
    if (storageMode === 'mongodb') {
      await MediaAssetModel.create(doc);
      return toPublicMedia(doc);
    }
    const db = await ensureJsonDb();
    db.media.push(doc);
    await persistJsonDb();
    return toPublicMedia(doc);
  },

  async deleteMedia(
    id: string,
    owner: OwnerScope
  ): Promise<{ deleted: boolean; storedFilename?: string }> {
    if (storageMode === 'mongodb') {
      const doc = await MediaAssetModel.findOneAndDelete({
        id,
        ...buildMongoOwnerFilter(owner),
      }).lean();
      if (!doc) return { deleted: false };
      return {
        deleted: true,
        storedFilename: doc.storedFilename ?? path.basename(doc.url),
      };
    }
    const db = await ensureJsonDb();
    const idx = db.media.findIndex((m) => m.id === id && matchesJsonOwner(m, owner));
    if (idx === -1) return { deleted: false };
    const [removed] = db.media.splice(idx, 1);
    await persistJsonDb();
    return {
      deleted: true,
      storedFilename: removed.storedFilename ?? path.basename(removed.url),
    };
  },

  // ---- Exports ----
  async listExports(owner: OwnerScope, projectId?: string): Promise<ExportJob[]> {
    if (storageMode === 'mongodb') {
      const filter: Record<string, unknown> = buildMongoOwnerFilter(owner);
      if (projectId) filter.projectId = projectId;
      const docs = await ExportJobModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(toPublicExportJob);
    }
    const db = await ensureJsonDb();
    return db.exports
      .filter((e) => matchesJsonOwner(e, owner) && (!projectId || e.projectId === projectId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicExportJob);
  },

  async createExport(job: ExportJob, owner: OwnerScope): Promise<ExportJob> {
    const doc: ExportJobDocument = {
      ...job,
      ...(owner.userId ? { userId: owner.userId } : { guestId: owner.guestId }),
    };
    if (storageMode === 'mongodb') {
      await ExportJobModel.create(doc);
      return toPublicExportJob(doc);
    }
    const db = await ensureJsonDb();
    db.exports.push(doc);
    await persistJsonDb();
    return toPublicExportJob(doc);
  },

  async updateExport(
    id: string,
    owner: OwnerScope,
    patch: Partial<Pick<ExportJob, 'status' | 'progress' | 'error' | 'completedAt'>>
  ): Promise<ExportJob | null> {
    if (storageMode === 'mongodb') {
      const doc = await ExportJobModel.findOneAndUpdate(
        { id, ...buildMongoOwnerFilter(owner) },
        { $set: patch },
        { new: true }
      ).lean();
      return doc ? toPublicExportJob(doc) : null;
    }
    const db = await ensureJsonDb();
    const idx = db.exports.findIndex((e) => e.id === id && matchesJsonOwner(e, owner));
    if (idx === -1) return null;
    db.exports[idx] = { ...db.exports[idx], ...patch };
    await persistJsonDb();
    return toPublicExportJob(db.exports[idx]);
  },
};
