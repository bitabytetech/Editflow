# EditFlow — Database Schema

## Collections (MongoDB / Mongoose with Local JSON Fallback)

### `users`
- `_id`: ObjectId / string
- `name`: string
- `email`: string (unique, lowercase)
- `passwordHash`: string (bcrypt)
- `avatarUrl`: string (optional)
- `createdAt`, `updatedAt`: Date

### `projects`
- `_id`: ObjectId / string
- `userId`: string (indexed)
- `title`: string
- `description`: string
- `thumbnailUrl`: string
- `resolution`: `{ width: number, height: number }`
- `fps`: number
- `timeline`: `TimelineState` (tracks, clips, durationSec, markers)
- `createdAt`, `updatedAt`: Date

### `media_assets`
- `_id`: ObjectId / string
- `userId`: string
- `projectId`: string (optional)
- `name`: string
- `type`: `'video' | 'audio' | 'image'`
- `mimeType`: string
- `size`: number
- `durationSec`: number
- `width`, `height`: number
- `storagePath`: string
- `url`: string
- `thumbnailUrl`: string
- `createdAt`: Date

### `export_jobs`
- `_id`: ObjectId / string
- `userId`: string
- `projectId`: string
- `settings`: `ExportSettings`
- `status`: `'queued' | 'processing' | 'completed' | 'failed'`
- `progress`: number (0-100)
- `error`: string (optional)
- `createdAt`, `completedAt`: Date
