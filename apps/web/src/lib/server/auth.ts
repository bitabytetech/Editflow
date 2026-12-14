import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose, { Schema } from 'mongoose';
import { NextResponse } from 'next/server';
import type { UserProfile } from '@editflow/shared-types';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;
const JWT_EXPIRES_IN = '7d';
const DEV_USERS_FILE = path.join(os.tmpdir(), 'bitabyte-studio-dev-users.json');

export interface StoredUserRecord extends UserProfile {
  passwordHash: string;
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __bitabyteMongooseCache: MongooseCache | undefined;
  var __bitabyteDevJwtSecret: string | undefined;
}

export class ServerConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServerConfigError';
  }
}

const UserSchema = new Schema<StoredUserRecord>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    avatarUrl: { type: String },
    createdAt: { type: String, required: true },
  },
  {
    versionKey: false,
  }
);

function getUserModel(): mongoose.Model<StoredUserRecord> {
  return (
    (mongoose.models.User as mongoose.Model<StoredUserRecord>) ||
    mongoose.model<StoredUserRecord>('User', UserSchema)
  );
}

export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new ServerConfigError(
      'Server authentication is not configured: JWT_SECRET environment variable is missing.'
    );
  }
  if (!globalThis.__bitabyteDevJwtSecret) {
    globalThis.__bitabyteDevJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__bitabyteDevJwtSecret;
}

export async function connectAuthDatabase(): Promise<'mongodb' | 'local-dev'> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new ServerConfigError(
        'Authentication database is not configured: MONGODB_URI environment variable is missing.'
      );
    }
    return 'local-dev';
  }

  const cache = (globalThis.__bitabyteMongooseCache ??= { conn: null, promise: null });
  if (cache.conn && mongoose.connection.readyState === 1) {
    return 'mongodb';
  }

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
  }

  try {
    cache.conn = await cache.promise;
    return 'mongodb';
  } catch (err) {
    cache.promise = null;
    throw err;
  }
}

async function readDevUsers(): Promise<StoredUserRecord[]> {
  try {
    const raw = await fs.readFile(DEV_USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUserRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeDevUsers(users: StoredUserRecord[]): Promise<void> {
  await fs.writeFile(DEV_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

export function toPublicUser(record: StoredUserRecord): UserProfile {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    ...(record.avatarUrl !== undefined ? { avatarUrl: record.avatarUrl } : {}),
    createdAt: record.createdAt,
  };
}

export async function findUserByEmail(email: string): Promise<StoredUserRecord | null> {
  const normalized = email.trim().toLowerCase();
  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    const doc = await getUserModel().findOne({ email: normalized }).lean();
    return doc ? (doc as StoredUserRecord) : null;
  }
  const users = await readDevUsers();
  return users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findUserById(id: string): Promise<UserProfile | null> {
  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    const doc = await getUserModel().findOne({ id }).lean();
    return doc ? toPublicUser(doc as StoredUserRecord) : null;
  }
  const users = await readDevUsers();
  const match = users.find((u) => u.id === id);
  return match ? toPublicUser(match) : null;
}

export async function createUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<UserProfile> {
  const record: StoredUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
    createdAt: new Date().toISOString(),
  };

  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    await getUserModel().create(record);
    return toPublicUser(record);
  }

  const users = await readDevUsers();
  users.push(record);
  await writeDevUsers(users);
  return toPublicUser(record);
}

export async function updateUserProfile(
  userId: string,
  patch: { name?: string; avatarUrl?: string }
): Promise<UserProfile | null> {
  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    const updated = await getUserModel()
      .findOneAndUpdate({ id: userId }, { $set: patch }, { new: true })
      .lean();
    return updated ? toPublicUser(updated as StoredUserRecord) : null;
  }

  const users = await readDevUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return null;
  users[idx] = { ...users[idx], ...patch };
  await writeDevUsers(users);
  return toPublicUser(users[idx]);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

export function verifyAuthToken(token: string): string | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (typeof decoded === 'object' && decoded !== null && typeof decoded.sub === 'string') {
      return decoded.sub;
    }
    return null;
  } catch {
    return null;
  }
}

export function getBearerUserId(req: Request): string | null {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  return verifyAuthToken(token);
}

export function handleAuthRouteError(context: string, err: unknown): NextResponse {
  if (err instanceof ServerConfigError) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }
  console.error(`[auth] ${context} error:`, err);
  return NextResponse.json({ error: `Failed to ${context}` }, { status: 500 });
}
