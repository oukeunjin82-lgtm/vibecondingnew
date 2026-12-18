// 절차적 지형 생성: 값 노이즈 기반 타일맵 (물 / 모래 / 초원 / 숲 + 도로)

export const TILE = 24;

export type TerrainKind = "water" | "sand" | "grass" | "forest";

function hash(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

export function terrainAt(col: number, row: number): TerrainKind {
  const n =
    0.65 * valueNoise(col / 7, row / 7) +
    0.35 * valueNoise(col / 3 + 50, row / 3 + 50);
  if (n < 0.38) return "water";
  if (n < 0.44) return "sand";
  if (n < 0.66) return "grass";
  return "forest";
}

export function roadCol(row: number, cols = 15): number {
  const c = Math.floor(cols / 2);
  const amp = Math.max(4, cols * 0.3);
  return c + Math.round(amp * Math.sin(row * 0.04) + 2 * Math.sin(row * 0.13));
}

export function tileDetail(col: number, row: number): number {
  return hash(col + 911, row + 377);
}

const COLORS: Record<TerrainKind, string> = {
  water: "#1d4e89",
  sand: "#c9b37a",
  grass: "#4d7a3a",
  forest: "#2f5a2a",
};

/** scroll: 누적 스크롤 거리(px). 화면 y → 월드 행 = floor((scroll + H - y) / TILE) */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  scroll: number,
  w: number,
  h: number,
  time: number,
) {
  const cols = Math.ceil(w / TILE);
  const firstRow = Math.floor(scroll / TILE);
  const lastRow = Math.floor((scroll + h) / TILE) + 1;

  for (let row = firstRow; row <= lastRow; row++) {
    const y = h - (row * TILE - scroll) - TILE;
    const road = roadCol(row, cols);
    for (let col = 0; col < cols; col++) {
      const kind = terrainAt(col, row);
      const x = col * TILE;
      ctx.fillStyle = COLORS[kind];
      ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
      const d = tileDetail(col, row);

      if (kind === "forest") {
        ctx.fillStyle = "#24481f";
        ctx.beginPath();
        ctx.arc(x + 7 + d * 6, y + 8, 6, 0, Math.PI * 2);
        ctx.arc(x + 16 - d * 4, y + 16, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#3c6e33";
        ctx.beginPath();
        ctx.arc(x + 6 + d * 6, y + 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === "grass" && d > 0.7) {
        ctx.fillStyle = "#5a8a45";
        ctx.fillRect(x + d * 14, y + 6, 3, 3);
        ctx.fillRect(x + 4 + d * 8, y + 15, 2, 2);
      } else if (kind === "water") {
        const wave = Math.sin(time * 2 + col * 0.9 + row * 0.7);
        if (wave > 0.55) {
          ctx.fillStyle = "#3a6fae";
          ctx.fillRect(x + 4 + d * 8, y + 10, 8, 2);
        }
      } else if (kind === "sand" && d > 0.6) {
        ctx.fillStyle = "#b39d66";
        ctx.fillRect(x + d * 16, y + 12, 2, 2);
      }

      if (col === road) {
        if (kind === "water") {
          // 다리
          ctx.fillStyle = "#7a5a3a";
          ctx.fillRect(x + 3, y, TILE - 6, TILE + 0.5);
          ctx.fillStyle = "#5c4129";
          ctx.fillRect(x + 3, y, 2, TILE + 0.5);
          ctx.fillRect(x + TILE - 5, y, 2, TILE + 0.5);
        } else {
          ctx.fillStyle = "#6b6b6b";
          ctx.fillRect(x + 3, y, TILE - 6, TILE + 0.5);
          if (row % 2 === 0) {
            ctx.fillStyle = "#d8d0a0";
            ctx.fillRect(x + TILE / 2 - 1, y + 4, 2, 10);
          }
        }
      }
    }
  }
}
