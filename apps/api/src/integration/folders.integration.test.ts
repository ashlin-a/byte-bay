import { beforeEach, describe, expect, it } from 'bun:test';
import request from 'supertest';
import type { Application } from 'express';
import type postgres from 'postgres';
import { getTestContext, truncateAll } from './setup.js';

let app: Application;
let sql: ReturnType<typeof postgres>;
let sessionCookie = '';

const TEST_USER = {
  name: 'Folder Test',
  email: 'foldertest@example.com',
  password: 'password123',
};

const UNKNOWN_UUID = '00000000-0000-0000-0000-000000000000';

const ctx = await getTestContext();
app = ctx.app;
sql = ctx.sql;

beforeEach(async () => {
  await truncateAll(sql);

  await request(app).post('/api/auth/sign-up').send(TEST_USER);

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .set('Origin', 'http://localhost:3000')
    .send({ email: TEST_USER.email, password: TEST_USER.password });

  const raw = (signIn.headers['set-cookie'] as string[] | undefined)?.[0];
  sessionCookie = raw?.split(';')[0] ?? '';
});

// --- Helper ------------------------------------------------------------------

async function createFolder(
  name: string,
  parentFolderId?: string,
): Promise<{ id: string; name: string; parentFolderId: string | null }> {
  const res = await request(app)
    .post('/api/folders')
    .set('Cookie', sessionCookie)
    .send(parentFolderId ? { name, parentFolderId } : { name });
  return res.body.data as {
    id: string;
    name: string;
    parentFolderId: string | null;
  };
}

// --- POST /api/folders -------------------------------------------------------

describe('POST /api/folders', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).post('/api/folders').send({ name: 'Work' });
    expect(res.status).toBe(401);
  });

  it('400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/folders')
      .set('Cookie', sessionCookie)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 when name is empty string', async () => {
    const res = await request(app)
      .post('/api/folders')
      .set('Cookie', sessionCookie)
      .send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('201 creates folder and verifies in DB', async () => {
    const res = await request(app)
      .post('/api/folders')
      .set('Cookie', sessionCookie)
      .send({ name: 'Documents' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Documents');
    expect(res.body.data.parentFolderId).toBeNull();

    const rows =
      await sql`SELECT * FROM folders WHERE id = ${res.body.data.id}`;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.name).toBe('Documents');
    expect(rows[0]!.is_trashed).toBe(false);
  });

  it('201 creates nested folder with parentFolderId', async () => {
    const parent = await createFolder('Projects');

    const res = await request(app)
      .post('/api/folders')
      .set('Cookie', sessionCookie)
      .send({ name: 'API', parentFolderId: parent.id });

    expect(res.status).toBe(201);
    expect(res.body.data.parentFolderId).toBe(parent.id);
  });
});

// --- GET /api/folders --------------------------------------------------------

describe('GET /api/folders', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get('/api/folders');
    expect(res.status).toBe(401);
  });

  it('200 with empty array when no folders', async () => {
    const res = await request(app)
      .get('/api/folders')
      .set('Cookie', sessionCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('200 returns created folders', async () => {
    await createFolder('Work');
    await createFolder('Personal');

    const res = await request(app)
      .get('/api/folders')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    const names = (res.body.data as Array<{ name: string }>)
      .map((f) => f.name)
      .sort();
    expect(names).toEqual(['Personal', 'Work']);
  });

  it('200 filters by parentFolderId', async () => {
    const parent = await createFolder('Root');
    await createFolder('Child', parent.id);
    await createFolder('Other');

    const res = await request(app)
      .get(`/api/folders?parentFolderId=${parent.id}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Child');
  });

  it('200 excludes trashed folders', async () => {
    const folder = await createFolder('ToTrash');
    await request(app)
      .delete(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie);

    const res = await request(app)
      .get('/api/folders')
      .set('Cookie', sessionCookie);

    expect(res.body.data).toHaveLength(0);
  });
});

// --- GET /api/folders/trash --------------------------------------------------

describe('GET /api/folders/trash', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get('/api/folders/trash');
    expect(res.status).toBe(401);
  });

  it('200 with empty array when nothing trashed', async () => {
    const res = await request(app)
      .get('/api/folders/trash')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  it('200 returns only trashed folders', async () => {
    const keep = await createFolder('Keep');
    const gone = await createFolder('Gone');

    await request(app)
      .delete(`/api/folders/${gone.id}`)
      .set('Cookie', sessionCookie);

    const res = await request(app)
      .get('/api/folders/trash')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe(gone.id);
    expect(res.body.data[0].isTrashed).toBe(true);

    // Sanity: live folder excluded
    const ids = (res.body.data as Array<{ id: string }>).map((f) => f.id);
    expect(ids).not.toContain(keep.id);
  });

  it('200 includes nested folders cascaded into trash', async () => {
    const parent = await createFolder('Parent');
    const child = await createFolder('Child', parent.id);

    await request(app)
      .delete(`/api/folders/${parent.id}`)
      .set('Cookie', sessionCookie);

    const res = await request(app)
      .get('/api/folders/trash')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    const ids = (res.body.data as Array<{ id: string }>).map((f) => f.id);
    expect(ids).toContain(parent.id);
    expect(ids).toContain(child.id);
  });
});

// --- GET /api/folders/:id ----------------------------------------------------

describe('GET /api/folders/:id', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).get(`/api/folders/${UNKNOWN_UUID}`);
    expect(res.status).toBe(401);
  });

  it('404 when not found', async () => {
    const res = await request(app)
      .get(`/api/folders/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie);
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Folder not found');
  });

  it('200 returns folder from real DB', async () => {
    const folder = await createFolder('MyFolder');

    const res = await request(app)
      .get(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(folder.id);
    expect(res.body.data.name).toBe('MyFolder');
  });
});

// --- PATCH /api/folders/:id --------------------------------------------------

describe('PATCH /api/folders/:id', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app)
      .patch(`/api/folders/${UNKNOWN_UUID}`)
      .send({ name: 'x' });
    expect(res.status).toBe(401);
  });

  it('404 when not found', async () => {
    const res = await request(app)
      .patch(`/api/folders/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie)
      .send({ name: 'New' });
    expect(res.status).toBe(404);
  });

  it('400 when name is empty', async () => {
    const folder = await createFolder('Old');
    const res = await request(app)
      .patch(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie)
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  it('400 when neither name nor parentFolderId provided', async () => {
    const folder = await createFolder('Old');
    const res = await request(app)
      .patch(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie)
      .send({});
    expect(res.status).toBe(400);
  });

  it('200 renames folder and verifies in DB', async () => {
    const folder = await createFolder('Old Name');

    const res = await request(app)
      .patch(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie)
      .send({ name: 'New Name' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('New Name');

    const rows = await sql`SELECT name FROM folders WHERE id = ${folder.id}`;
    expect(rows[0]!.name).toBe('New Name');
  });

  it('200 moves folder into a parent', async () => {
    const parent = await createFolder('Parent');
    const child = await createFolder('Child');

    const res = await request(app)
      .patch(`/api/folders/${child.id}`)
      .set('Cookie', sessionCookie)
      .send({ parentFolderId: parent.id });

    expect(res.status).toBe(200);
    expect(res.body.data.parentFolderId).toBe(parent.id);

    const rows =
      await sql`SELECT parent_folder_id FROM folders WHERE id = ${child.id}`;
    expect(rows[0]!.parent_folder_id).toBe(parent.id);
  });

  it('200 moves folder to root (parentFolderId null)', async () => {
    const parent = await createFolder('Parent');
    const child = await createFolder('Child', parent.id);

    const res = await request(app)
      .patch(`/api/folders/${child.id}`)
      .set('Cookie', sessionCookie)
      .send({ parentFolderId: null });

    expect(res.status).toBe(200);
    expect(res.body.data.parentFolderId).toBeNull();
  });

  it('400 when moving folder into its own subtree (circular)', async () => {
    const parent = await createFolder('Parent');
    const child = await createFolder('Child', parent.id);

    const res = await request(app)
      .patch(`/api/folders/${parent.id}`)
      .set('Cookie', sessionCookie)
      .send({ parentFolderId: child.id });

    expect(res.status).toBe(400);
  });

  it('404 when target parent folder not found', async () => {
    const folder = await createFolder('Folder');

    const res = await request(app)
      .patch(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie)
      .send({ parentFolderId: UNKNOWN_UUID });

    expect(res.status).toBe(404);
  });
});

// --- DELETE /api/folders/:id -------------------------------------------------

describe('DELETE /api/folders/:id', () => {
  it('401 when unauthenticated', async () => {
    const res = await request(app).delete(`/api/folders/${UNKNOWN_UUID}`);
    expect(res.status).toBe(401);
  });

  it('404 when not found', async () => {
    const res = await request(app)
      .delete(`/api/folders/${UNKNOWN_UUID}`)
      .set('Cookie', sessionCookie);
    expect(res.status).toBe(404);
  });

  it('200 soft-deletes folder and verifies in DB', async () => {
    const folder = await createFolder('ToTrash');

    const res = await request(app)
      .delete(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.isTrashed).toBe(true);

    const rows =
      await sql`SELECT is_trashed FROM folders WHERE id = ${folder.id}`;
    expect(rows[0]!.is_trashed).toBe(true);
  });

  it('cascades trash to nested child folders', async () => {
    const parent = await createFolder('Parent');
    const child = await createFolder('Child', parent.id);
    const grandchild = await createFolder('Grandchild', child.id);

    const res = await request(app)
      .delete(`/api/folders/${parent.id}`)
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);

    const rows = await sql`
      SELECT id, is_trashed FROM folders
      WHERE id IN (${parent.id}, ${child.id}, ${grandchild.id})
      ORDER BY created_at
    `;
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.is_trashed)).toBe(true);
  });

  it('cascades trash to files inside trashed folders', async () => {
    const folder = await createFolder('WithFiles');

    const upload = await request(app)
      .post('/api/files')
      .set('Cookie', sessionCookie)
      .send({ name: 'doc.txt', sizeBytes: 100, folderId: folder.id });
    const fileId = upload.body.data.file.id as string;

    await request(app)
      .delete(`/api/folders/${folder.id}`)
      .set('Cookie', sessionCookie);

    const rows = await sql`SELECT is_trashed FROM files WHERE id = ${fileId}`;
    expect(rows[0]!.is_trashed).toBe(true);
  });
});
