import Link from "next/link";
import { LogOut, MessageSquareText } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/session";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
        <Link href="/posts" className="flex items-center gap-2 font-semibold">
          <MessageSquareText className="size-5" />
          DemoBoard
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <span className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{user.username}</span> 님
              </span>
              <form action={logout}>
                <Button type="submit" variant="ghost" size="sm">
                  <LogOut />
                  로그아웃
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                로그인
              </Link>
              <Link href="/signup" className={buttonVariants({ size: "sm" })}>
                회원가입
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
