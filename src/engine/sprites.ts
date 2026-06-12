/**
 * 精靈層：把每個單字畫成「一台車 ＋ 從車上方斜飄的對話框」。
 * 兩階段繪製：先依 z3d 由遠到近畫所有車（近車正確遮遠車），再由遠到近畫所有
 * 對話框（故對話框一律疊在車流之上、永遠可讀，方便預讀後續單字）。
 * 對話框朝畫面外緣＋上方偏移（沿用 bubbleSeed 製造不規則），不落在車下方。
 */
import { CENTER_X, COLORS, FONTS, STYLE, WIDTH } from "../config.ts";
import type { CarModelId } from "../themes.ts";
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

/** 每款車的剪影比例（x 比例×carW、y 比例×可用車身高）。 */
interface CarSpec {
  bumperHalf: number; // 底部（最寬）半寬
  bodyHalf: number; // 車身側半寬
  roofHalf: number; // 車頂半寬
  shoulder: number; // 肩線高度（0=底 1=頂）：greenhouse 起點
  roofRound: number; // 車頂圓角（×Hb）
  pillar: number; // A 柱外傾控制點水平偏移（×carW）
  wheelR: number; // 輪半徑（×carH）
  track: number; // 輪距半（×carW）
  glassInset: number; // 玻璃水平內縮（×carW）
  roofRack: boolean; // 車頂行李架（suv）
}

const CAR_SPECS: Record<CarModelId, CarSpec> = {
  // 流線跑車：低寬、A 柱大斜、弧形低車頂、小寬輪
  sports: { bumperHalf: 0.5, bodyHalf: 0.47, roofHalf: 0.27, shoulder: 0.4, roofRound: 0.42, pillar: 0.16, wheelR: 0.15, track: 0.34, glassInset: 0.05, roofRack: false },
  // 圓潤掀背：高圓車艙、短車頭、大圓角
  hatch: { bumperHalf: 0.45, bodyHalf: 0.43, roofHalf: 0.4, shoulder: 0.34, roofRound: 0.4, pillar: 0.06, wheelR: 0.18, track: 0.31, glassInset: 0.06, roofRack: false },
  // 粗壯越野：方中帶圓、近直立 A 柱、大輪、行李架
  suv: { bumperHalf: 0.48, bodyHalf: 0.46, roofHalf: 0.45, shoulder: 0.4, roofRound: 0.18, pillar: 0.03, wheelR: 0.22, track: 0.33, glassInset: 0.07, roofRack: true },
};

/** 依固定亂數在當前主題的車款池中選一款（遊玩中主題固定，故穩定）。 */
function pickModel(seed: number): CarModelId {
  const pool = STYLE.cars;
  if (pool.length === 0) return "hatch";
  return pool[Math.min(pool.length - 1, Math.floor(seed * pool.length))];
}

/** 車身正向剪影：連續多段路徑（非疊方塊），車底貼 yBot、車頂貼 yTop。 */
function carBodyPath(
  cx: number,
  carY: number,
  W: number,
  H: number,
  spec: CarSpec,
): { path: Path2D; yBot: number; yTop: number; yShoulder: number } {
  const wheelR = H * spec.wheelR;
  const yBot = carY - wheelR * 0.6; // 車身下緣（輪子在其下方外露）
  const yTop = carY - H;
  const Hb = yBot - yTop;
  const yShoulder = yBot - Hb * spec.shoulder;
  const bumper = W * spec.bumperHalf;
  const body = W * spec.bodyHalf;
  const roof = W * spec.roofHalf;
  const rr = Hb * spec.roofRound;
  const pil = W * spec.pillar;

  const p = new Path2D();
  p.moveTo(cx - bumper, yBot);
  p.lineTo(cx - body, yShoulder); // 左身上行至肩
  p.quadraticCurveTo(cx - roof - pil, yShoulder, cx - roof, yTop + rr); // 左 A 柱
  p.quadraticCurveTo(cx - roof, yTop, cx - roof + rr, yTop); // 左車頂角
  p.lineTo(cx + roof - rr, yTop); // 車頂頂線
  p.quadraticCurveTo(cx + roof, yTop, cx + roof, yTop + rr); // 右車頂角
  p.quadraticCurveTo(cx + roof + pil, yShoulder, cx + body, yShoulder); // 右 A 柱
  p.lineTo(cx + bumper, yBot); // 右身下行
  p.closePath(); // 底邊
  return { path: p, yBot, yTop, yShoulder };
}

/** 擋風玻璃：依 A 柱斜度的梯形（下寬上窄），內縮於車頂。 */
function glassPath(
  cx: number,
  W: number,
  spec: CarSpec,
  yTop: number,
  yShoulder: number,
): Path2D {
  const Hb = yShoulder - yTop;
  const roof = W * spec.roofHalf;
  const inset = W * spec.glassInset;
  const gTop = yTop + Hb * 0.22;
  const gBot = yShoulder - Hb * 0.12;
  const topHalf = roof - inset;
  const botHalf = topHalf + W * spec.pillar * 0.6;
  const r = Math.max(1, Hb * 0.16);

  const g = new Path2D();
  g.moveTo(cx - topHalf + r, gTop);
  g.lineTo(cx + topHalf - r, gTop);
  g.quadraticCurveTo(cx + topHalf, gTop, cx + botHalf, gBot);
  g.lineTo(cx - botHalf, gBot);
  g.quadraticCurveTo(cx - topHalf, gTop, cx - topHalf + r, gTop);
  g.closePath();
  return g;
}

/** 輪胎（含淺色輪轂），下緣貼地面 carY。 */
function drawTire(
  ctx: CanvasRenderingContext2D,
  x: number,
  carY: number,
  r: number,
): void {
  const cy = carY - r;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.arc(x, cy, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

/** 精緻多段剪影車：依主題車款池選款，輪→車身→陰影→玻璃→頭燈分層繪製。 */
function drawCar(ctx: CanvasRenderingContext2D, v: Viz): void {
  const { carX, carY, carW, carH, alpha, focused, errored } = v;
  const spec = CAR_SPECS[pickModel(v.w.bubbleSeed)];
  const stroke = errored ? COLORS.danger : focused ? COLORS.locked : COLORS.dim;
  const wheelR = carH * spec.wheelR;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";

  // 輪子（先畫，車身蓋住中段、只露下緣）
  drawTire(ctx, carX - carW * spec.track, carY, wheelR);
  drawTire(ctx, carX + carW * spec.track, carY, wheelR);

  // 車身剪影
  const { path, yBot, yTop, yShoulder } = carBodyPath(
    carX,
    carY,
    carW,
    carH,
    spec,
  );
  ctx.fillStyle = COLORS.dim;
  ctx.strokeStyle = STYLE.outline > 0 ? STYLE.outlineColor : stroke;
  ctx.lineWidth =
    STYLE.outline > 0 ? Math.max(2, carH * 0.06) : Math.max(1.5, carH * 0.05);
  ctx.shadowColor = stroke;
  ctx.shadowBlur = (focused ? 14 : 0) * STYLE.glow;
  ctx.fill(path);
  ctx.stroke(path);
  ctx.shadowBlur = 0;

  // 底部微暗（立體感），剪裁在車身內
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(carX - carW / 2, yBot - carH * 0.16, carW, carH * 0.16);
  ctx.restore();

  // 車頂行李架（suv）
  if (spec.roofRack) {
    const roof = carW * spec.roofHalf;
    ctx.fillStyle = stroke;
    roundRect(ctx, carX - roof * 0.82, yTop - carH * 0.05, roof * 1.64, carH * 0.045, carH * 0.02);
    ctx.fill();
  }

  // 擋風玻璃
  ctx.fillStyle = COLORS.plateBg;
  ctx.fill(glassPath(carX, carW, spec, yTop, yShoulder));

  // 頭燈
  const lw = carW * 0.15;
  const lh = carH * 0.1;
  const ly = yBot - lh * 1.5;
  ctx.fillStyle = COLORS.accent;
  roundRect(ctx, carX - carW * 0.3 - lw / 2, ly, lw, lh, lh * 0.4);
  ctx.fill();
  roundRect(ctx, carX + carW * 0.3 - lw / 2, ly, lw, lh, lh * 0.4);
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
