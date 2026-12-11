import fs from 'node:fs';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { CORS_ORIGINS, MAX_UPLOAD_BYTES, PORT, UPLOAD_DIR } from './config.js';
import { connectDatabase, getStorageMode } from './db/store.js';
import authRouter from './routes/auth.js';
import exportsRouter from './routes/exports.js';
import mediaRouter, { InvalidMediaTypeError } from './routes/media.js';
import projectsRouter from './routes/projects.js';
import templatesRouter from './routes/templates.js';

export function createApp(): express.Express {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: CORS_ORIGINS.length === 1 && CORS_ORIGINS[0] === '*' ? true : CORS_ORIGINS,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      next();
    },
    express.static(UPLOAD_DIR)
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      storage: getStorageMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/media', mediaRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/exports', exportsRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof InvalidMediaTypeError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: `File exceeds maximum allowed size of ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))}MB`,
        });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('[api] unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

async function startServer(): Promise<void> {
  const mode = await connectDatabase();
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[api] EditFlow API listening on http://localhost:${PORT} (storage: ${mode})`);
  });
}

if (!process.env.VITEST) {
  startServer().catch((err) => {
    console.error('[api] Failed to start server:', err);
    process.exit(1);
  });
}
