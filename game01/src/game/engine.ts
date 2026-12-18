// 종스크롤 슈팅 게임 엔진 (공중 사격 + 지상 폭격)
import { TILE, drawTerrain, terrainAt } from "./terrain";
import type { Sfx } from "./sound";

export const W = 800;
export const H = 600;

/** 파워 단계별 총알 수 */
export const POWER_LEVELS = [2, 4, 6, 8, 16] as const;

/** 단계별 발사 패턴: dx = 기체 중심에서의 가로 위치, a = 진행 각도(라디안, 0 = 정면) */
const SHOT_PATTERNS: { dx: number; a: number }[][] = [
  [-6, 6].map((dx) => ({ dx, a: 0 })),
  [-15, -5, 5, 15].map((dx) => ({ dx, a: 0 })),
  [
    ...[-15, -5, 5, 15].map((dx) => ({ dx, a: 0 })),
    { dx: -10, a: -0.15 },
    { dx: 10, a: 0.15 },
  ],
  [
    ...[-15, -5, 5, 15].map((dx) => ({ dx, a: 0 })),
    { dx: -10, a: -0.12 },
    { dx: 10, a: 0.12 },
    { dx: -12, a: -0.26 },
    { dx: 12, a: 0.26 },
  ],
  [
    ...[-15, -5, 5, 15].map((dx) => ({ dx, a: 0 })),
    ...[0.08, 0.16, 0.25, 0.35, 0.47, 0.6].flatMap((a) => [
      { dx: -10, a: -a },
      { dx: 10, a },
    ]),
  ],
];

const SCROLL_SPEED = 42; // px/s
const PLAYER_SPEED = 190;
const FIRE_COOLDOWN = 0.11;
const RETICLE_DIST = 100;
const BOMB_TIME = 0.5;
const BOSS_AT = 50; // 섹터 시작 후 보스 등장 시간(초)
const EXTEND_EVERY = 20000;

export type Phase = "title" | "playing" | "paused" | "gameover";

export interface HudState {
  score: number;
  hiScore: number;
  lives: number;
  sector: number;
  phase: Phase;
  bombReady: boolean;
  /** 현재 총알 수 (2, 4, 6, 8, 16) */
  shots: number;
  powerLevel: number;
}

interface Item {
  x: number;
  y: number;
  t: number;
  vx: number;
}

export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  bomb: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface Bomb {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
}

type AirKind = "spinner" | "diver" | "weaver" | "gunship";
interface AirEnemy {
  kind: AirKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  hp: number;
  r: number;
  t: number;
  score: number;
  fireCd: number;
  fired: boolean;
  hitFlash: number;
  group: number;
}

type GroundKind = "turret" | "tank" | "bunker" | "radar";
interface GroundEnemy {
  kind: GroundKind;
  x: number;
  y: number;
  vx: number;
  hp: number;
  r: number;
  score: number;
  fireCd: number;
  t: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  life: number;
  ground: boolean;
}

interface Decal {
  x: number;
  y: number;
  r: number;
}

interface BossTurret {
  dx: number;
  dy: number;
  hp: number;
  cd: number;
  flash: number;
}

interface Boss {
  x: number;
  y: number;
  t: number;
  state: "enter" | "fight" | "leave" | "dying";
  coreHp: number;
  coreFlash: number;
  turrets: BossTurret[];
  dieT: number;
}

interface Banner {
  text: string;
  sub?: string;
  life: number;
  color: string;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist2 = (ax: number, ay: number, bx: number, by: number) =>
  (ax - bx) ** 2 + (ay - by) ** 2;

export class Game {
  input: Input = {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    bomb: false,
  };
  /** 터치/마우스 드래그로 이동할 목표 위치 (논리 좌표) */
  pointerTarget: { x: number; y: number } | null = null;

  phase: Phase = "title";
  private time = 0;
  private scroll = 0;
  private score = 0;
  private hiScore = 0;
  private lives = 3;
  private sector = 1;
  private sectorTime = 0;
  private nextExtend = EXTEND_EVERY;

  private px = W / 2;
  private py = H - 70;
  private alive = true;
  private respawnT = 0;
  private invuln = 0;
  private fireCd = 0;
  private bankTilt = 0;

  private shots: Bullet[] = [];
  private enemyShots: Bullet[] = [];
  private bomb: Bomb | null = null;
  private air: AirEnemy[] = [];
  private ground: GroundEnemy[] = [];
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private decals: Decal[] = [];
  private boss: Boss | null = null;
  private bossSpawned = false;
  private warned = false;
  private sectorClearT = 0;
  private banner: Banner | null = null;
  private airTimer = 2;
  private groundTimer = 1;
  private shake = 0;
  private power = 0;
  private items: Item[] = [];
  private nextGroup = 1;
  private groupLeft = new Map<number, number>();
  private shotToggle = false;

  private lastHud = "";

  constructor(
    private onHud: (s: HudState) => void,
    hiScore = 0,
    private sfx: (s: Sfx) => void = () => {},
  ) {
    this.hiScore = hiScore;
    this.emitHud(true);
  }

  // ───────────────────────── 상태 전환 ─────────────────────────
  start() {
    this.phase = "playing";
    this.time = 0;
    this.score = 0;
    this.lives = 3;
    this.sector = 1;
    this.sectorTime = 0;
    this.nextExtend = EXTEND_EVERY;
    this.px = W / 2;
    this.py = H - 70;
    this.alive = true;
    this.invuln = 2;
    this.shots = [];
    this.enemyShots = [];
    this.bomb = null;
    this.air = [];
    this.ground = [];
    this.particles = [];
    this.rings = [];
    this.decals = [];
    this.boss = null;
    this.bossSpawned = false;
    this.warned = false;
    this.sectorClearT = 0;
    this.airTimer = 2;
    this.groundTimer = 1;
    this.power = 0;
    this.items = [];
    this.groupLeft.clear();
    this.banner = { text: "SECTOR 1", sub: "GET READY", life: 2.5, color: "#ffffff" };
    this.sfx("sector");
    this.emitHud(true);
  }

  togglePause() {
    if (this.phase === "playing") this.phase = "paused";
    else if (this.phase === "paused") this.phase = "playing";
    this.emitHud(true);
  }

  private emitHud(force = false) {
    const s: HudState = {
      score: this.score,
      hiScore: this.hiScore,
      lives: this.lives,
      sector: this.sector,
      phase: this.phase,
      bombReady: this.bomb === null,
      shots: POWER_LEVELS[this.power],
      powerLevel: this.power,
    };
    const key = JSON.stringify(s);
    if (force || key !== this.lastHud) {
      this.lastHud = key;
      this.onHud(s);
    }
  }

  private addScore(n: number) {
    this.score += n;
    if (this.score > this.hiScore) this.hiScore = this.score;
    if (this.score >= this.nextExtend) {
      this.nextExtend += EXTEND_EVERY;
      this.lives++;
      this.banner = { text: "1UP", sub: "EXTRA SHIP", life: 1.5, color: "#7CFC9A" };
      this.sfx("extend");
    }
  }

  // ───────────────────────── 업데이트 ─────────────────────────
  update(dt: number) {
    dt = Math.min(dt, 1 / 30);
    this.time += dt;

    if (this.phase === "paused") return;

    const sy = SCROLL_SPEED * dt;
    this.scroll += this.phase === "title" ? sy * 1.5 : sy;

    this.updateEffects(dt, sy);
    if (this.phase !== "playing") return;

    this.sectorTime += dt;
    this.updatePlayer(dt);
    this.updateBomb(dt, sy);
    this.updateShots(dt);
    this.spawn(dt);
    this.updateAir(dt);
    this.updateGround(dt, sy);
    this.updateBoss(dt);
    this.updateItems(dt);
    this.collide();

    if (this.sectorClearT > 0) {
      this.sectorClearT -= dt;
      if (this.sectorClearT <= 0) this.nextSector();
    }
    this.emitHud();
  }

  private updateEffects(dt: number, sy: number) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.rings) {
      r.life -= dt;
      r.r += (r.max - r.r) * Math.min(1, dt * 10);
      if (r.ground) r.y += sy;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const d of this.decals) d.y += sy;
    this.decals = this.decals.filter((d) => d.y < H + 30);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
    this.shake = Math.max(0, this.shake - dt * 12);
  }

  private updatePlayer(dt: number) {
    if (!this.alive) {
      this.respawnT -= dt;
      if (this.respawnT <= 0) {
        if (this.lives <= 0) {
          this.phase = "gameover";
          this.emitHud(true);
          return;
        }
        this.alive = true;
        this.px = W / 2;
        this.py = H - 70;
        this.invuln = 2.5;
      }
      return;
    }
    this.invuln = Math.max(0, this.invuln - dt);

    let dx = 0;
    let dy = 0;
    if (this.input.left) dx -= 1;
    if (this.input.right) dx += 1;
    if (this.input.up) dy -= 1;
    if (this.input.down) dy += 1;
    if (dx && dy) {
      dx *= Math.SQRT1_2;
      dy *= Math.SQRT1_2;
    }
    let mx = dx * PLAYER_SPEED * dt;
    let my = dy * PLAYER_SPEED * dt;

    if (this.pointerTarget) {
      const tx = this.pointerTarget.x - this.px;
      const ty = this.pointerTarget.y - this.py;
      const d = Math.hypot(tx, ty);
      const step = PLAYER_SPEED * 1.4 * dt;
      if (d > 1) {
        mx = (tx / d) * Math.min(step, d);
        my = (ty / d) * Math.min(step, d);
        dx = Math.sign(tx) * Math.min(1, Math.abs(tx) / 20);
      }
    }
    this.px = Math.max(14, Math.min(W - 14, this.px + mx));
    this.py = Math.max(RETICLE_DIST + 20, Math.min(H - 22, this.py + my));
    this.bankTilt += (dx - this.bankTilt) * Math.min(1, dt * 10);

    this.fireCd -= dt;
    const firing = this.input.fire || this.pointerTarget !== null;
    if (firing && this.fireCd <= 0) {
      this.fireCd = FIRE_COOLDOWN;
      for (const p of SHOT_PATTERNS[this.power]) {
        this.shots.push({
          x: this.px + p.dx,
          y: this.py - 10,
          vx: Math.sin(p.a) * 560,
          vy: -Math.cos(p.a) * 560,
          r: 3,
        });
      }
      this.shotToggle = !this.shotToggle;
      if (this.shotToggle) this.sfx("shot");
    }
    if (this.input.bomb && !this.bomb) {
      this.sfx("bomb");
      this.bomb = {
        sx: this.px,
        sy: this.py,
        tx: this.px,
        ty: this.py - RETICLE_DIST,
        t: 0,
      };
    }
  }

  private updateBomb(dt: number, sy: number) {
    const b = this.bomb;
    if (!b) return;
    b.t += dt;
    b.ty += sy;
    if (b.t >= BOMB_TIME) {
      this.explodeBomb(b.tx, b.ty);
      this.bomb = null;
    }
  }

  private explodeBomb(x: number, y: number) {
    this.rings.push({ x, y, r: 2, max: 22, life: 0.35, ground: true });
    this.burst(x, y, 10, ["#ffcc55", "#ff7a33", "#888"], 60, 0.4);
    this.sfx("boom");
    const R = 18;
    let hit = false;
    for (const g of this.ground) {
      if (g.hp > 0 && dist2(x, y, g.x, g.y) < (R + g.r) ** 2) {
        g.hp--;
        hit = true;
        if (g.hp <= 0) this.killGround(g);
      }
    }
    const boss = this.boss;
    if (boss && (boss.state === "fight" || boss.state === "enter")) {
      if (dist2(x, y, boss.x, boss.y) < 22 ** 2) {
        boss.coreHp--;
        boss.coreFlash = 0.15;
        hit = true;
        this.addScore(200);
        if (boss.coreHp <= 0) this.killBoss();
      }
    }
    if (!hit) this.decals.push({ x, y, r: 7 });
  }

  private updateShots(dt: number) {
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.shots = this.shots.filter((s) => s.y > -10 && s.x > -10 && s.x < W + 10);
    for (const s of this.enemyShots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.enemyShots = this.enemyShots.filter(
      (s) => s.x > -10 && s.x < W + 10 && s.y > -10 && s.y < H + 10,
    );
  }

  private fireAt(x: number, y: number, speed: number, offset = 0) {
    if (!this.alive) return;
    const a = Math.atan2(this.py - y, this.px - x) + offset;
    this.enemyShots.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 3.5,
    });
  }

  private get bulletSpeed() {
    return 120 + this.sector * 12;
  }

  // ───────────────────────── 스폰 ─────────────────────────
  private spawn(dt: number) {
    const bossActive = this.boss !== null || this.sectorClearT > 0;
    if (!this.bossSpawned && this.sectorTime > BOSS_AT) {
      this.bossSpawned = true;
      this.spawnBoss();
    } else if (
      !this.bossSpawned &&
      !this.warned &&
      this.sectorTime > BOSS_AT - 3
    ) {
      this.warned = true;
      this.banner = { text: "WARNING", sub: "FORTRESS APPROACHING", life: 3, color: "#ff5a5a" };
      this.sfx("warning");
    }

    // 화면이 넓어진 만큼 스폰 간격을 줄임
    const L = this.sector;
    this.airTimer -= dt;
    if (this.airTimer <= 0) {
      this.airTimer =
        Math.max(0.45, 1.3 - 0.12 * L) * (bossActive ? 2.5 : 1) * rand(0.7, 1.3);
      this.spawnAir();
    }
    this.groundTimer -= dt;
    if (this.groundTimer <= 0) {
      this.groundTimer =
        Math.max(0.6, 1.5 - 0.1 * L) * (bossActive ? 3 : 1) * rand(0.6, 1.4);
      this.spawnGround();
    }
  }

  private makeAir(kind: AirKind, x: number, y: number): AirEnemy {
    const base: AirEnemy = {
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      baseX: x,
      hp: 1,
      r: 10,
      t: 0,
      score: 100,
      fireCd: rand(0.8, 1.6),
      fired: false,
      hitFlash: 0,
      group: 0,
    };
    if (kind === "diver") base.score = 150;
    if (kind === "weaver") base.score = 80;
    if (kind === "gunship") {
      base.hp = 6 + this.sector * 2;
      base.r = 17;
      base.score = 800;
      base.fireCd = 1.2;
    }
    return base;
  }

  private spawnAir() {
    const roll = Math.random();
    const L = this.sector;
    if (L >= 2 && roll < 0.1 && !this.air.some((a) => a.kind === "gunship")) {
      this.air.push(this.makeAir("gunship", rand(60, W - 60), -30));
    } else if (roll < 0.4) {
      const n = 2 + Math.floor(Math.random() * 2);
      const cx = rand(60, W - 60);
      for (let i = 0; i < n; i++) {
        this.air.push(this.makeAir("spinner", cx + (i - (n - 1) / 2) * 34, -20 - i * 18));
      }
    } else if (roll < 0.7) {
      this.air.push(this.makeAir("diver", rand(30, W - 30), -20));
    } else {
      // 편대: 5기를 전부 격추하면 마지막 기체 위치에 파워업 아이템
      const fromLeft = Math.random() < 0.5;
      const y0 = rand(40, 180);
      const group = this.nextGroup++;
      this.groupLeft.set(group, 5);
      for (let i = 0; i < 5; i++) {
        const e = this.makeAir("weaver", fromLeft ? -20 - i * 30 : W + 20 + i * 30, y0);
        e.vx = fromLeft ? 160 : -160;
        e.baseX = y0; // weaver는 baseX를 기준 y로 사용
        e.group = group;
        this.air.push(e);
      }
    }
  }

  private spawnGround() {
    const roll = Math.random();
    let kind: GroundKind = "turret";
    if (roll < 0.35) kind = "turret";
    else if (roll < 0.65) kind = "tank";
    else if (roll < 0.82) kind = "radar";
    else kind = "bunker";

    const y = -18;
    const row = Math.floor((this.scroll + H - y) / TILE);
    for (let tries = 0; tries < 8; tries++) {
      const col = 1 + Math.floor(Math.random() * (Math.floor(W / TILE) - 2));
      if (terrainAt(col, row) === "water") continue;
      const x = col * TILE + TILE / 2;
      const g: GroundEnemy = {
        kind,
        x,
        y,
        vx: 0,
        hp: 1,
        r: 10,
        score: 200,
        fireCd: rand(1.0, 2.5),
        t: 0,
      };
      if (kind === "tank") {
        g.vx = (Math.random() < 0.5 ? -1 : 1) * rand(15, 30);
        g.score = 300;
      } else if (kind === "radar") {
        g.score = 400;
      } else if (kind === "bunker") {
        g.hp = 2;
        g.r = 13;
        g.score = 600;
      }
      this.ground.push(g);
      return;
    }
  }

  private spawnBoss() {
    this.boss = {
      x: W / 2,
      y: -90,
      t: 0,
      state: "enter",
      coreHp: 6 + this.sector * 2,
      coreFlash: 0,
      dieT: 0,
      turrets: [
        { dx: -46, dy: -26, hp: 18 + this.sector * 4, cd: 1.5, flash: 0 },
        { dx: 46, dy: -26, hp: 18 + this.sector * 4, cd: 2.0, flash: 0 },
        { dx: -46, dy: 26, hp: 18 + this.sector * 4, cd: 2.5, flash: 0 },
        { dx: 46, dy: 26, hp: 18 + this.sector * 4, cd: 3.0, flash: 0 },
      ],
    };
  }

  private nextSector() {
    this.sector++;
    this.sectorTime = 0;
    this.bossSpawned = false;
    this.warned = false;
    this.banner = { text: `SECTOR ${this.sector}`, sub: "GET READY", life: 2.5, color: "#ffffff" };
    this.sfx("sector");
  }

  // ───────────────────────── 파워업 아이템 ─────────────────────────
  private dropItem(x: number, y: number) {
    this.items.push({ x, y, t: 0, vx: (Math.random() < 0.5 ? -1 : 1) * 60 });
  }

  private updateItems(dt: number) {
    for (const it of this.items) {
      it.t += dt;
      it.y += 45 * dt;
      it.x += it.vx * dt;
      if (it.x < 16 || it.x > W - 16) it.vx *= -1;
    }
    this.items = this.items.filter((it) => it.y < H + 20);
  }

  private collectItem(it: Item) {
    it.y = H + 100;
    if (this.power < POWER_LEVELS.length - 1) {
      this.power++;
      const n = POWER_LEVELS[this.power];
      this.banner = {
        text: "POWER UP",
        sub: `${n} SHOTS${this.power === POWER_LEVELS.length - 1 ? " · MAX" : ""}`,
        life: 1.2,
        color: "#5ad1ff",
      };
    } else {
      this.addScore(2000);
      this.banner = { text: "+2000", sub: "MAX POWER", life: 1, color: "#5ad1ff" };
    }
    this.burst(it.x, it.y, 14, ["#5ad1ff", "#ffffff", "#b3f0ff"], 90, 0.5);
    this.sfx("powerup");
  }

  // ───────────────────────── 적 업데이트 ─────────────────────────
  private updateAir(dt: number) {
    const spd = this.bulletSpeed;
    for (const e of this.air) {
      e.t += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      switch (e.kind) {
        case "spinner": {
          if (e.t < 3.2) {
            e.y += 75 * dt;
            e.x = e.baseX + Math.sin(e.t * 3) * 36;
          } else {
            e.y -= 110 * dt;
            e.x += Math.sin(e.t * 3) * 40 * dt;
          }
          if (!e.fired && e.t > 1.3) {
            e.fired = true;
            if (Math.random() < 0.6 + this.sector * 0.05) this.fireAt(e.x, e.y, spd);
          }
          break;
        }
        case "diver": {
          if (e.vy === 0 && e.vx === 0) {
            e.y += 120 * dt;
            if (e.y > 70) {
              const a = Math.atan2(this.py - e.y, this.px - e.x);
              const s = 210 + this.sector * 10;
              e.vx = Math.cos(a) * s;
              e.vy = Math.max(60, Math.sin(a) * s);
              if (Math.random() < 0.5) this.fireAt(e.x, e.y, spd);
            }
          } else {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
          }
          break;
        }
        case "weaver": {
          e.x += e.vx * dt;
          e.y = e.baseX + Math.sin(e.t * 4) * 22 + e.t * 28;
          e.fireCd -= dt;
          if (!e.fired && e.fireCd <= 0 && e.x > 20 && e.x < W - 20) {
            e.fired = true;
            if (Math.random() < 0.35) this.fireAt(e.x, e.y, spd);
          }
          break;
        }
        case "gunship": {
          if (e.t < 2) e.y += 55 * dt;
          else if (e.t < 8) {
            e.x += Math.sin(e.t * 1.2) * 30 * dt;
            e.fireCd -= dt;
            if (e.fireCd <= 0) {
              e.fireCd = 1.3;
              for (const o of [-0.25, 0, 0.25]) this.fireAt(e.x, e.y + 10, spd, o);
            }
          } else e.y += 90 * dt;
          break;
        }
      }
    }
    this.air = this.air.filter(
      (e) => e.hp > 0 && e.y < H + 40 && e.y > -80 && e.x > -200 && e.x < W + 200,
    );
  }

  private updateGround(dt: number, sy: number) {
    const spd = this.bulletSpeed * 0.9;
    for (const g of this.ground) {
      g.t += dt;
      g.y += sy;
      if (g.kind === "tank") {
        g.x += g.vx * dt;
        if (g.x < 14 || g.x > W - 14) g.vx *= -1;
        if (Math.random() < dt * 0.3) g.vx *= -1;
      }
      if (g.kind === "turret" || g.kind === "tank") {
        g.fireCd -= dt;
        const onScreen = g.y > 20 && g.y < H - 140;
        if (g.fireCd <= 0 && onScreen) {
          g.fireCd = rand(1.6, 3.2) / (1 + this.sector * 0.1);
          if (dist2(g.x, g.y, this.px, this.py) > 90 ** 2) this.fireAt(g.x, g.y, spd);
        }
      }
    }
    this.ground = this.ground.filter((g) => g.hp > 0 && g.y < H + 30);
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    b.t += dt;
    b.coreFlash = Math.max(0, b.coreFlash - dt);
    for (const t of b.turrets) t.flash = Math.max(0, t.flash - dt);

    if (b.state === "enter") {
      b.y += 45 * dt;
      if (b.y >= 140) {
        b.y = 140;
        b.state = "fight";
        b.t = 0;
      }
    } else if (b.state === "fight") {
      b.x = W / 2 + Math.sin(b.t * 0.5) * 220;
      const spd = this.bulletSpeed;
      for (const t of b.turrets) {
        if (t.hp <= 0) continue;
        t.cd -= dt;
        if (t.cd <= 0) {
          t.cd = rand(1.4, 2.4) / (1 + this.sector * 0.08);
          const tx = b.x + t.dx;
          const ty = b.y + t.dy;
          for (const o of [-0.18, 0, 0.18]) this.fireAt(tx, ty, spd, o);
        }
      }
      // 코어에서 주기적으로 원형 탄막
      if (Math.floor(b.t / 4) !== Math.floor((b.t - dt) / 4)) {
        const n = 10 + this.sector * 2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + b.t;
          this.enemyShots.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * spd * 0.7,
            vy: Math.sin(a) * spd * 0.7,
            r: 3.5,
          });
        }
      }
      if (b.t > 40) {
        b.state = "leave";
        this.banner = { text: "ESCAPED", life: 2, color: "#ffb84d" };
      }
    } else if (b.state === "leave") {
      b.y -= 70 * dt;
      if (b.y < -120) {
        this.boss = null;
        this.sectorClearT = 2;
      }
    } else if (b.state === "dying") {
      b.dieT -= dt;
      if (Math.random() < dt * 25) {
        this.burst(b.x + rand(-60, 60), b.y + rand(-50, 50), 8, ["#fff", "#ffcc55", "#ff5a33"], 90, 0.5);
      }
      if (b.dieT <= 0) {
        this.rings.push({ x: b.x, y: b.y, r: 10, max: 140, life: 0.6, ground: false });
        this.burst(b.x, b.y, 60, ["#fff", "#ffcc55", "#ff5a33", "#999"], 220, 1.2);
        this.decals.push({ x: b.x, y: b.y, r: 34 });
        this.shake = 6;
        this.boss = null;
        this.sectorClearT = 3;
      }
    }
  }

  // ───────────────────────── 충돌 ─────────────────────────
  private collide() {
    // 플레이어 탄 → 공중 적 / 보스 포대
    for (const s of this.shots) {
      for (const e of this.air) {
        if (e.hp > 0 && dist2(s.x, s.y, e.x, e.y) < (e.r + s.r) ** 2) {
          e.hp--;
          e.hitFlash = 0.06;
          s.y = -100;
          if (e.hp <= 0) this.killAir(e);
          else this.sfx("hit");
          break;
        }
      }
      const b = this.boss;
      if (b && s.y > 0 && (b.state === "fight" || b.state === "enter")) {
        for (const t of b.turrets) {
          if (t.hp > 0 && dist2(s.x, s.y, b.x + t.dx, b.y + t.dy) < 13 ** 2) {
            t.hp--;
            t.flash = 0.06;
            s.y = -100;
            if (t.hp <= 0) {
              this.addScore(1000);
              this.burst(b.x + t.dx, b.y + t.dy, 18, ["#fff", "#ffcc55", "#ff7a33"], 120, 0.6);
              this.shake = 3;
              this.sfx("boom");
              this.dropItem(b.x + t.dx, b.y + t.dy);
            } else this.sfx("hit");
            break;
          }
        }
      }
    }
    this.shots = this.shots.filter((s) => s.y > -10 && s.x > -10 && s.x < W + 10);

    if (!this.alive) return;
    // 아이템 획득 (무적 중에도 가능)
    for (const it of this.items) {
      if (dist2(it.x, it.y, this.px, this.py) < 20 ** 2) this.collectItem(it);
    }

    if (this.invuln > 0) return;
    const HIT_R = 4;
    for (const s of this.enemyShots) {
      if (dist2(s.x, s.y, this.px, this.py) < (s.r + HIT_R) ** 2) {
        this.killPlayer();
        return;
      }
    }
    for (const e of this.air) {
      if (dist2(e.x, e.y, this.px, this.py) < (e.r * 0.7 + HIT_R + 3) ** 2) {
        e.hp = 0;
        this.killAir(e);
        this.killPlayer();
        return;
      }
    }
  }

  private killAir(e: AirEnemy) {
    this.addScore(e.score);
    const big = e.kind === "gunship";
    this.burst(e.x, e.y, big ? 30 : 12, ["#fff", "#ffdd66", "#ff7a33"], big ? 160 : 110, big ? 0.8 : 0.5);
    this.rings.push({ x: e.x, y: e.y, r: 2, max: big ? 34 : 16, life: 0.25, ground: false });
    if (big) this.shake = 4;
    this.sfx(big ? "bigBoom" : "boom");

    // 아이템 드롭: 건십은 항상, 편대는 전멸 시, 그 외 낮은 확률
    if (big) this.dropItem(e.x, e.y);
    else if (e.group) {
      const left = (this.groupLeft.get(e.group) ?? 1) - 1;
      this.groupLeft.set(e.group, left);
      if (left <= 0) {
        this.groupLeft.delete(e.group);
        this.dropItem(e.x, e.y);
        this.addScore(500);
      }
    } else if (Math.random() < 0.05) this.dropItem(e.x, e.y);
  }

  private killGround(g: GroundEnemy) {
    this.addScore(g.score);
    this.burst(g.x, g.y, 16, ["#ffcc55", "#ff6a33", "#555", "#333"], 90, 0.7);
    this.decals.push({ x: g.x, y: g.y, r: g.r + 2 });
    // 레이더·벙커를 폭격하면 일정 확률로 아이템
    if ((g.kind === "radar" && Math.random() < 0.4) || (g.kind === "bunker" && Math.random() < 0.6)) {
      this.dropItem(g.x, g.y);
    }
  }

  private killBoss() {
    const b = this.boss;
    if (!b) return;
    b.state = "dying";
    b.dieT = 1.6;
    this.enemyShots = [];
    const bonus = 5000 * this.sector;
    this.addScore(bonus);
    this.banner = { text: "FORTRESS DESTROYED", sub: `BONUS ${bonus}`, life: 3, color: "#7CFC9A" };
    this.sfx("bigBoom");
    this.dropItem(b.x, b.y);
  }

  private killPlayer() {
    this.alive = false;
    this.lives--;
    this.respawnT = 1.6;
    this.bomb = null;
    this.burst(this.px, this.py, 40, ["#fff", "#9ad8ff", "#ffcc55", "#ff5a33"], 180, 1);
    this.rings.push({ x: this.px, y: this.py, r: 4, max: 50, life: 0.4, ground: false });
    this.enemyShots = [];
    this.shake = 6;
    this.power = Math.max(0, this.power - 1); // 격추되면 파워 1단계 하락
    this.sfx("death");
    this.emitHud(true);
  }

  private burst(x: number, y: number, n: number, colors: string[], speed: number, life: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * rand(0.5, 1),
        max: life,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: rand(1.5, 3.5),
      });
    }
  }

  // ───────────────────────── 렌더링 ─────────────────────────
  render(ctx: CanvasRenderingContext2D) {
    ctx.save();
    if (this.shake > 0) {
      ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
    }
    drawTerrain(ctx, this.scroll, W, H, this.time);

    for (const d of this.decals) {
      ctx.fillStyle = "rgba(20,15,10,0.55)";
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(60,40,20,0.5)";
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.2, d.y - d.r * 0.2, d.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const g of this.ground) this.drawGround(ctx, g);
    if (this.boss) this.drawBoss(ctx, this.boss);
    for (const r of this.rings.filter((r) => r.ground)) this.drawRing(ctx, r);

    if (this.bomb) this.drawBomb(ctx, this.bomb);

    // 공중 물체 그림자
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    for (const e of this.air) {
      ctx.beginPath();
      ctx.ellipse(e.x + 14, e.y + 22, e.r * 0.8, e.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.alive && this.phase !== "title") {
      ctx.beginPath();
      ctx.ellipse(this.px + 16, this.py + 26, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of this.air) this.drawAir(ctx, e);
    for (const it of this.items) this.drawItem(ctx, it);

    ctx.fillStyle = "#fff6a8";
    for (const s of this.shots) {
      ctx.fillRect(s.x - 1.5, s.y - 6, 3, 12);
    }

    if (this.alive && this.phase !== "title") {
      const blink = this.invuln > 0 && Math.floor(this.time * 16) % 2 === 0;
      if (!blink) this.drawPlayer(ctx);
      this.drawReticle(ctx);
    }

    for (const s of this.enemyShots) {
      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r - 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const r of this.rings.filter((r) => !r.ground)) this.drawRing(ctx, r);
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.phase !== "title") this.drawHud(ctx);
    if (this.banner && this.phase === "playing") this.drawBanner(ctx, this.banner);
  }

  private drawItem(ctx: CanvasRenderingContext2D, it: Item) {
    ctx.save();
    ctx.translate(it.x, it.y);
    // 빛나는 후광
    const glow = 0.35 + Math.sin(it.t * 8) * 0.2;
    ctx.fillStyle = `rgba(90,209,255,${glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    // 캡슐 (좌우로 회전하는 느낌)
    const sx = Math.abs(Math.cos(it.t * 3)) * 0.6 + 0.4;
    ctx.scale(sx, 1);
    ctx.fillStyle = "#1b6fa8";
    ctx.strokeStyle = "#e6f8ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -10, 20, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("P", it.x, it.y + 1);
  }

  private drawRing(ctx: CanvasRenderingContext2D, r: Ring) {
    ctx.strokeStyle = `rgba(255,220,150,${Math.max(0, r.life * 2.5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.px, this.py);
    const sx = 1 - Math.abs(this.bankTilt) * 0.25;
    ctx.scale(sx, 1);
    // 엔진 불꽃
    const f = 4 + Math.random() * 4;
    ctx.fillStyle = "#ffb347";
    ctx.beginPath();
    ctx.moveTo(-3, 11);
    ctx.lineTo(0, 11 + f + 4);
    ctx.lineTo(3, 11);
    ctx.fill();
    // 본체
    ctx.fillStyle = "#e8ecf3";
    ctx.strokeStyle = "#6c7891";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(4, -4);
    ctx.lineTo(14, 5);
    ctx.lineTo(14, 9);
    ctx.lineTo(4, 7);
    ctx.lineTo(3, 12);
    ctx.lineTo(-3, 12);
    ctx.lineTo(-4, 7);
    ctx.lineTo(-14, 9);
    ctx.lineTo(-14, 5);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 날개 줄무늬
    ctx.fillStyle = "#e0465a";
    ctx.fillRect(-13, 5, 4, 3);
    ctx.fillRect(9, 5, 4, 3);
    // 조종석
    ctx.fillStyle = "#3fa9f5";
    ctx.beginPath();
    ctx.ellipse(0, -3, 2.4, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private reticleTarget(): boolean {
    const rx = this.px;
    const ry = this.py - RETICLE_DIST;
    if (this.ground.some((g) => dist2(rx, ry, g.x, g.y) < (g.r + 8) ** 2)) return true;
    const b = this.boss;
    return !!b && b.state === "fight" && dist2(rx, ry, b.x, b.y) < 24 ** 2;
  }

  private drawReticle(ctx: CanvasRenderingContext2D) {
    const x = this.px;
    const y = this.py - RETICLE_DIST;
    const locked = this.reticleTarget();
    const on = !locked || Math.floor(this.time * 10) % 2 === 0;
    ctx.strokeStyle = locked ? (on ? "#ff3355" : "#ffffff") : "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.5;
    const s = 9;
    ctx.beginPath();
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      ctx.moveTo(x + dx * s, y + dy * s - dy * 4);
      ctx.lineTo(x + dx * s, y + dy * s);
      ctx.lineTo(x + dx * s - dx * 4, y + dy * s);
    }
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }

  private drawBomb(ctx: CanvasRenderingContext2D, b: Bomb) {
    const k = Math.min(1, b.t / BOMB_TIME);
    const x = b.sx + (b.tx - b.sx) * k;
    const y = b.sy + (b.ty - b.sy) * k;
    const size = 4.5 - k * 2.5;
    ctx.fillStyle = "#2b2b2b";
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawAir(ctx: CanvasRenderingContext2D, e: AirEnemy) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.hitFlash > 0;
    switch (e.kind) {
      case "spinner": {
        ctx.rotate(e.t * 6);
        ctx.fillStyle = flash ? "#fff" : "#b8c2d6";
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#56627a";
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillRect(-2, -10, 4, 6);
        }
        ctx.fillStyle = "#ff6b6b";
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "diver": {
        const a = e.vx || e.vy ? Math.atan2(e.vy, e.vx) - Math.PI / 2 : 0;
        ctx.rotate(a);
        ctx.fillStyle = flash ? "#fff" : "#c2413a";
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.lineTo(10, -8);
        ctx.lineTo(0, -3);
        ctx.lineTo(-10, -8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(-1.5, -2, 3, 6);
        break;
      }
      case "weaver": {
        ctx.fillStyle = flash ? "#fff" : "#4fb38a";
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1f5c46";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "gunship": {
        ctx.fillStyle = flash ? "#fff" : "#6d5a8f";
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(18, 4);
        ctx.lineTo(14, -14);
        ctx.lineTo(-14, -14);
        ctx.lineTo(-18, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#3b2f52";
        ctx.fillRect(-10, -10, 20, 6);
        ctx.fillStyle = `rgba(255,120,80,${0.6 + Math.sin(e.t * 10) * 0.4})`;
        ctx.beginPath();
        ctx.arc(0, 4, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  private drawGround(ctx: CanvasRenderingContext2D, g: GroundEnemy) {
    ctx.save();
    ctx.translate(g.x, g.y);
    const aim = Math.atan2(this.py - g.y, this.px - g.x);
    switch (g.kind) {
      case "turret": {
        ctx.fillStyle = "#5d6470";
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#8a929e";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(aim);
        ctx.fillStyle = "#3a3f47";
        ctx.fillRect(2, -2, 12, 4);
        break;
      }
      case "tank": {
        ctx.fillStyle = "#3d3d2a";
        ctx.fillRect(-11, -9, 22, 4);
        ctx.fillRect(-11, 5, 22, 4);
        ctx.fillStyle = "#6b6b3a";
        ctx.fillRect(-9, -6, 18, 12);
        ctx.rotate(aim);
        ctx.fillStyle = "#4e4e2a";
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(2, -1.5, 11, 3);
        break;
      }
      case "bunker": {
        ctx.fillStyle = "#7d7a70";
        ctx.fillRect(-13, -13, 26, 26);
        ctx.fillStyle = "#5f5c53";
        ctx.fillRect(-13, 9, 26, 4);
        ctx.fillStyle = g.hp > 1 ? "#a8a496" : "#8a5a4a";
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2a2a2a";
        ctx.fillRect(-6, -1, 12, 2);
        break;
      }
      case "radar": {
        ctx.fillStyle = "#6a6f78";
        ctx.fillRect(-8, -8, 16, 16);
        ctx.rotate(g.t * 2);
        ctx.strokeStyle = "#d6dbe3";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 9, -0.9, 0.9);
        ctx.stroke();
        ctx.fillStyle = "#e04a4a";
        ctx.fillRect(-1.5, -1.5, 3, 3);
        break;
      }
    }
    ctx.restore();
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: Boss) {
    ctx.save();
    ctx.translate(b.x, b.y);
    // 그림자
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(12, 20, 74, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    // 본체 (팔각형 요새)
    const outer = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 0.85);
      }
      ctx.closePath();
    };
    ctx.fillStyle = "#4a515e";
    outer(66);
    ctx.fill();
    ctx.fillStyle = "#6c7585";
    outer(56);
    ctx.fill();
    ctx.strokeStyle = "#3a404b";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 64, Math.sin(a) * 48);
      ctx.stroke();
    }
    // 코어 (폭탄으로만 파괴)
    const pulse = 0.5 + Math.sin(this.time * 6) * 0.5;
    ctx.fillStyle = "#2a2e36";
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.coreFlash > 0 ? "#fff" : `rgb(${200 + pulse * 55},${40 + pulse * 40},60)`;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    // 포대 (사격으로 파괴)
    for (const t of b.turrets) {
      ctx.save();
      ctx.translate(t.dx, t.dy);
      if (t.hp > 0) {
        ctx.fillStyle = t.flash > 0 ? "#fff" : "#8c96a8";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(Math.atan2(this.py - (b.y + t.dy), this.px - (b.x + t.dx)));
        ctx.fillStyle = "#2f343d";
        ctx.fillRect(3, -2.5, 12, 5);
      } else {
        ctx.fillStyle = "#2a2522";
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawHud(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, W, 22);
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.fillText(`SCORE ${String(this.score).padStart(7, "0")}`, 8, 11);
    ctx.textAlign = "right";
    ctx.fillText(`HI ${String(this.hiScore).padStart(7, "0")}`, W - 8, 11);
    // 남은 기체
    for (let i = 0; i < Math.min(this.lives, 6); i++) {
      const x = 12 + i * 14;
      const y = H - 12;
      ctx.fillStyle = "#e8ecf3";
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 5, y + 4);
      ctx.lineTo(x - 5, y + 4);
      ctx.closePath();
      ctx.fill();
    }
    // 파워 게이지
    ctx.textAlign = "right";
    ctx.fillStyle = "#5ad1ff";
    ctx.fillText(`SHOT x${POWER_LEVELS[this.power]}`, W - 8 - POWER_LEVELS.length * 14, H - 12);
    for (let i = 0; i < POWER_LEVELS.length; i++) {
      ctx.fillStyle = i <= this.power ? "#5ad1ff" : "rgba(255,255,255,0.25)";
      ctx.fillRect(W - 8 - (POWER_LEVELS.length - i) * 14 + 3, H - 18, 10, 12);
    }
    // 보스 체력
    const b = this.boss;
    if (b && (b.state === "fight" || b.state === "enter")) {
      const max = 6 + this.sector * 2;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(W / 2 - 60, 28, 120, 6);
      ctx.fillStyle = "#ff5a5a";
      ctx.fillRect(W / 2 - 60, 28, (120 * b.coreHp) / max, 6);
    }
  }

  private drawBanner(ctx: CanvasRenderingContext2D, b: Banner) {
    const a = Math.min(1, b.life * 2);
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 26px ui-monospace, monospace";
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillText(b.text, W / 2 + 2, H * 0.4 + 2);
    ctx.fillStyle = b.color;
    ctx.fillText(b.text, W / 2, H * 0.4);
    if (b.sub) {
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.fillStyle = "#fff";
      ctx.fillText(b.sub, W / 2, H * 0.4 + 26);
    }
    ctx.globalAlpha = 1;
  }
}
