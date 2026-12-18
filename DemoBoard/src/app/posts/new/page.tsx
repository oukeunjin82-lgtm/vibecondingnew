import { createPost } from "@/app/actions/posts";
import { PostForm } from "@/components/post-form";
import { requireUser } from "@/lib/session";

export default async function NewPostPage() {
  await requireUser();
  return <PostForm heading="새 글 작성" submitLabel="등록" cancelHref="/posts" action={createPost} />;
}
