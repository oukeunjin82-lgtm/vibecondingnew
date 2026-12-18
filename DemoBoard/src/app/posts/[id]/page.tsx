import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, Pencil, Trash2 } from "lucide-react";
import { addComment, deletePost, removeComment } from "@/app/actions/posts";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { getPost, incrementViews, listComments } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/session";

export default async function PostDetailPage({ params }: PageProps<"/posts/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  await incrementViews(id);
  const post = await getPost(id);
  if (!post) notFound();
  const comments = await listComments(id);
  const isAuthor = post.authorId === user.id;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="gap-3">
          <CardTitle className="text-2xl break-words">{post.title}</CardTitle>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{post.authorName}</span>
            <span>{formatDate(post.createdAt)}</span>
            {post.updatedAt !== post.createdAt && <span>(수정됨 {formatDate(post.updatedAt)})</span>}
            <span className="flex items-center gap-1">
              <Eye className="size-3.5" />
              {post.views}
            </span>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="min-h-40 py-6">
          <p className="whitespace-pre-wrap break-words leading-7">{post.content}</p>
        </CardContent>
        <Separator />
        <CardFooter className="justify-between pt-4">
          <Link href="/posts" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft />
            목록
          </Link>
          {isAuthor && (
            <div className="flex gap-2">
              <Link href={`/posts/${id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Pencil />
                수정
              </Link>
              <form action={deletePost.bind(null, id)}>
                <ConfirmSubmit variant="destructive" size="sm" message="이 게시글을 삭제할까요? 댓글도 함께 삭제됩니다.">
                  <Trash2 />
                  삭제
                </ConfirmSubmit>
              </form>
            </div>
          )}
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">댓글 {comments.length}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">첫 댓글을 남겨보세요.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {comments.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">{c.authorName}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(c.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.content}</p>
                  </div>
                  {c.authorId === user.id && (
                    <form action={removeComment.bind(null, c.id)}>
                      <ConfirmSubmit variant="ghost" size="icon-sm" message="댓글을 삭제할까요?" aria-label="댓글 삭제">
                        <Trash2 />
                      </ConfirmSubmit>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form action={addComment.bind(null, id)} className="flex flex-col gap-2">
            <Textarea name="content" rows={3} maxLength={1000} placeholder="댓글을 입력하세요" required />
            <div className="flex justify-end">
              <Button type="submit" size="sm">
                댓글 등록
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
