import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-32 text-center">
      <p className="font-mono text-sm text-brand">404</p>
      <h1 className="mt-2 text-3xl font-bold">페이지를 찾을 수 없어요</h1>
      <p className="mt-3 text-muted-foreground">주소가 바뀌었거나 없는 페이지예요.</p>
      <Link href="/" className={buttonVariants({ className: "mt-8" })}>
        홈으로
      </Link>
    </div>
  );
}
