# EditFlow — API Documentation

Base URL: `http://localhost:4000/api`

## Authentication
- `POST /auth/register` — Register a new user (`name`, `email`, `password`). Returns `{ user, token }`.
- `POST /auth/login` — Authenticate user (`email`, `password`). Returns `{ user, token }`.
- `POST /auth/logout` — Logout session.
- `GET /auth/me` — Get current authenticated user profile (Bearer token).
- `PATCH /auth/me` — Update user profile (`name`, `avatarUrl`).

## Projects
- `GET /projects` — List user's projects.
- `POST /projects` — Create new project (`title`, `resolution`, `fps`, `templateId`).
- `GET /projects/:id` — Get full project including `timeline`.
- `PUT /projects/:id` — Save/update project & timeline state.
- `DELETE /projects/:id` — Delete project.

## Media
- `GET /media` — List uploaded media assets.
- `POST /media/upload` — Multipart upload (`file`) with MIME & size validation.
- `DELETE /media/:id` — Delete media asset.

## Templates
- `GET /templates` — List built-in starter templates.

## Export Jobs
- `GET /exports` — List export history.
- `POST /exports` — Record/create export job.
- `PATCH /exports/:id` — Update export job status/progress.
