import { Mail } from "lucide-react";
import { CopyEmailButton } from "@/components/copy-email-button";
import { Reveal } from "@/components/reveal";
import { buttonVariants } from "@/components/ui/button";
import { profile } from "@/content/profile";
import { cn } from "@/lib/utils";

export function Contact() {
  return (
    <section id="contact" className="border-t bg-muted/40">
      <div className="mx-auto max-w-5xl px-4 py-24 text-center">
        <Reveal>
          <p className="mb-2 font-mono text-xs font-medium tracking-widest text-brand uppercase">Contact</p>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">함께 일해요</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            데이터 분석, AI 기반 개발, 앱 프로젝트에 대한 제안이나 질문 모두 환영합니다.
          </p>
          <p className="mt-8 font-mono text-lg break-all sm:text-xl">{profile.email}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href={`mailto:${profile.email}`} className={cn(buttonVariants({ size: "lg" }), "h-11 px-5")}>
              <Mail />
              이메일 보내기
            </a>
            <CopyEmailButton email={profile.email} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
