/**
 * 精靈層：把每個單字畫成「一台車 ＋ 從車上方斜飄的對話框」。
 * 兩階段繪製：先依 z3d 由遠到近畫所有車（近車正確遮遠車），再由遠到近畫所有
 * 對話框（故對話框一律疊在車流之上、永遠可讀，方便預讀後續單字）。
 * 對話框朝畫面外緣＋上方偏移（沿用 bubbleSeed 製造不規則），不落在車下方。
 */
import { CENTER_X, COLORS, FONTS, STYLE, WIDTH } from "../config.ts";
import { WordState, type WordEntity } from "../types.ts";
import { clamp, fontPxForScale, projectSprite } from "./projection.ts";

const DESTROY_DUR = 0.45;
const MISS_DUR = 0.35;
const SPAWN_FADE = 0.4;

/** 車身尺寸相對字級的比例。 */
const CAR_W = 2.7;
const CAR_H = 1.7;

function fontStr(px: number): string {
  return `${FONTS.weight} ${px}px ${FONTS.word}`;
}

/** 每幀為一個單字算出的繪製資料（投影＋狀態動畫）。 */
interface Viz {
  w: WordEntity;
  carX: number;
  carY: number; // 車底貼齊的地面螢幕 Y
  carW: number;
  carH: number;
  fontPx: number;
  alpha: number;
  focused: boolean; // state === LOCKED（以目前前綴開頭）
  errored: boolean;
}

function computeViz(w: WordEntity, amp: number): Viz | null {
  const proj = projectSprite(w.x3d, w.z3d, w.worldZ, amp);
  let carX = proj.screenX;
  const carY = proj.screenY;
  const fontPx = fontPxForScale(proj.scale);
  let alpha = 1;
  let grow = 1;

  if (w.state === WordState.SPAWN) {
    alpha = Math.min(1, w.spawnAge / SPAWN_FADE);
  } else if (w.state === WordState.DESTROYED) {
    const t = w.deadAge / DESTROY_DUR;
    grow = 1 + t * 2.2; // 向觀眾方向爆放
    alpha = Math.max(0, 1 - t);
  } else if (w.state === WordState.MISS) {
    const t = w.deadAge / MISS_DUR;
    alpha = Math.max(0, 1 - t);
    carX += (carX - CENTER_X) * t * 1.5; // 往兩側甩出
  }

  if (alpha <= 0 || fontPx < 2) return null;
  return {
    w,
    carX,
    carY,
    carW: fontPx * CAR_W * grow,
    carH: fontPx * CAR_H * grow,
    fontPx,
    alpha,
    focused: w.state === WordState.LOCKED,
    errored: w.errorFlash > 0,
  };
}

export function drawWords(
  ctx: CanvasRenderingContext2D,
  words: WordEntity[],
  amp: number,
  time: number,
): void {
  const order = [...words].sort((a, b) => b.z3d - a.z3d); // 遠→近
  const vizzes: Viz[] = [];
  for (const w of order) {
    const v = computeViz(w, amp);
    if (v) vizzes.push(v);
  }
  for (const v of vizzes) drawCar(ctx, v); // Pass 1：車輛
  for (const v of vizzes) drawBubble(ctx, v, time); // Pass 2：對話框疊於最上
}

/** 簡易可辨識車：圓角車身＋車窗＋兩輪＋頭燈，色取自當前主題。 */
function drawCar(ctx: CanvasRenderingContext2D, v: Viz): void {
  const { carX, carY, carW, carH, alpha, focused, errored } = v;
  const left = carX - carW / 2;
  const top = carY - carH;
  const bodyH = carH * 0.82;
  const r = carH * 0.22;
  const stroke = errored ? COLORS.danger : focused ? COLORS.locked : COLORS.dim;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";

  // 輪子（深色，從車底露出）
  const rw = carW * 0.22;
  const rh = carH * 0.3;
  const wy = carY - rh * 0.55;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, carX - carW * 0.4, wy, rw, rh, rh * 0.4);
  ctx.fill();
  roundRect(ctx, carX + carW * 0.4 - rw, wy, rw, rh, rh * 0.4);
  ctx.fill();

  // 車身
  ctx.fillStyle = COLORS.dim;
  ctx.strokeStyle = STYLE.outline > 0 ? STYLE.outlineColor : stroke;
  ctx.lineWidth =
    STYLE.outline > 0 ? Math.max(2, carH * 0.06) : Math.max(1.5, carH * 0.05);
  ctx.shadowColor = stroke;
  ctx.shadowBlur = (focused ? 14 : 0) * STYLE.glow;
  roundRect(ctx, left, top, carW, bodyH, r);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 車窗
  const winW = carW * 0.62;
  const winH = bodyH * 0.42;
  ctx.fillStyle = COLORS.plateBg;
  roundRect(ctx, carX - winW / 2, top + bodyH * 0.16, winW, winH, r * 0.6);
  ctx.fill();

  // 頭燈
  const lw = carW * 0.16;
  const lh = bodyH * 0.18;
  const ly = top + bodyH - lh * 1.2;
  ctx.fillStyle = COLORS.accent;
  roundRect(ctx, carX - carW * 0.34, ly, lw, lh, lh * 0.4);
  ctx.fill();
  roundRect(ctx, carX + carW * 0.34 - lw, ly, lw, lh, lh * 0.4);
  ctx.fill();

  ctx.restore();
}

/** 從車上方斜飄、指向車窗的對話框＋逐字打字進度。 */
function drawBubble(ctx: CanvasRenderingContext2D, v: Viz, time: number): void {
  const { w, carX, carY, carH, alpha, focused, errored, fontPx } = v;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = fontStr(fontPx);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  const tw = ctx.measureText(w.text).width;
  const pad = fontPx * 0.42;
  const bw = tw + pad * 2;
  const bh = fontPx + pad * 1.3;

  // 偏移：朝車所在的畫面外緣＋上方，量隨 bubbleSeed 不規則
  const side = carX < CENTER_X ? -1 : 1;
  const seed = w.bubbleSeed;
  const out = fontPx * (1.2 + seed * 1.6) * side;
  const lift = fontPx * (1.7 + seed * 1.3);
  const jitter = errored ? Math.sin(time * 80) * fontPx * 0.06 : 0;

  let bcx = carX + out + jitter;
  let bcy = carY - carH - lift - bh * 0.5;
  const halfW = bw / 2 + 4;
  bcx = clamp(bcx, halfW, WIDTH - halfW); // 夾在畫面內
  bcy = Math.max(bh * 0.5 + 2, bcy); // 不超出頂端

  const bLeft = bcx - bw / 2;
  const bTop = bcy - bh / 2;
  const border = errored ? COLORS.danger : focused ? COLORS.locked : COLORS.dim;

  // 指向車窗的尾巴
  const tailX = clamp(carX, bLeft + pad, bLeft + bw - pad);
  ctx.strokeStyle = border;
  ctx.globalAlpha = alpha * 0.55;
  ctx.lineWidth = Math.max(1.5, fontPx * 0.06);
  ctx.setLineDash(focused ? [] : [5, 6]);
  ctx.beginPath();
  ctx.moveTo(tailX, bTop + bh);
  ctx.lineTo(carX, carY - carH * 0.55);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = alpha;

  // 框體
  ctx.fillStyle = COLORS.plateBg;
  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(1.5, fontPx * 0.05) * (STYLE.outline > 0 ? 2.5 : 1);
  ctx.shadowColor = border;
  ctx.shadowBlur = (focused ? 18 : 7) * STYLE.glow;
  roundRect(ctx, bLeft, bTop, bw, bh, pad * 0.5);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 逐字：已打=高亮、聚焦游標=強調、未打=暗色（沿用主題描邊/發光）。
  const baseline = bcy + fontPx * 0.34;
  const outlineW = STYLE.outline > 0 ? Math.max(2, fontPx * STYLE.outline) : 0;
  let cx = bLeft + pad;
  for (let i = 0; i < w.text.length; i++) {
    const ch = w.text[i];
    let color: string;
    if (i < w.charIndex) color = COLORS.neon;
    else if (focused && i === w.charIndex) color = COLORS.accent;
    else color = COLORS.dim;

    const hot = i < w.charIndex || (focused && i === w.charIndex);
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
