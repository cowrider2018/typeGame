/**
 * HUD 與疊層畫面：分數、連擊倍率、HP 愛心、受傷紅暈，
 * 以及 TITLE / GAMEOVER 疊層。
 */
import { CENTER_X, COLORS, FONTS, HEIGHT, STYLE, WIDTH } from "../config.ts";
import type { Theme } from "../themes.ts";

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
  ctx.font = `${FONTS.weight} ${px}px ${FONTS.ui}`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  // 卡通主題：先描粗黑邊
  if (STYLE.outline > 0) {
    ctx.lineWidth = Math.max(2, px * STYLE.outline);
    ctx.strokeStyle = STYLE.outlineColor;
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow * STYLE.glow;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0;
}

/**
 * 提示列：prefix + 高亮命令字 + suffix，整列置中。
 * 命令字逐字依輸入進度上色（已打=neon、游標=accent、未打=prompt），
 * 沿用遊戲內單字的描邊＋發光；prefix/suffix 維持原本閃爍，
 * 命令字一旦有進度即恆亮，讓玩家看見正在拼出祕密命令。
 */
function commandHint(
  ctx: CanvasRenderingContext2D,
  prefix: string,
  command: string,
  suffix: string,
  progress: number,
  y: number,
  px: number,
  time: number,
): void {
  ctx.font = `${FONTS.weight} ${px}px ${FONTS.ui}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const outlineW = STYLE.outline > 0 ? Math.max(2, px * STYLE.outline) : 0;

  // 整列寬度 → 置中起點
  const cmdW = ctx.measureText(command).width;
  const total = ctx.measureText(prefix).width + cmdW + ctx.measureText(suffix).width;
  let cx = CENTER_X - total / 2;

  const blinkOn = Math.floor(time * 2) % 2 === 0;

  const glyph = (ch: string, color: string, glow: number): void => {
    if (outlineW > 0) {
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = STYLE.outlineColor;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.shadowBlur = 0;
      ctx.strokeText(ch, cx, y);
    }
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = glow * STYLE.glow;
    ctx.fillText(ch, cx, y);
    ctx.shadowBlur = 0;
    cx += ctx.measureText(ch).width;
  };

  // prefix（隨原本閃爍顯示）
  if (blinkOn) glyph(prefix, COLORS.prompt, 14);
  else cx += ctx.measureText(prefix).width;

  // 命令字逐字：有進度即恆亮，否則隨閃爍
  for (let i = 0; i < command.length; i++) {
    if (!blinkOn && progress === 0) {
      cx += ctx.measureText(command[i]).width;
      continue;
    }
    let color: string;
    let glow: number;
    if (i < progress) {
      color = COLORS.neon;
      glow = 12;
    } else if (i === progress && progress > 0) {
      color = COLORS.accent;
      glow = 12;
    } else {
      color = COLORS.prompt;
      glow = blinkOn ? 14 : 0;
    }
    glyph(command[i], color, glow);
  }

  // suffix（隨原本閃爍顯示）
  if (blinkOn) glyph(suffix, COLORS.prompt, 14);
}

/** 依主題疊層底色鋪滿畫面（亮主題會提亮、暗主題會壓暗）。 */
function overlay(ctx: CanvasRenderingContext2D, alpha: number): void {
  const [r, g, b] = COLORS.overlayRGB;
  ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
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
    text(ctx, heart, x, 56, 30, filled ? COLORS.danger : COLORS.heartEmpty, "center", filled ? 10 : 0);
  }

  // 難度/速度條（右上 HP 下方）
  const bw = 200, bx = WIDTH - 28 - bw, by = 72;
  ctx.fillStyle = COLORS.heartEmpty;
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
  cmdProgress: number,
): void {
  ctx.save();
  overlay(ctx, 0.45);
  center(
    ctx,
    [
      { str: "NEON TYPE", px: 84, color: COLORS.neon, glow: 24, gap: 96 },
      { str: "RACER", px: 84, color: COLORS.locked, glow: 24, gap: 120 },
      { str: "輸入迎面而來的單字，擊碎看板", px: 22, color: COLORS.subtitle, gap: 40 },
      { str: "首字鎖定最近目標，打完整字即擊碎", px: 22, color: COLORS.dim, gap: 70 },
    ],
    180,
  );
  if (highScore > 0) {
    text(ctx, `BEST  ${highScore}`, CENTER_X, 600, 24, COLORS.accent, "center", 10);
  }
  commandHint(ctx, "按 ENTER 開始 · 輸入 ", "SETTING", " 設定", cmdProgress, 660, 26, time);
  ctx.restore();
}

export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  score: number,
  highScore: number,
  isNewBest: boolean,
  time: number,
  cmdProgress: number,
): void {
  ctx.save();
  overlay(ctx, 0.65);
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
  commandHint(ctx, "按 ENTER 重玩 · 輸入 ", "SETTING", " 設定", cmdProgress, 620, 26, time);
  ctx.restore();
}

/**
 * 設定選單：列出主題，選中項即時套用（整個畫面已是該主題）。
 * selectedIndex 對應 THEME_ORDER；每列附小色票預覽該主題調色。
 */
export function drawSettings(
  ctx: CanvasRenderingContext2D,
  themes: Theme[],
  selectedIndex: number,
  time: number,
): void {
  ctx.save();
  overlay(ctx, 0.55);

  text(ctx, "SETTINGS", CENTER_X, 150, 64, COLORS.accent, "center", 16);
  text(ctx, "視覺主題設定", CENTER_X, 196, 24, COLORS.subtitle, "center", 0);

  const rowH = 84;
  const top = 280;
  const boxX = 360;
  const boxW = WIDTH - boxX * 2;

  for (let i = 0; i < themes.length; i++) {
    const t = themes[i];
    const cy = top + i * rowH;
    const selected = i === selectedIndex;

    if (selected) {
      // 高亮底框
      ctx.fillStyle = COLORS.plateBg;
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 3;
      roundRect(ctx, boxX, cy - 34, boxW, 64, 14);
      ctx.fill();
      ctx.stroke();
    }

    const label = `${i + 1}. ${t.label}`;
    text(
      ctx,
      (selected ? "▶ " : "   ") + label,
      boxX + 28,
      cy + 10,
      32,
      selected ? COLORS.accent : COLORS.dim,
      "left",
      selected ? 8 : 0,
    );

    // 色票預覽（取該主題代表色）
    const swatch = [t.colors.bg, t.colors.neon, t.colors.accent, t.colors.locked, t.colors.danger];
    const sw = 30, gap = 8;
    let sx = boxX + boxW - 28 - (sw + gap) * swatch.length + gap;
    for (const c of swatch) {
      ctx.fillStyle = c;
      ctx.strokeStyle = STYLE.outlineColor;
      ctx.lineWidth = 1.5;
      roundRect(ctx, sx, cy - 20, sw, 36, 6);
      ctx.fill();
      ctx.stroke();
      sx += sw + gap;
    }
  }

  if (Math.floor(time * 2) % 2 === 0) {
    text(
      ctx,
      "↑↓ / WS 選擇 · 1-3 直選 · ENTER / ESC 返回",
      CENTER_X,
      640,
      24,
      COLORS.prompt,
      "center",
      8,
    );
  }
  ctx.restore();
}

/** 圓角矩形路徑（與 sprites 共用樣式）。 */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
