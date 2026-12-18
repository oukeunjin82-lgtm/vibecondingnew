import Link from "next/link";
import { PenSquare, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listPosts } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

export default async function PostsPage({ searchParams }: PageProps<"/posts">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const requested = Math.max(1, Number(sp.page) || 1);

  const { total } = await listPosts({ page: 1, pageSize: PAGE_SIZE, query: q });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requested, totalPages);
  const { items } = await listPosts({ page, pageSize: PAGE_SIZE, query: q });

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `/posts?${s}` : "/posts";
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="text-xl">
          자유게시판 <span className="ml-1 text-sm font-normal text-muted-foreground">총 {total}개</span>
        </CardTitle>
        <div className="flex items-center gap-2">
          <form action="/posts" className="flex items-center gap-2">
            <Input name="q" defaultValue={q} placeholder="제목·내용 검색" className="w-44" />
            <Button type="submit" variant="outline" size="icon" aria-label="검색">
              <Search />
            </Button>
          </form>
          <Link href="/posts/new" className={buttonVariants()}>
            <PenSquare />
            글쓰기
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16 text-center">번호</TableHead>
              <TableHead>제목</TableHead>
              <TableHead className="w-28">작성자</TableHead>
              <TableHead className="w-28 text-center">작성일</TableHead>
              <TableHead className="w-16 text-center">조회</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  {q ? `"${q}"에 대한 검색 결과가 없습니다.` : "아직 게시글이 없습니다. 첫 글을 작성해보세요!"}
                </TableCell>
              </TableRow>
            ) : (
              items.map((post) => (
                <TableRow key={post.id}>
                  <TableCell className="text-center text-muted-foreground">{post.id}</TableCell>
                  <TableCell className="max-w-0">
                    <Link href={`/posts/${post.id}`} className="flex items-center gap-2 hover:underline">
                      <span className="truncate">{post.title}</span>
                      {post.commentCount > 0 && (
                        <Badge variant="secondary" className="shrink-0">
                          {post.commentCount}
                        </Badge>
                      )}
                    </Link>
                  </TableCell>
                  <TableCell className="truncate">{post.authorName}</TableCell>
                  <TableCell className="text-center text-muted-foreground">
                    {formatDate(post.createdAt, false)}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">{post.views}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <nav className="mt-6 flex items-center justify-center gap-1" aria-label="페이지">
            <Link
              href={pageHref(page - 1)}
              aria-disabled={page === 1}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), page === 1 && "pointer-events-none opacity-50")}
            >
              이전
            </Link>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <Link
                key={p}
                href={pageHref(p)}
                aria-current={p === page ? "page" : undefined}
                className={buttonVariants({ variant: p === page ? "default" : "ghost", size: "sm" })}
              >
                {p}
              </Link>
            ))}
            <Link
              href={pageHref(page + 1)}
              aria-disabled={page === totalPages}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                page === totalPages && "pointer-events-none opacity-50",
              )}
            >
              다음
            </Link>
          </nav>
        )}
      </CardContent>
    </Card>
  );
}
