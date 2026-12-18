import { GameShell } from "@/components/game-shell";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-8">
      <header className="text-center">
        <h1 className="font-mono text-3xl font-bold tracking-[0.3em]">SKY RIFT</h1>
        <p className="mt-1 text-sm text-muted-foreground">종스크롤 공중·지상 슈팅</p>
      </header>
      <GameShell />
    </main>
  );
}
