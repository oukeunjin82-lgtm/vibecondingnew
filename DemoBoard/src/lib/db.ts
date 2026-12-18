import fs from "node:fs";
import path from "node:path";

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

type Database = {
  seq: { user: number; post: number; comment: number };
  users: User[];
  posts: Post[];
  comments: Comment[];
};

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function emptyDb(): Database {
  return { seq: { user: 0, post: 0, comment: 0 }, users: [], posts: [], comments: [] };
}

function load(): Database {
  if (!fs.existsSync(DB_FILE)) return emptyDb();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Database;
}

function save(db: Database) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

/** Read-only access to the database. */
export function read<T>(fn: (db: Database) => T): T {
  return fn(load());
}

/** Read, modify and persist synchronously (atomic within one Node process). */
export function mutate<T>(fn: (db: Database) => T): T {
  const db = load();
  const result = fn(db);
  save(db);
  return result;
}

// ---------- Users ----------

export function findUserByUsername(username: string) {
  return read((db) => db.users.find((u) => u.username.toLowerCase() === username.toLowerCase()));
}

export function findUserById(id: number) {
  return read((db) => db.users.find((u) => u.id === id));
}

export function createUser(username: string, passwordHash: string): User {
  return mutate((db) => {
    const user: User = {
      id: ++db.seq.user,
      username,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    return user;
  });
}

// ---------- Posts ----------

export type PostListItem = Post & { authorName: string; commentCount: number };

export function listPosts(opts: { page: number; pageSize: number; query?: string }) {
  return read((db) => {
    const q = opts.query?.trim().toLowerCase();
    const filtered = db.posts
      .filter((p) => !q || p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id);
    const total = filtered.length;
    const start = (opts.page - 1) * opts.pageSize;
    const items: PostListItem[] = filtered.slice(start, start + opts.pageSize).map((p) => ({
      ...p,
      authorName: db.users.find((u) => u.id === p.authorId)?.username ?? "(알 수 없음)",
      commentCount: db.comments.filter((c) => c.postId === p.id).length,
    }));
    return { items, total };
  });
}

export function getPost(id: number) {
  return read((db) => {
    const post = db.posts.find((p) => p.id === id);
    if (!post) return undefined;
    return {
      ...post,
      authorName: db.users.find((u) => u.id === post.authorId)?.username ?? "(알 수 없음)",
    };
  });
}

export function incrementViews(id: number) {
  mutate((db) => {
    const post = db.posts.find((p) => p.id === id);
    if (post) post.views += 1;
  });
}

export function createPost(authorId: number, title: string, content: string): Post {
  return mutate((db) => {
    const now = new Date().toISOString();
    const post: Post = { id: ++db.seq.post, title, content, authorId, views: 0, createdAt: now, updatedAt: now };
    db.posts.push(post);
    return post;
  });
}

export function updatePost(id: number, title: string, content: string) {
  mutate((db) => {
    const post = db.posts.find((p) => p.id === id);
    if (!post) return;
    post.title = title;
    post.content = content;
    post.updatedAt = new Date().toISOString();
  });
}

export function deletePost(id: number) {
  mutate((db) => {
    db.posts = db.posts.filter((p) => p.id !== id);
    db.comments = db.comments.filter((c) => c.postId !== id);
  });
}

// ---------- Comments ----------

export function listComments(postId: number) {
  return read((db) =>
    db.comments
      .filter((c) => c.postId === postId)
      .sort((a, b) => a.id - b.id)
      .map((c) => ({
        ...c,
        authorName: db.users.find((u) => u.id === c.authorId)?.username ?? "(알 수 없음)",
      })),
  );
}

export function getComment(id: number) {
  return read((db) => db.comments.find((c) => c.id === id));
}

export function createComment(postId: number, authorId: number, content: string) {
  return mutate((db) => {
    const comment: Comment = {
      id: ++db.seq.comment,
      postId,
      authorId,
      content,
      createdAt: new Date().toISOString(),
    };
    db.comments.push(comment);
    return comment;
  });
}

export function deleteComment(id: number) {
  mutate((db) => {
    db.comments = db.comments.filter((c) => c.id !== id);
  });
}
