import { Bot, Code2, Smartphone, Sparkles } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { skills, type Skill } from "@/content/profile";

const icons: Record<Skill["icon"], typeof Bot> = {
  sparkles: Sparkles,
  bot: Bot,
  code: Code2,
  smartphone: Smartphone,
};

export function Skills() {
  return (
    <section id="skills" className="border-y bg-muted/40">
      <div className="mx-auto max-w-5xl px-4 py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Skills"
            title="주력 개발 분야"
            desc="AI와 함께 만드는 방식, 그리고 데이터와 앱을 다루는 언어."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {skills.map((s) => {
              const Icon = icons[s.icon];
              return (
                <Card key={s.name} className="h-full">
                  <CardHeader>
                    <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <Icon className="size-5" aria-hidden />
                    </div>
                    <CardTitle className="text-lg">{s.name}</CardTitle>
                    <CardDescription>{s.summary}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="flex flex-wrap gap-2">
                      {s.points.map((p) => (
                        <li key={p} className="rounded-md border px-2 py-1 text-xs text-muted-foreground">
                          {p}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
