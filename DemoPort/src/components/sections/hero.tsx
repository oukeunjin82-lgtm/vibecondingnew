import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { profile, skills } from "@/content/profile";
import { cn } from "@/lib/utils";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklch,var(--brand)_18%,transparent),transparent_60%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)] opacity-60"
      />
      <div className="mx-auto max-w-5xl px-4 py-24 sm:py-32">
        <p className="mb-4 font-mono text-sm text-muted-foreground">안녕하세요, 저는</p>
        <h1 className="text-5xl font-bold tracking-tight sm:text-7xl">
          {profile.name}
          <span className="text-brand">.</span>
        </h1>
        <p className="mt-4 text-xl font-medium sm:text-2xl">{profile.title}</p>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{profile.tagline}</p>

        <ul className="mt-6 flex flex-wrap gap-2" aria-label="주력 분야">
          {skills.map((s) => (
            <li key={s.name}>
              <Badge variant="secondary" className="h-7 px-3 text-sm">
                {s.name}
              </Badge>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="#projects" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5")}>
            프로젝트 보기
            <ArrowRight />
          </Link>
          <Link href="#contact" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5")}>
            <Mail />
            연락하기
          </Link>
        </div>
      </div>
    </section>
  );
}
