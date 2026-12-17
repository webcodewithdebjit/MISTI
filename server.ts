import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  validateRegistrationInput,
  validateMediaUpload,
  sanitizeText,
} from './src/utils/validation.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Trust reverse proxy headers in Cloud Run / AI Studio
app.set('trust proxy', 1);

// Secure HTTP headers (iframe-friendly for AI Studio preview while hardening MIME/referrer/XSS)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Strict Origin/CORS check on /api/*
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host && !originHost.includes('localhost')) {
        res.status(403).json({ error: 'Forbidden origin' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid origin header' });
      return;
    }
  }
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '1mb' }));

// Sliding-window in-memory rate limiter for API routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_BUCKETS = 10_000;

function pruneExpiredRateBuckets(now: number = Date.now()) {
  for (const [key, bucket] of rateBuckets.entries()) {
    if (bucket.resetAt <= now) {
      rateBuckets.delete(key);
    }
  }
}

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      pruneExpiredRateBuckets(now);
    }
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// Ephemeral story index for server-side scheduled 24-hour cleanup
interface ScheduledStoryRecord {
  id: string;
  expiresAt: number;
}
const trackedStories = new Map<string, ScheduledStoryRecord>();
let lastCleanupCount = 0;
let lastCleanupAt = new Date().toISOString();

function purgeExpiredTrackedStories() {
  const now = Date.now();
  pruneExpiredRateBuckets(now);
  let removed = 0;
  for (const [id, record] of trackedStories.entries()) {
    if (record.expiresAt <= now) {
      trackedStories.delete(id);
      removed += 1;
    }
  }
  lastCleanupCount = removed;
  lastCleanupAt = new Date().toISOString();
  return removed;
}

// Scheduled 24-hour story cleanup job (runs every 15 minutes)
const cleanupTimer = setInterval(purgeExpiredTrackedStories, 15 * 60 * 1000);
cleanupTimer.unref();

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'misti-platform',
    lastStoryCleanupAt: lastCleanupAt,
    purgedCount: lastCleanupCount,
  });
});

// Server-side registration & age eligibility validation
app.post('/api/auth/validate-registration', rateLimit(20, 60_000), (req: Request, res: Response) => {
  const body = req.body ?? {};
  const result = validateRegistrationInput({
    fullName: typeof body.fullName === 'string' ? sanitizeText(body.fullName, 60) : '',
    username: typeof body.username === 'string' ? body.username : '',
    email: typeof body.email === 'string' ? body.email : '',
    password: typeof body.password === 'string' ? body.password : '',
    dob: typeof body.dob === 'string' ? body.dob : '',
    termsAccepted: Boolean(body.termsAccepted),
  });

  if (!result.valid) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

// Server-side upload validation
app.post('/api/uploads/validate', rateLimit(30, 60_000), (req: Request, res: Response) => {
  const body = req.body ?? {};
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
  const sizeBytes = typeof body.sizeBytes === 'number' ? body.sizeBytes : 0;
  const check = validateMediaUpload({ mimeType, sizeBytes });
  if (!check.valid) {
    res.status(400).json(check);
    return;
  }
  res.json(check);
});

// Track newly published stories & run scheduled cleanup on demand
app.post('/api/stories/register', rateLimit(30, 60_000), (req: Request, res: Response) => {
  const { id, expiresAt } = req.body ?? {};
  if (typeof id !== 'string' || !id || typeof expiresAt !== 'number') {
    res.status(400).json({ error: 'Invalid story schedule payload.' });
    return;
  }
  trackedStories.set(id, { id, expiresAt });
  res.json({ registered: true, id, expiresAt });
});

app.post('/api/stories/cleanup', rateLimit(10, 60_000), (_req: Request, res: Response) => {
  const purged = purgeExpiredTrackedStories();
  res.json({ purged, cleanedAt: lastCleanupAt });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MISTI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
