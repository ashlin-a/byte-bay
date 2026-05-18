import { PutBucketCorsCommand, S3Client } from '@aws-sdk/client-s3';

const baseConfig = {
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED' as const,
  responseChecksumValidation: 'WHEN_REQUIRED' as const,
};

// Internal client — used for non-presigned ops (e.g. delete, head)
export const s3 = new S3Client({
  ...baseConfig,
  ...(process.env.AWS_ENDPOINT_URL && {
    endpoint: process.env.AWS_ENDPOINT_URL,
    forcePathStyle: true,
  }),
});

// Presign client — uses public-facing endpoint so signed URLs resolve from outside Docker
export const s3Presign = new S3Client({
  ...baseConfig,
  ...(process.env.AWS_PRESIGN_ENDPOINT_URL && {
    endpoint: process.env.AWS_PRESIGN_ENDPOINT_URL,
    forcePathStyle: true,
  }),
});

export const S3_BUCKET = process.env.S3_BUCKET!;

export async function initializeBucketCors(): Promise<void> {
  try {
    await s3.send(
      new PutBucketCorsCommand({
        Bucket: S3_BUCKET,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: process.env.CORS_ORIGIN?.split(',') ?? [
                'http://localhost:5173',
              ],
              AllowedMethods: ['GET', 'PUT', 'HEAD'],
              AllowedHeaders: [
                'content-type',
                'content-length',
                'x-amz-checksum-sha256',
              ],
              ExposeHeaders: ['ETag'],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
  } catch (err) {
    console.error(
      '[s3] CORS setup failed — browser uploads will be blocked. Ensure the bucket exists and restart the API.',
      err,
    );
  }
}
