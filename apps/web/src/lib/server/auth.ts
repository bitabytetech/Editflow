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
const OTP_TTL_MS = 15 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const DEV_USERS_FILE = path.join(os.tmpdir(), 'bitabyte-studio-dev-users.json');

export interface StoredUserRecord extends UserProfile {
  passwordHash: string;
  emailVerified?: boolean;
  verificationCodeHash?: string;
  verificationCodeExpiresAt?: string;
  verificationSentAt?: string;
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
    emailVerified: { type: Boolean, default: false },
    verificationCodeHash: { type: String },
    verificationCodeExpiresAt: { type: String },
    verificationSentAt: { type: String },
    createdAt: { type: String, required: true },
  },
  {
    versionKey: false,
  }
);

function getUserModel(): mongoose.Model<StoredUserRecord> {
  const existing = mongoose.models.User as mongoose.Model<StoredUserRecord> | undefined;
  if (existing) {
    return existing;
  }
  return mongoose.model<StoredUserRecord>('User', UserSchema);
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

function hashOtpCode(email: string, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`${email.trim().toLowerCase()}:${code.trim()}:${getJwtSecret()}`)
    .digest('hex');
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

export async function findUserById(id: string): Promise<StoredUserRecord | null> {
  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    const doc = await getUserModel().findOne({ id }).lean();
    return doc ? (doc as StoredUserRecord) : null;
  }
  const users = await readDevUsers();
  return users.find((u) => u.id === id) ?? null;
}

export async function createOrUpdatePendingUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<StoredUserRecord> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const mode = await connectAuthDatabase();
  const existing = await findUserByEmail(normalizedEmail);

  if (existing && existing.emailVerified) {
    throw new Error('ALREADY_VERIFIED');
  }

  if (existing) {
    const patch = { name: input.name.trim(), passwordHash, emailVerified: false };
    if (mode === 'mongodb') {
      const updated = await getUserModel()
        .findOneAndUpdate({ email: normalizedEmail }, { $set: patch }, { new: true })
        .lean();
      return updated as StoredUserRecord;
    }
    const users = await readDevUsers();
    const idx = users.findIndex((u) => u.email.toLowerCase() === normalizedEmail);
    users[idx] = { ...users[idx], ...patch };
    await writeDevUsers(users);
    return users[idx];
  }

  const record: StoredUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    emailVerified: false,
    createdAt: new Date().toISOString(),
  };

  if (mode === 'mongodb') {
    await getUserModel().create(record);
    return record;
  }

  const users = await readDevUsers();
  users.push(record);
  await writeDevUsers(users);
  return record;
}

export async function issueVerificationCode(email: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const code = String(crypto.randomInt(100000, 1000000));
  const patch = {
    verificationCodeHash: hashOtpCode(normalizedEmail, code),
    verificationCodeExpiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
    verificationSentAt: new Date().toISOString(),
  };

  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    await getUserModel().updateOne({ email: normalizedEmail }, { $set: patch });
    return code;
  }

  const users = await readDevUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === normalizedEmail);
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...patch };
    await writeDevUsers(users);
  }
  return code;
}

export type VerifyOtpResult =
  | { ok: true; user: UserProfile }
  | { ok: false; reason: 'not_found' | 'invalid' | 'expired' };

export async function verifyEmailCode(email: string, code: string): Promise<VerifyOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const stored = await findUserByEmail(normalizedEmail);
  if (!stored) {
    return { ok: false, reason: 'not_found' };
  }

  if (
    !stored.verificationCodeHash ||
    !stored.verificationCodeExpiresAt ||
    Date.now() > Date.parse(stored.verificationCodeExpiresAt)
  ) {
    return { ok: false, reason: 'expired' };
  }

  const expected = Buffer.from(stored.verificationCodeHash, 'hex');
  const provided = Buffer.from(hashOtpCode(normalizedEmail, code), 'hex');
  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
    return { ok: false, reason: 'invalid' };
  }

  const mode = await connectAuthDatabase();
  if (mode === 'mongodb') {
    const updated = await getUserModel()
      .findOneAndUpdate(
        { email: normalizedEmail },
        {
          $set: { emailVerified: true },
          $unset: {
            verificationCodeHash: '',
            verificationCodeExpiresAt: '',
            verificationSentAt: '',
          },
        },
        { new: true }
      )
      .lean();
    return { ok: true, user: toPublicUser(updated as StoredUserRecord) };
  }

  const users = await readDevUsers();
  const idx = users.findIndex((u) => u.email.toLowerCase() === normalizedEmail);
  users[idx] = {
    ...users[idx],
    emailVerified: true,
    verificationCodeHash: undefined,
    verificationCodeExpiresAt: undefined,
    verificationSentAt: undefined,
  };
  await writeDevUsers(users);
  return { ok: true, user: toPublicUser(users[idx]) };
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
