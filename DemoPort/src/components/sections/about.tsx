import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { profile } from "@/content/profile";

export function About() {
  return (
    <section id="about" className="mx-auto max-w-5xl px-4 py-24">
      <Reveal>
        <SectionHeading eyebrow="About" title="데이터에서 제품까지" />
        <div className="grid gap-10 md:grid-cols-[3fr_2fr]">
          <div className="space-y-4 text-lg leading-relaxed text-muted-foreground">
            {profile.about.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <dl className="grid gap-3">
            {profile.highlights.map((h) => (
              <div key={h.value} className="rounded-xl border bg-card p-5">
                <dt className="font-mono text-2xl font-bold text-brand">{h.value}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{h.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>
    </section>
  );
}
