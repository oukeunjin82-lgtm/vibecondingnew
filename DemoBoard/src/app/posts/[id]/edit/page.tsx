import { notFound, redirect } from "next/navigation";
import { updatePost } from "@/app/actions/posts";
import { PostForm } from "@/components/post-form";
import { getPost } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function EditPostPage({ params }: PageProps<"/posts/[id]/edit">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const post = Number.isInteger(id) ? await getPost(id) : undefined;
  if (!post) notFound();
  if (post.authorId !== user.id) redirect(`/posts/${id}`);

  return (
    <PostForm
      heading="글 수정"
      submitLabel="수정 완료"
      cancelHref={`/posts/${id}`}
      action={updatePost.bind(null, id)}
      initial={{ title: post.title, content: post.content }}
    />
  );
}
