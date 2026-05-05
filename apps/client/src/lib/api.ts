// Typed fetch helpers. Vite proxy routes /api/* → http://localhost:3000

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  params?: Record<string, string | undefined>,
): Promise<T> {
  let url = `/api${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined) as [
        string,
        string,
      ][],
    );
    if (qs.size) url += `?${qs}`;
  }
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, json.message ?? res.statusText, json.errors);
  }
  return json.data as T;
}

const get = <T>(path: string, params?: Record<string, string | undefined>) =>
  request<T>('GET', path, undefined, params);
const post = <T>(path: string, body: unknown) => request<T>('POST', path, body);
const patch = <T>(path: string, body: unknown) =>
  request<T>('PATCH', path, body);
const del = <T>(path: string) => request<T>('DELETE', path);

// ── Types ──────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  ownerId: string;
  name: string;
  parentFolderId: string | null;
  createdAt: string;
  updatedAt: string;
  isTrashed: boolean;
}

export interface FileRecord {
  id: string;
  ownerId: string;
  folderId: string | null;
  name: string;
  mimeType: string | null;
  sizeBytes: number | null;
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  isTrashed: boolean;
}

export interface SharedLink {
  id: string;
  fileId: string;
  fileVersionId: string | null;
  createdBy: string;
  token: string;
  accessLevel: 'view';
  expiresAt: string | null;
  maxDownloads: number | null;
  downloadCount: number;
  isRevoked: boolean;
  createdAt: string;
}

export interface AuditEvent {
  id: number;
  userId: string | null;
  action: string;
  fileId: string | null;
  fileVersionId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface InitiateUploadResult {
  file: FileRecord;
  uploadUrl: string;
}

// ── Auth ────────────────────────────────────────────────────────────────────

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
}

export const authApi = {
  signUp: (body: SignUpInput) =>
    post<{ user: UserProfile }>('/auth/sign-up', body),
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
    get<Folder[]>('/folders', { parentFolderId }),
  create: (body: CreateFolderInput) => post<Folder>('/folders', body),
  get: (id: string) => get<Folder>(`/folders/${id}`),
  update: (id: string, body: UpdateFolderInput) =>
    patch<Folder>(`/folders/${id}`, body),
  trash: (id: string) => del<Folder>(`/folders/${id}`),
};

// ── Files ────────────────────────────────────────────────────────────────────

export interface InitiateUploadInput {
  name: string;
  mimeType?: string;
  sizeBytes: number;
  folderId?: string;
}

export const filesApi = {
  list: (folderId?: string) => get<FileRecord[]>('/files', { folderId }),
  initiateUpload: (body: InitiateUploadInput) =>
    post<InitiateUploadResult>('/files', body),
  get: (id: string) => get<FileRecord>(`/files/${id}`),
  getDownloadUrl: (id: string) =>
    get<{ url: string }>(`/files/${id}/download-url`),
  move: (id: string, folderId: string | null) =>
    patch<FileRecord>(`/files/${id}`, { folderId }),
  trash: (id: string) => del<FileRecord>(`/files/${id}`),
};

// ── Shared Links ──────────────────────────────────────────────────────────────

export interface CreateSharedLinkInput {
  fileId: string;
  fileVersionId?: string;
  accessLevel?: 'view';
  expiresAt?: string;
  maxDownloads?: number;
}

export interface ResolvedSharedLink {
  link: SharedLink;
  file: FileRecord;
}

export const sharedLinksApi = {
  create: (body: CreateSharedLinkInput) =>
    post<SharedLink>('/shared-links', body),
  resolve: (token: string) => get<ResolvedSharedLink>(`/shared-links/${token}`),
  revoke: (id: string) => del<SharedLink>(`/shared-links/${id}`),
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
    get<AuditEvent[]>(
      '/audit-events',
      params as Record<string, string | undefined>,
    ),
};

// ── Users ─────────────────────────────────────────────────────────────────────

export const usersApi = {
  getProfile: () => get<UserProfile>('/users/me'),
  updateProfile: (body: { name?: string; image?: string }) =>
    patch<UserProfile>('/users/me', body),
};

export { ApiError };
