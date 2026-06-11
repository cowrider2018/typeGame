/**
 * 精靈/文字層：將單字投影到地面、繪製障礙看板與打字進度。
 * 依 z3d 由遠到近排序（畫家演算法），確保近處正確遮擋遠處。
 */
import { CENTER_X, COLORS, FONTS, HEIGHT, STYLE } from "../config.ts";
import { WordState, type WordEntity } from "../types.ts";
import {
  fontPxForScale,
  projectSprite,
} from "./projection.ts";

const DESTROY_DUR = 0.45;
const MISS_DUR = 0.35;
const SPAWN_FADE = 0.4;

function fontStr(px: number): string {
  return `${FONTS.weight} ${px}px ${FONTS.word}`;
}

export function drawWords(
  ctx: CanvasRenderingContext2D,
  words: WordEntity[],
  amp: number,
  time: number,
): void {
  const order = [...words].sort((a, b) => b.z3d - a.z3d);
  for (const w of order) drawOne(ctx, w, amp, time);
}

function drawOne(
  ctx: CanvasRenderingContext2D,
  w: WordEntity,
  amp: number,
  time: number,
): void {
  const proj = projectSprite(w.x3d, w.z3d, w.worldZ, amp);
  let { screenX, screenY } = proj;
  let fontPx = fontPxForScale(proj.scale);
  let alpha = 1;

  if (w.state === WordState.SPAWN) {
    alpha = Math.min(1, w.spawnAge / SPAWN_FADE);
  } else if (w.state === WordState.DESTROYED) {
    const t = w.deadAge / DESTROY_DUR;
    fontPx *= 1 + t * 3.2; // 向觀眾方向爆放
    alpha = Math.max(0, 1 - t);
  } else if (w.state === WordState.MISS) {
    const t = w.deadAge / MISS_DUR;
    alpha = Math.max(0, 1 - t);
    screenX += (screenX - CENTER_X) * t * 1.5; // 往兩側甩出
  }

  if (alpha <= 0 || fontPx < 1) return;

  const locked = w.state === WordState.LOCKED;
  const errored = w.errorFlash > 0;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = fontStr(fontPx);
  ctx.textBaseline = "alphabetic";

  const tw = ctx.measureText(w.text).width;
  const pad = fontPx * 0.45;
  const baseline = screenY - fontPx * 0.35;
  const left = screenX - tw / 2;
  const jitter = errored ? Math.sin(time * 80) * fontPx * 0.06 : 0;

  // 鎖定導引線（由畫面底部中央指向目標）
  if (locked) {
    ctx.save();
    ctx.globalAlpha = alpha * 0.5;
    ctx.strokeStyle = COLORS.locked;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(CENTER_X, HEIGHT);
    ctx.lineTo(screenX, screenY);
    ctx.stroke();
    ctx.restore();
  }

  // 障礙看板底板
  const plateX = left - pad + jitter;
  const plateY = baseline - fontPx - pad * 0.5;
  const plateW = tw + pad * 2;
  const plateH = fontPx + pad * 1.4;
  const border = errored ? COLORS.danger : locked ? COLORS.locked : COLORS.dim;
  ctx.fillStyle = COLORS.plateBg;
  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(1.5, fontPx * 0.05) * (STYLE.outline > 0 ? 2.5 : 1);
  ctx.shadowColor = border;
  ctx.shadowBlur = (locked ? 18 : 8) * STYLE.glow;
  roundRect(ctx, plateX, plateY, plateW, plateH, pad * 0.4);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 逐字繪製：已打=高亮、游標=強調、未打=暗色。
  // 以每字寬度累進 x，支援非等寬（襯線／卡通）字體；卡通主題加粗黑描邊。
  ctx.textAlign = "left";
  const outlineW = STYLE.outline > 0 ? Math.max(2, fontPx * STYLE.outline) : 0;
  let cx = left + jitter;
  for (let i = 0; i < w.text.length; i++) {
    const ch = w.text[i];
    let color: string;
    if (i < w.charIndex) color = COLORS.neon;
    else if (locked && i === w.charIndex) color = COLORS.accent;
    else color = COLORS.dim;

    const hot = i < w.charIndex || (locked && i === w.charIndex);
    if (outlineW > 0) {
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = STYLE.outlineColor;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.shadowBlur = 0;
      ctx.strokeText(ch, cx, baseline);
    }
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = hot ? 12 * STYLE.glow : 0;
    ctx.fillText(ch, cx, baseline);

    cx += ctx.measureText(ch).width;
  }
  ctx.shadowBlur = 0;

  ctx.restore();
}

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
