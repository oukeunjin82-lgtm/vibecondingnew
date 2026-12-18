import { Pool } from "pg";

export type User = {
  id: number;
  username: string;
  passwordHash: string;
  createdAt: string;
};

export type Post = {
  id: number;
  title: string;
  content: string;
  authorId: number;
  views: number;
  createdAt: string;
  updatedAt: string;
};

export type Comment = {
  id: number;
  postId: number;
  authorId: number;
  content: string;
  createdAt: string;
};

// Reuse one pool across hot reloads in development.
const globalForDb = globalThis as unknown as { pgPool?: Pool; dbReady?: Promise<void> };

function getPool() {
  if (!globalForDb.pgPool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (.env)");
    globalForDb.pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return globalForDb.pgPool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (lower(username));

CREATE TABLE IF NOT EXISTS posts (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL,
  author_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  views      INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL PRIMARY KEY,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_post_id_idx ON comments (post_id);
`;

function ensureSchema() {
  if (!globalForDb.dbReady) {
    globalForDb.dbReady = getPool()
      .query(SCHEMA)
      .then(() => undefined)
      .catch((err) => {
        globalForDb.dbReady = undefined; // retry on next call
        throw err;
      });
  }
  return globalForDb.dbReady;
}

async function query<T extends Record<string, unknown>>(text: string, params: unknown[] = []) {
  await ensureSchema();
  const res = await getPool().query<T>(text, params);
  return res.rows;
}

const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : String(d));

// ---------- Users ----------

type UserRow = { id: number; username: string; password_hash: string; created_at: Date };

const toUser = (r: UserRow): User => ({
  id: r.id,
  username: r.username,
  passwordHash: r.password_hash,
  createdAt: iso(r.created_at),
});

export async function findUserByUsername(username: string) {
  const rows = await query<UserRow>("SELECT * FROM users WHERE lower(username) = lower($1)", [username]);
  return rows[0] ? toUser(rows[0]) : undefined;
}

export async function findUserById(id: number) {
  const rows = await query<UserRow>("SELECT * FROM users WHERE id = $1", [id]);
  return rows[0] ? toUser(rows[0]) : undefined;
}

/** Returns undefined if the username is already taken. */
export async function createUser(username: string, passwordHash: string) {
  const rows = await query<UserRow>(
    `INSERT INTO users (username, password_hash) VALUES ($1, $2)
     ON CONFLICT DO NOTHING RETURNING *`,
    [username, passwordHash],
  );
  return rows[0] ? toUser(rows[0]) : undefined;
}

// ---------- Posts ----------

type PostRow = {
  id: number;
  title: string;
  content: string;
  author_id: number;
  views: number;
  created_at: Date;
  updated_at: Date;
  author_name: string | null;
};

const toPost = (r: PostRow) => ({
  id: r.id,
  title: r.title,
  content: r.content,
  authorId: r.author_id,
  views: r.views,
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
  authorName: r.author_name ?? "(알 수 없음)",
});

export type PostWithAuthor = ReturnType<typeof toPost>;
export type PostListItem = PostWithAuthor & { commentCount: number };

export async function listPosts(opts: { page: number; pageSize: number; query?: string }) {
  const q = opts.query?.trim();
  const pattern = q ? `%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%` : null;
  const where = "($1::text IS NULL OR p.title ILIKE $1 OR p.content ILIKE $1)";

  const [{ count }] = await query<{ count: string }>(
    `SELECT count(*) FROM posts p WHERE ${where}`,
    [pattern],
  );
  const total = Number(count);

  const rows = await query<PostRow & { comment_count: string }>(
    `SELECT p.*, u.username AS author_name,
            (SELECT count(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
       FROM posts p LEFT JOIN users u ON u.id = p.author_id
      WHERE ${where}
      ORDER BY p.id DESC
      LIMIT $2 OFFSET $3`,
    [pattern, opts.pageSize, (opts.page - 1) * opts.pageSize],
  );
  const items: PostListItem[] = rows.map((r) => ({ ...toPost(r), commentCount: Number(r.comment_count) }));
  return { items, total };
}

export async function getPost(id: number) {
  const rows = await query<PostRow>(
    `SELECT p.*, u.username AS author_name
       FROM posts p LEFT JOIN users u ON u.id = p.author_id
      WHERE p.id = $1`,
    [id],
  );
  return rows[0] ? toPost(rows[0]) : undefined;
}

export async function incrementViews(id: number) {
  await query("UPDATE posts SET views = views + 1 WHERE id = $1", [id]);
}

export async function createPost(authorId: number, title: string, content: string) {
  const rows = await query<{ id: number }>(
    "INSERT INTO posts (author_id, title, content) VALUES ($1, $2, $3) RETURNING id",
    [authorId, title, content],
  );
  return rows[0];
}

export async function updatePost(id: number, title: string, content: string) {
  await query("UPDATE posts SET title = $2, content = $3, updated_at = now() WHERE id = $1", [id, title, content]);
}

export async function deletePost(id: number) {
  await query("DELETE FROM posts WHERE id = $1", [id]); // comments cascade
}

// ---------- Comments ----------

type CommentRow = {
  id: number;
  post_id: number;
  author_id: number;
  content: string;
  created_at: Date;
  author_name?: string | null;
};

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  postId: r.post_id,
  authorId: r.author_id,
  content: r.content,
  createdAt: iso(r.created_at),
});

export async function listComments(postId: number) {
  const rows = await query<CommentRow>(
    `SELECT c.*, u.username AS author_name
       FROM comments c LEFT JOIN users u ON u.id = c.author_id
      WHERE c.post_id = $1
      ORDER BY c.id`,
    [postId],
  );
  return rows.map((r) => ({ ...toComment(r), authorName: r.author_name ?? "(알 수 없음)" }));
}

export async function getComment(id: number) {
  const rows = await query<CommentRow>("SELECT * FROM comments WHERE id = $1", [id]);
  return rows[0] ? toComment(rows[0]) : undefined;
}

export async function createComment(postId: number, authorId: number, content: string) {
  await query("INSERT INTO comments (post_id, author_id, content) VALUES ($1, $2, $3)", [postId, authorId, content]);
}

export async function deleteComment(id: number) {
  await query("DELETE FROM comments WHERE id = $1", [id]);
}
