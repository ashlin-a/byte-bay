import { mock } from 'bun:test';

// --- DB: select chain --------------------------------------------------------
export const mockDbWhere = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
export const mockDbFrom = mock(() => ({ where: mockDbWhere }));
export const mockDbSelect = mock(() => ({ from: mockDbFrom }));

// --- DB: update chain --------------------------------------------------------
export const mockDbUpdateReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
export const mockDbUpdateWhere = mock(() => ({
  returning: mockDbUpdateReturning,
}));
export const mockDbUpdateSet = mock(() => ({ where: mockDbUpdateWhere }));
export const mockDbUpdate = mock(() => ({ set: mockDbUpdateSet }));

// --- DB: transaction ---------------------------------------------------------
export const mockTxReturning = mock<() => Promise<unknown[]>>(() =>
  Promise.resolve([]),
);
export const mockTxValues = mock(() => ({ returning: mockTxReturning }));
export const mockTxInsert = mock(() => ({ values: mockTxValues }));
export const mockTxUpdateWhere = mock(() => Promise.resolve());
export const mockTxUpdateSet = mock(() => ({ where: mockTxUpdateWhere }));
export const mockTxUpdate = mock(() => ({ set: mockTxUpdateSet }));
export const mockTx = { insert: mockTxInsert, update: mockTxUpdate };
export const mockTransaction = mock(
  async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx),
);

mock.module('../config/database.js', () => ({
  db: {
    select: mockDbSelect,
    update: mockDbUpdate,
    transaction: mockTransaction,
  },
}));

// --- Auth --------------------------------------------------------------------
export const mockGetSession = mock<() => Promise<unknown>>(async () => null);
export const mockSignUpEmail = mock<() => Promise<unknown>>(async () => ({
  token: 'test-token',
  user: {
    id: 'user-1',
    email: 'new@example.com',
    name: 'Test User',
    emailVerified: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
}));

mock.module('../config/auth.js', () => ({
  auth: {
    api: { getSession: mockGetSession, signUpEmail: mockSignUpEmail },
    handler: async () => new Response('', { status: 404 }),
  },
}));

// --- AWS S3 ------------------------------------------------------------------
mock.module('@aws-sdk/client-s3', () => ({
  PutObjectCommand: function (
    this: Record<string, unknown>,
    input: Record<string, unknown>,
  ) {
    Object.assign(this, input);
  },
  GetObjectCommand: function (
    this: Record<string, unknown>,
    input: Record<string, unknown>,
  ) {
    Object.assign(this, input);
  },
}));

export const mockGetSignedUrl = mock(
  async () => 'https://presigned.example.com/upload',
);
mock.module('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: mockGetSignedUrl,
}));

mock.module('../config/s3.js', () => ({
  s3Presign: {},
  S3_BUCKET: 'test-bucket',
}));

// --- App (imported after all mocks are registered) ---------------------------
export const app = (await import('../app.js')).default;
