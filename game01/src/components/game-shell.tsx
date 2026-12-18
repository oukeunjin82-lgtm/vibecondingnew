"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bomb, Pause, Play, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Game, H, W, type HudState } from "@/game/engine";

const HI_KEY = "game01-hiscore";
const SCALE = 2;

const KEYMAP: Record<string, keyof Game["input"]> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  Space: "fire",
  KeyZ: "fire",
  KeyJ: "fire",
  KeyX: "bomb",
  KeyK: "bomb",
};

export function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<HudState>({
    score: 0,
    hiScore: 0,
    lives: 3,
    sector: 1,
    phase: "title",
    bombReady: true,
  });

  // 게임 인스턴스 + 루프
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const saved = Number(localStorage.getItem(HI_KEY) ?? 0) || 0;
    const game = new Game(setHud, saved);
    gameRef.current = game;

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      game.update(dt);
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      game.render(ctx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // 최고 점수 저장
  useEffect(() => {
    if (hud.hiScore > 0) localStorage.setItem(HI_KEY, String(hud.hiScore));
  }, [hud.hiScore]);

  const startOrResume = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    if (g.phase === "paused") g.togglePause();
    else g.start();
    canvasRef.current?.focus();
  }, []);

  // 키보드
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      if (e.code === "KeyP" || e.code === "Escape") {
        g.togglePause();
        return;
      }
      if (e.code === "Enter" && (g.phase === "title" || g.phase === "gameover")) {
        g.start();
        return;
      }
      const k = KEYMAP[e.code];
      if (k) {
        e.preventDefault();
        g.input[k] = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = KEYMAP[e.code];
      if (k && gameRef.current) gameRef.current.input[k] = false;
    };
    const blur = () => {
      const g = gameRef.current;
      if (!g) return;
      for (const k of Object.keys(g.input) as (keyof Game["input"])[]) g.input[k] = false;
      if (g.phase === "playing") g.togglePause();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // 터치 / 마우스 드래그: 손가락 위쪽으로 기체가 따라오고 자동 연사
  const toLogical = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H - (e.pointerType === "touch" ? 50 : 0),
    };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g || g.phase !== "playing") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    g.pointerTarget = toLogical(e);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (g?.pointerTarget) g.pointerTarget = toLogical(e);
  };
  const onPointerUp = () => {
    if (gameRef.current) gameRef.current.pointerTarget = null;
  };

  const setBomb = (v: boolean) => {
    if (gameRef.current) gameRef.current.input.bomb = v;
  };

  const overlay = hud.phase !== "playing";

  return (
    <div className="flex w-full flex-col items-center gap-6 lg:flex-row lg:items-start lg:justify-center">
      <div className="relative w-full max-w-[360px] sm:max-w-[420px]">
        <canvas
          ref={canvasRef}
          width={W * SCALE}
          height={H * SCALE}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="block aspect-[2/3] w-full touch-none rounded-xl border border-white/10 bg-black shadow-2xl shadow-sky-950/50 outline-none"
        />

        {overlay && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/45 p-6 backdrop-blur-[2px]">
            <Card className="w-full max-w-[280px] text-center">
              <CardHeader>
                <CardTitle className="font-mono text-2xl tracking-widest">
                  {hud.phase === "gameover"
                    ? "GAME OVER"
                    : hud.phase === "paused"
                      ? "PAUSED"
                      : "SKY RIFT"}
                </CardTitle>
                <CardDescription>
                  {hud.phase === "gameover"
                    ? `점수 ${hud.score.toLocaleString()} · 섹터 ${hud.sector}`
                    : hud.phase === "paused"
                      ? "P 또는 ESC로 계속"
                      : "공중의 적은 쏘고, 지상의 적은 폭격하라"}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <Button size="lg" onClick={startOrResume}>
                  {hud.phase === "paused" ? (
                    <>
                      <Play data-icon="inline-start" /> 계속하기
                    </>
                  ) : hud.phase === "gameover" ? (
                    <>
                      <RotateCcw data-icon="inline-start" /> 다시 시작
                    </>
                  ) : (
                    <>
                      <Play data-icon="inline-start" /> 게임 시작
                    </>
                  )}
                </Button>
                {hud.phase === "paused" && (
                  <Button variant="outline" onClick={() => gameRef.current?.start()}>
                    <RotateCcw data-icon="inline-start" /> 처음부터
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">Enter 키로도 시작</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 모바일용 버튼 */}
        <div className="mt-3 flex gap-2 lg:hidden">
          <Button
            variant="secondary"
            size="lg"
            className="flex-1"
            onPointerDown={() => setBomb(true)}
            onPointerUp={() => setBomb(false)}
            onPointerLeave={() => setBomb(false)}
            disabled={hud.phase !== "playing"}
          >
            <Bomb data-icon="inline-start" /> 폭탄
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => gameRef.current?.togglePause()}
            disabled={hud.phase !== "playing" && hud.phase !== "paused"}
          >
            <Pause />
          </Button>
        </div>
      </div>

      <div className="flex w-full max-w-[360px] flex-col gap-4 sm:max-w-[420px] lg:w-72">
        <Card>
          <CardHeader>
            <CardTitle>상황판</CardTitle>
            <CardDescription>섹터마다 마지막에 요새가 나타납니다</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 font-mono text-sm">
            <Stat label="SCORE" value={hud.score.toLocaleString()} />
            <Stat label="HI-SCORE" value={hud.hiScore.toLocaleString()} />
            <Stat label="SECTOR" value={String(hud.sector)} />
            <Stat label="SHIPS" value={String(Math.max(0, hud.lives))} />
            <div className="col-span-2 flex items-center gap-2">
              <Badge variant={hud.bombReady ? "default" : "outline"}>
                <Bomb /> {hud.bombReady ? "폭탄 준비" : "투하 중"}
              </Badge>
              <Badge variant="outline">
                {hud.phase === "playing" ? "비행 중" : hud.phase === "paused" ? "일시정지" : "대기"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>조작법</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <Key k="← ↑ → ↓ / WASD" v="이동" />
            <Key k="Space / Z" v="공중 사격 (누르고 있기)" />
            <Key k="X" v="지상 폭탄 (조준점에 투하)" />
            <Key k="P / Esc" v="일시정지" />
            <Key k="터치 드래그" v="이동 + 자동 사격" />
            <p className="pt-2 text-xs leading-relaxed text-muted-foreground">
              조준점이 빨갛게 깜빡이면 아래에 지상 목표가 있다는 뜻입니다. 요새의 붉은 코어는
              폭탄으로만, 네 개의 포대는 사격으로만 부술 수 있어요.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <div className="text-[10px] tracking-widest text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Key({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <kbd className="rounded-md border bg-muted px-2 py-0.5 font-mono text-xs">{k}</kbd>
      <span className="text-right text-muted-foreground">{v}</span>
    </div>
  );
}
