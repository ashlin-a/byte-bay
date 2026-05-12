import { z } from 'zod';
import app from './app.js';
import { initializeBucketCors } from './config/s3.js';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  AWS_REGION: z.string().min(1),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
});

const envParsed = envSchema.safeParse(process.env);
if (!envParsed.success) {
  console.error('[startup] Missing or invalid environment variables:');
  for (const issue of envParsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const port = parseInt(process.env.PORT ?? '3000', 10);

await initializeBucketCors();

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
