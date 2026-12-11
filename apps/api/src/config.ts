import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Root directory of apps/api regardless of whether running from src/ or dist/. */
export const API_ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(API_ROOT, 'data');
export const DB_FILE_PATH = path.join(DATA_DIR, 'db.json');
export const UPLOAD_DIR = path.join(API_ROOT, 'uploads');

export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB

export const PORT = Number(process.env.PORT) || 4000;
export const MONGODB_URI = process.env.MONGODB_URI?.trim() || '';

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  // Ephemeral random dev fallback per process if no JWT_SECRET is configured
  console.warn(
    '[auth] JWT_SECRET not set; using an ephemeral dev secret for this process.'
  );
  return crypto.randomBytes(32).toString('hex');
}

export const JWT_SECRET = resolveJwtSecret();
export const JWT_EXPIRES_IN = '7d';

export const CORS_ORIGINS = (
  process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
