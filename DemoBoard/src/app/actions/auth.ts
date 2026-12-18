"use server";

import { redirect } from "next/navigation";
import { createUser, findUserByUsername } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/session";

export type AuthState = { error?: string; username?: string } | undefined;

const USERNAME_RE = /^[a-zA-Z0-9_]{4,20}$/;

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!USERNAME_RE.test(username)) {
    return { error: "아이디는 영문, 숫자, _ 조합 4~20자여야 합니다.", username };
  }
  if (password.length < 6 || password.length > 100) {
    return { error: "비밀번호는 6자 이상이어야 합니다.", username };
  }
  if (await findUserByUsername(username)) {
    return { error: "이미 사용 중인 아이디입니다.", username };
  }

  const user = await createUser(username, hashPassword(password));
  if (!user) return { error: "이미 사용 중인 아이디입니다.", username };
  await createSession(user.id);
  redirect("/posts");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "아이디와 비밀번호를 입력해주세요.", username };
  }
  const user = await findUserByUsername(username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "아이디 또는 비밀번호가 올바르지 않습니다.", username };
  }

  await createSession(user.id);
  redirect("/posts");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
