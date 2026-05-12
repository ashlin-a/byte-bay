import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './config/auth.js';
import { errorHandler } from './middlewares/error-handler.js';
import authRouter from './modules/auth/auth.routes.js';
import usersRouter from './modules/users/users.routes.js';
import foldersRouter from './modules/folders/folders.routes.js';
import filesRouter from './modules/files/files.routes.js';
import fileVersionsRouter from './modules/file-versions/file-versions.routes.js';
import sharedLinksRouter from './modules/shared-links/shared-links.routes.js';
import auditEventsRouter from './modules/audit-events/audit-events.routes.js';

const app: Application = express();

// Health check — before all other middleware so it's always reachable
app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

// Trust first proxy (nginx in Docker) so rate limiter reads real client IP
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
      },
    },
  }),
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') ?? 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
if (process.env.NODE_ENV !== 'test') {
  // Tight limit on auth endpoints to slow brute-force and sign-up spam
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 20,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
  );
}

// Custom auth routes first — must precede toNodeHandler so these paths
// aren't swallowed by the Better Auth wildcard. Each route adds express.json()
// inline since global body parsing comes after toNodeHandler.
app.use('/api/auth', authRouter);

// Better Auth wildcard — handles sign-in, sign-out, token, jwks, etc.
// Must come before global express.json() so it can read the raw body.
app.all('/api/auth/{*any}', toNodeHandler(auth));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use('/api/users', usersRouter);
app.use('/api/folders', foldersRouter);
app.use('/api/files', filesRouter);
app.use('/api/files', fileVersionsRouter);
app.use('/api/shared-links', sharedLinksRouter);
app.use('/api/audit-events', auditEventsRouter);

app.use(errorHandler);

export default app;
