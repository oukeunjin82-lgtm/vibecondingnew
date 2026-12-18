// Web Audio로 합성하는 효과음 (외부 음원 파일 없음)

export type Sfx =
  | "shot"
  | "bomb"
  | "boom"
  | "bigBoom"
  | "hit"
  | "powerup"
  | "death"
  | "warning"
  | "extend"
  | "sector";

const THROTTLE: Partial<Record<Sfx, number>> = {
  shot: 0.09,
  hit: 0.05,
  boom: 0.04,
};

export class SoundFx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last: Partial<Record<Sfx, number>> = {};
  muted = false;

  /** 브라우저 자동재생 정책 때문에 사용자 입력(클릭/키) 안에서 호출해야 함 */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.35;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.35, this.ctx.currentTime, 0.02);
    }
  }

  play(name: Sfx) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const th = THROTTLE[name];
    if (th && now - (this.last[name] ?? -1) < th) return;
    this.last[name] = now;

    switch (name) {
      case "shot":
        this.tone("square", 900, 420, 0.05, 0.035);
        break;
      case "hit":
        this.tone("square", 220, 160, 0.03, 0.03);
        break;
      case "bomb":
        this.tone("sine", 1300, 260, 0.45, 0.07);
        break;
      case "boom":
        this.noise(0.3, 0.35, 2200, 200);
        this.tone("sine", 140, 40, 0.25, 0.25);
        break;
      case "bigBoom":
        this.noise(1.1, 0.55, 1600, 80);
        this.tone("sine", 90, 28, 0.9, 0.4);
        break;
      case "powerup":
        [523, 659, 784, 1046, 1318].forEach((f, i) =>
          this.tone("square", f, f, 0.07, 0.06, i * 0.06),
        );
        break;
      case "death":
        this.noise(0.9, 0.5, 2500, 100);
        this.tone("sawtooth", 420, 50, 0.8, 0.15);
        break;
      case "warning":
        for (let i = 0; i < 6; i++) {
          this.tone("triangle", i % 2 ? 440 : 660, i % 2 ? 440 : 660, 0.22, 0.12, i * 0.25);
        }
        break;
      case "extend":
        [784, 988, 1175, 1568].forEach((f, i) => this.tone("square", f, f, 0.1, 0.06, i * 0.09));
        break;
      case "sector":
        [392, 523, 659].forEach((f, i) => this.tone("triangle", f, f, 0.14, 0.1, i * 0.12));
        break;
    }
  }

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    delay = 0,
  ) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, fromHz: number, toHz: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(fromHz, t);
    filter.frequency.exponentialRampToValueAtTime(toHz, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}
