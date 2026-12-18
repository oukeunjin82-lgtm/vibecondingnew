"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as db from "@/lib/db";
import { requireUser } from "@/lib/session";

export type PostFormState =
  | { error?: string; title?: string; content?: string }
  | undefined;

function readPostForm(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  let error: string | undefined;
  if (!title) error = "제목을 입력해주세요.";
  else if (title.length > 100) error = "제목은 100자 이하로 입력해주세요.";
  else if (!content) error = "내용을 입력해주세요.";
  else if (content.length > 10000) error = "내용은 10,000자 이하로 입력해주세요.";
  return { title, content, error };
}

export async function createPost(_prev: PostFormState, formData: FormData): Promise<PostFormState> {
  const user = await requireUser();
  const { title, content, error } = readPostForm(formData);
  if (error) return { error, title, content };

  const post = await db.createPost(user.id, title, content);
  revalidatePath("/posts");
  redirect(`/posts/${post.id}`);
}

export async function updatePost(
  postId: number,
  _prev: PostFormState,
  formData: FormData,
): Promise<PostFormState> {
  const user = await requireUser();
  const post = await db.getPost(postId);
  if (!post) return { error: "게시글을 찾을 수 없습니다." };
  if (post.authorId !== user.id) return { error: "본인이 작성한 글만 수정할 수 있습니다." };

  const { title, content, error } = readPostForm(formData);
  if (error) return { error, title, content };

  await db.updatePost(postId, title, content);
  revalidatePath("/posts");
  redirect(`/posts/${postId}`);
}

export async function deletePost(postId: number) {
  const user = await requireUser();
  const post = await db.getPost(postId);
  if (!post || post.authorId !== user.id) return;
  await db.deletePost(postId);
  revalidatePath("/posts");
  redirect("/posts");
}

export async function addComment(postId: number, formData: FormData) {
  const user = await requireUser();
  const content = String(formData.get("content") ?? "").trim();
  if (!content || content.length > 1000 || !(await db.getPost(postId))) return;
  await db.createComment(postId, user.id, content);
  revalidatePath(`/posts/${postId}`);
}

export async function removeComment(commentId: number) {
  const user = await requireUser();
  const comment = await db.getComment(commentId);
  if (!comment || comment.authorId !== user.id) return;
  await db.deleteComment(commentId);
  revalidatePath(`/posts/${comment.postId}`);
}
