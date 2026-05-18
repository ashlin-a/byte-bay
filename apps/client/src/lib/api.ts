import axios from 'axios';
import { z } from 'zod';

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 30_000,
});

async function request<T>(
  schema: z.ZodType<T>,
  method: string,
  path: string,
  body?: unknown,
  params?: Record<string, string | undefined>,
): Promise<T> {
  const filteredParams = params
    ? Object.fromEntries(
        Object.entries(params).filter(([, v]) => v !== undefined),
      )
    : undefined;

  try {
    const res = await apiClient.request<{ data: unknown }>({
      method,
      url: path,
      data: body,
      params: filteredParams,
    });
    return schema.parse(res.data.data);
  } catch (err) {
    if (axios.isAxiosError(err) && err.response) {
      const json = err.response.data ?? {};
      throw new ApiError(
        err.response.status,
        json.message ?? err.message,
        json.errors,
      );
    }
    throw err;
  }
}

const get = <T>(
  schema: z.ZodType<T>,
  path: string,
  params?: Record<string, string | undefined>,
) => request(schema, 'GET', path, undefined, params);

const post = <T>(schema: z.ZodType<T>, path: string, body: unknown) =>
  request(schema, 'POST', path, body);

const patch = <T>(schema: z.ZodType<T>, path: string, body: unknown) =>
  request(schema, 'PATCH', path, body);

const del = <T>(schema: z.ZodType<T>, path: string) =>
  request(schema, 'DELETE', path);

// ── Schemas & Types ────────────────────────────────────────────────────────

export const UserProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const FolderSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  name: z.string(),
  parentFolderId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  isTrashed: z.boolean(),
});
export type Folder = z.infer<typeof FolderSchema>;

export const FileRecordSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  folderId: z.string().nullable(),
  name: z.string(),
  mimeType: z.string().nullable(),
  sizeBytes: z.number().nullable(),
  currentVersionId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  isTrashed: z.boolean(),
  uploadStatus: z.string(),
});
export type FileRecord = z.infer<typeof FileRecordSchema>;

export const SharedLinkSchema = z.object({
  id: z.string(),
  fileId: z.string(),
  fileVersionId: z.string().nullable(),
  createdBy: z.string(),
  token: z.string(),
  accessLevel: z.literal('view'),
  expiresAt: z.string().nullable(),
  maxDownloads: z.number().nullable(),
  downloadCount: z.number(),
  isRevoked: z.boolean(),
  createdAt: z.string(),
});
export type SharedLink = z.infer<typeof SharedLinkSchema>;

export const AuditEventSchema = z.object({
  id: z.number(),
  userId: z.string().nullable(),
  action: z.string(),
  fileId: z.string().nullable(),
  fileVersionId: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.string(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const InitiateUploadResultSchema = z.object({
  file: FileRecordSchema,
  uploadUrl: z.string(),
});
export type InitiateUploadResult = z.infer<typeof InitiateUploadResultSchema>;

export const ResolvedSharedLinkSchema = z.object({
  link: SharedLinkSchema,
  file: FileRecordSchema,
});
export type ResolvedSharedLink = z.infer<typeof ResolvedSharedLinkSchema>;

// ── Auth ────────────────────────────────────────────────────────────────────

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
}

export const authApi = {
  signUp: (body: SignUpInput) =>
    post(z.object({ user: UserProfileSchema }), '/auth/sign-up', body),
};

// ── Folders ─────────────────────────────────────────────────────────────────

export interface CreateFolderInput {
  name: string;
  parentFolderId?: string;
}

export interface UpdateFolderInput {
  name?: string;
  parentFolderId?: string | null;
}

export const foldersApi = {
  list: (parentFolderId?: string) =>
    get(z.array(FolderSchema), '/folders', { parentFolderId }),
  listTrashed: () => get(z.array(FolderSchema), '/folders/trash'),
  create: (body: CreateFolderInput) => post(FolderSchema, '/folders', body),
  get: (id: string) => get(FolderSchema, `/folders/${id}`),
  update: (id: string, body: UpdateFolderInput) =>
    patch(FolderSchema, `/folders/${id}`, body),
  trash: (id: string) => del(FolderSchema, `/folders/${id}`),
};

// ── Files ────────────────────────────────────────────────────────────────────

export interface InitiateUploadInput {
  name: string;
  mimeType?: string;
  sizeBytes: number;
  folderId?: string;
}

export const filesApi = {
  list: (folderId?: string) =>
    get(z.array(FileRecordSchema), '/files', { folderId }),
  listTrashed: () => get(z.array(FileRecordSchema), '/files/trash'),
  initiateUpload: (body: InitiateUploadInput) =>
    post(InitiateUploadResultSchema, '/files', body),
  get: (id: string) => get(FileRecordSchema, `/files/${id}`),
  getDownloadUrl: (id: string) =>
    get(z.object({ url: z.string() }), `/files/${id}/download-url`),
  move: (id: string, folderId: string | null) =>
    patch(FileRecordSchema, `/files/${id}`, { folderId }),
  trash: (id: string) => del(FileRecordSchema, `/files/${id}`),
  finalizeUpload: (id: string) =>
    post(FileRecordSchema, `/files/${id}/finalize`, {}),
};

// ── Shared Links ──────────────────────────────────────────────────────────────

export interface CreateSharedLinkInput {
  fileId: string;
  fileVersionId?: string;
  accessLevel?: 'view';
  expiresAt?: string;
  maxDownloads?: number;
}

export const sharedLinksApi = {
  create: (body: CreateSharedLinkInput) =>
    post(SharedLinkSchema, '/shared-links', body),
  resolve: (token: string) =>
    get(ResolvedSharedLinkSchema, `/shared-links/${token}`),
  revoke: (id: string) => del(SharedLinkSchema, `/shared-links/${id}`),
};

// ── Audit Events ──────────────────────────────────────────────────────────────

export interface AuditEventParams {
  fileId?: string;
  action?: string;
  from?: string;
  to?: string;
  limit?: string;
  offset?: string;
}

export const auditApi = {
  list: (params?: AuditEventParams) =>
    get(
      z.array(AuditEventSchema),
      '/audit-events',
      params as Record<string, string | undefined>,
    ),
};

// ── Users ─────────────────────────────────────────────────────────────────────

export const usersApi = {
  getProfile: () => get(UserProfileSchema, '/users/me'),
  updateProfile: (body: { name?: string; image?: string }) =>
    patch(UserProfileSchema, '/users/me', body),
};

export { ApiError };
