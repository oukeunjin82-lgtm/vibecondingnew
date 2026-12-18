import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { findUserById } from "./db";

const COOKIE_NAME = "demoboard_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-me-in-production";

type SessionPayload = { userId: number; exp: number };

function sign(data: string) {
  return createHmac("sha256", SECRET).update(data).digest("base64url");
}

function encode(payload: SessionPayload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

function decode(token: string): SessionPayload | null {
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = Buffer.from(sign(data));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as SessionPayload;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Call only from Server Actions or Route Handlers. */
export async function createSession(userId: number) {
  const store = await cookies();
  store.set(COOKIE_NAME, encode({ userId, exp: Date.now() + MAX_AGE_SECONDS * 1000 }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Call only from Server Actions or Route Handlers. */
export async function deleteSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export type CurrentUser = { id: number; username: string };

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = decode(token);
  if (!payload) return null;
  const user = await findUserById(payload.userId);
  return user ? { id: user.id, username: user.username } : null;
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
