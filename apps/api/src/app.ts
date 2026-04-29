import express, { Application } from 'express';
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

// Custom auth routes first — must precede toNodeHandler so these paths
// aren't swallowed by the Better Auth wildcard. Each route adds express.json()
// inline since global body parsing comes after toNodeHandler.
app.use('/api/auth', authRouter);

// Better Auth wildcard — handles sign-in, sign-out, token, jwks, etc.
// Must come before global express.json() so it can read the raw body.
app.all('/api/auth/{*any}', toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api/users', usersRouter);
app.use('/api/folders', foldersRouter);
app.use('/api/files', filesRouter);
app.use('/api/files', fileVersionsRouter);
app.use('/api/shared-links', sharedLinksRouter);
app.use('/api/audit-events', auditEventsRouter);

app.use(errorHandler);

export default app;
