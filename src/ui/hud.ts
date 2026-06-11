/**
 * HUD 與疊層畫面：分數、連擊倍率、HP 愛心、受傷紅暈，
 * 以及 TITLE / GAMEOVER 疊層。
 */
import { CENTER_X, COLORS, HEIGHT, WIDTH } from "../config.ts";

export interface HudState {
  score: number;
  combo: number;
  multiplier: number;
  hp: number;
  maxHp: number;
  speedFrac: number; // 0..1 難度進度
}

function text(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  px: number,
  color: string,
  align: CanvasTextAlign = "left",
  glow = 0,
): void {
  ctx.font = `700 ${px}px "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0;
}

export function drawHud(ctx: CanvasRenderingContext2D, s: HudState): void {
  ctx.save();
  // 分數
  text(ctx, "SCORE", 28, 44, 18, COLORS.dim);
  text(ctx, String(s.score).padStart(6, "0"), 28, 80, 34, COLORS.neon, "left", 12);

  // 連擊 / 倍率（中央上方）
  if (s.combo > 1) {
    text(ctx, `${s.combo} COMBO`, CENTER_X, 50, 24, COLORS.accent, "center", 10);
    text(
      ctx,
      `x${s.multiplier.toFixed(1)}`,
      CENTER_X,
      82,
      28,
      COLORS.locked,
      "center",
      10,
    );
  }

  // HP 愛心（右上）
  const heart = "♥";
  for (let i = 0; i < s.maxHp; i++) {
    const x = WIDTH - 40 - i * 38;
    const filled = s.maxHp - 1 - i < s.hp;
    text(ctx, heart, x, 56, 30, filled ? COLORS.danger : "#3a2535", "center", filled ? 10 : 0);
  }

  // 難度/速度條（右上 HP 下方）
  const bw = 200, bx = WIDTH - 28 - bw, by = 72;
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(bx, by, bw, 8);
  ctx.fillStyle = COLORS.neon;
  ctx.fillRect(bx, by, bw * s.speedFrac, 8);
  text(ctx, "SPEED", bx, by + 28, 13, COLORS.dim);

  ctx.restore();
}

/** 受傷紅暈（intensity 0..1）。 */
export function drawDamageVignette(
  ctx: CanvasRenderingContext2D,
  intensity: number,
): void {
  if (intensity <= 0) return;
  const g = ctx.createRadialGradient(
    CENTER_X,
    HEIGHT / 2,
    HEIGHT * 0.3,
    CENTER_X,
    HEIGHT / 2,
    HEIGHT * 0.75,
  );
  g.addColorStop(0, "rgba(255,45,85,0)");
  g.addColorStop(1, `rgba(255,45,85,${0.55 * intensity})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function center(
  ctx: CanvasRenderingContext2D,
  lines: { str: string; px: number; color: string; glow?: number; gap?: number }[],
  startY: number,
): void {
  let y = startY;
  for (const l of lines) {
    text(ctx, l.str, CENTER_X, y, l.px, l.color, "center", l.glow ?? 0);
    y += (l.gap ?? l.px * 1.6);
  }
}

export function drawTitle(
  ctx: CanvasRenderingContext2D,
  highScore: number,
  time: number,
): void {
  ctx.save();
  ctx.fillStyle = "rgba(5,1,15,0.45)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  center(
    ctx,
    [
      { str: "NEON TYPE", px: 84, color: COLORS.neon, glow: 24, gap: 96 },
      { str: "RACER", px: 84, color: COLORS.locked, glow: 24, gap: 120 },
      { str: "輸入迎面而來的單字，擊碎霓虹看板", px: 22, color: "#cfd0e0", gap: 40 },
      { str: "首字鎖定最近目標，打完整字即擊碎", px: 22, color: COLORS.dim, gap: 70 },
    ],
    180,
  );
  if (highScore > 0) {
    text(ctx, `BEST  ${highScore}`, CENTER_X, 600, 24, COLORS.accent, "center", 10);
  }
  if (Math.floor(time * 2) % 2 === 0) {
    text(ctx, "按任意鍵開始  PRESS ANY KEY", CENTER_X, 660, 26, "#ffffff", "center", 14);
  }
  ctx.restore();
}

export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  score: number,
  highScore: number,
  isNewBest: boolean,
  time: number,
): void {
  ctx.save();
  ctx.fillStyle = "rgba(5,1,15,0.65)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  center(
    ctx,
    [
      { str: "GAME OVER", px: 90, color: COLORS.danger, glow: 24, gap: 130 },
      { str: `SCORE  ${score}`, px: 40, color: COLORS.neon, glow: 12, gap: 56 },
      {
        str: isNewBest ? "★ NEW BEST ★" : `BEST  ${highScore}`,
        px: 28,
        color: COLORS.accent,
        glow: 10,
        gap: 90,
      },
    ],
    220,
  );
  if (Math.floor(time * 2) % 2 === 0) {
    text(ctx, "按 ENTER 重玩  PRESS ENTER", CENTER_X, 620, 26, "#ffffff", "center", 14);
  }
  ctx.restore();
}
