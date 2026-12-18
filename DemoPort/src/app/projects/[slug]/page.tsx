import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getProject, projects } from "@/content/projects";
import { cn } from "@/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const project = getProject((await params).slug);
  if (!project) return {};
  return { title: project.title, description: project.summary };
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const project = getProject((await params).slug);
  if (!project) notFound();

  const idx = projects.findIndex((p) => p.slug === project.slug);
  const next = projects[(idx + 1) % projects.length];

  return (
    <article className="mx-auto max-w-3xl px-4 py-16">
      <Link
        href="/#projects"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 text-muted-foreground")}
      >
        <ArrowLeft />
        프로젝트 목록
      </Link>

      <header className="mt-6">
        <div className="flex flex-wrap gap-1.5">
          {project.tags.map((t) => (
            <Badge key={t} variant="secondary">
              {t}
            </Badge>
          ))}
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{project.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{project.summary}</p>
        <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border bg-card p-5 text-sm">
          <div>
            <dt className="text-muted-foreground">기간</dt>
            <dd className="mt-1 font-medium">{project.period}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">역할</dt>
            <dd className="mt-1 font-medium">{project.role}</dd>
          </div>
        </dl>
      </header>

      <div className="mt-12 space-y-10">
        <section>
          <h2 className="text-xl font-semibold">문제</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">{project.problem}</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">접근 방법</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed text-muted-foreground marker:text-brand">
            {project.approach.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="text-xl font-semibold">결과</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground marker:text-brand">
            {project.result.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
        {project.links && project.links.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold">링크</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {project.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <Separator className="my-12" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href={`/projects/${next.slug}`} className="group text-sm">
          <span className="text-muted-foreground">다음 프로젝트</span>
          <span className="mt-1 block font-medium group-hover:text-brand">{next.title} →</span>
        </Link>
        <Link href="/#contact" className={buttonVariants()}>
          <Mail />
          이 프로젝트에 대해 문의하기
        </Link>
      </div>
    </article>
  );
}
