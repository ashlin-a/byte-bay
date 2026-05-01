import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import {
  GenericContainer,
  Wait,
  type StartedTestContainer,
} from 'testcontainers';
import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import type { Application } from 'express';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface TestContext {
  app: Application;
  sql: ReturnType<typeof postgres>;
  pgContainer: StartedPostgreSqlContainer;
  minioContainer: StartedTestContainer;
}

let setupPromise: Promise<TestContext> | null = null;

async function bootstrap(): Promise<TestContext> {
  // Start Postgres and MinIO in parallel.
  // On macOS Docker Desktop, log-based wait strategies are broken in Bun (Docker socket
  // log streaming hangs). Use Wait.forHealthCheck() for both — it polls Docker's health
  // status API instead of streaming logs.
  const [pgContainer, minioContainer] = await Promise.all([
    new PostgreSqlContainer('postgres:17-alpine')
      .withDatabase('bytebay_test')
      .withUsername('test')
      .withPassword('test')
      // @testcontainers/postgresql injects a pg_isready healthcheck internally;
      // override the default log-based wait with forHealthCheck() so Bun doesn't hang.
      .withWaitStrategy(Wait.forHealthCheck())
      .start(),
    new GenericContainer('minio/minio:latest')
      .withEnvironment({
        MINIO_ROOT_USER: 'minioadmin',
        MINIO_ROOT_PASSWORD: 'minioadmin123',
      })
      .withCommand(['server', '/data'])
      .withExposedPorts(9000)
      // Inject a curl-based healthcheck (curl is in minio/minio image; wget is not).
      // Interval/timeout/startPeriod are in milliseconds — testcontainers converts to ns.
      .withHealthCheck({
        test: ['CMD', 'curl', '-f', 'http://localhost:9000/minio/health/live'],
        interval: 2000,
        timeout: 3000,
        retries: 15,
        startPeriod: 2000,
      })
      .withWaitStrategy(Wait.forHealthCheck())
      .start(),
  ]);

  const minioPort = minioContainer.getMappedPort(9000);

  // Set env vars before importing app — database.ts and auth.ts read these at module load time.
  process.env.NODE_ENV = 'test';
  // Append ?sslmode=disable: testcontainers postgres has no TLS, and postgres.js would hang
  // during SSL negotiation without this.
  const dbUrl = pgContainer.getConnectionUri() + '?sslmode=disable';
  process.env.DATABASE_URL = dbUrl;
  process.env.BETTER_AUTH_SECRET =
    'test-secret-must-be-32-chars-minimum-here!!';
  process.env.BETTER_AUTH_URL = 'http://localhost:3000';
  process.env.AWS_REGION = 'us-east-1';
  process.env.AWS_ACCESS_KEY_ID = 'minioadmin';
  process.env.AWS_SECRET_ACCESS_KEY = 'minioadmin123';
  process.env.S3_BUCKET = 'test-bucket';
  process.env.AWS_ENDPOINT_URL = `http://localhost:${minioPort}`;
  process.env.AWS_PRESIGN_ENDPOINT_URL = `http://localhost:${minioPort}`;

  // Run migrations via postgres.js directly (drizzle-kit migrate is unreliable per CLAUDE.md).
  // onnotice: ignore — TRUNCATE CASCADE emits NOTICE messages that are harmless noise in tests.
  const sql = postgres(dbUrl, { ssl: false, onnotice: () => {} });
  const migrationsDir = join(__dirname, '../../drizzle');
  const migrationFiles = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of migrationFiles) {
    const content = readFileSync(join(migrationsDir, file), 'utf8');
    // Drizzle uses '--> statement-breakpoint' as the separator between SQL statements
    const statements = content
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const stmt of statements) {
      await sql.unsafe(stmt);
    }
  }

  // Create MinIO test bucket
  const s3Admin = new S3Client({
    region: 'us-east-1',
    credentials: {
      accessKeyId: 'minioadmin',
      secretAccessKey: 'minioadmin123',
    },
    endpoint: `http://localhost:${minioPort}`,
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED' as const,
    responseChecksumValidation: 'WHEN_REQUIRED' as const,
  });
  await s3Admin.send(new CreateBucketCommand({ Bucket: 'test-bucket' }));
  s3Admin.destroy();

  // Import app after env vars are set — this triggers database.ts / auth.ts initialization
  const { default: app } = await import('../app.js');

  return { app, sql, pgContainer, minioContainer };
}

// Singleton — Bun shares the module registry across test files in a single run.
// Both test files import from here and get the same bootstrap promise.
export function getTestContext(): Promise<TestContext> {
  if (!setupPromise) setupPromise = bootstrap();
  return setupPromise;
}

// Truncate all tables — use in auth test beforeEach (full isolation)
export async function truncateAll(
  sql: ReturnType<typeof postgres>,
): Promise<void> {
  await sql.unsafe(
    'TRUNCATE "user","users",files,file_versions,folders,shared_links,audit_events CASCADE',
  );
}

// Truncate only file-related tables — use in files test beforeEach (preserves auth session)
export async function truncateFiles(
  sql: ReturnType<typeof postgres>,
): Promise<void> {
  await sql.unsafe(
    'TRUNCATE files,file_versions,folders,shared_links,audit_events CASCADE',
  );
}
