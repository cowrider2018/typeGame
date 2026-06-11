/**
 * 遠景層：漸層天空 + 太陽 + 遠景。
 * - synth（霓虹）：OutRun 掃描線太陽 + 鋸齒都市剪影。
 * - flat（Claude）：素色太陽 + 柔和剪影。
 * - cartoon（Star vs）：素色太陽加梅色描邊 + 雙層滾動圓山丘 + 飄浮雲朵 + 閃爍星光。
 * 隨賽道彎曲做極輕微「橫向」視差，完全不做縱向縮放（依 spec 2.1）。
 */
import { CENTER_X, COLORS, HORIZON_Y, STYLE, themeVersion, WIDTH } from "../config.ts";
import { rgbCss, worldCurve } from "./projection.ts";

let gradient: CanvasGradient | null = null;
let builtVersion = -1; // gradient 對應的主題版本；不同則重建
let skyline: number[] | null = null;
let clouds: { x: number; y: number; s: number }[] | null = null;
let stars: { x: number; y: number; r: number; phase: number; color: string }[] | null = null;

// 卡通裝飾的點綴色（非主題核心角色色，固定）
const HILL_BACK = "#aadcc6";
const CLOUD_FILL = "rgba(255,255,255,0.96)";
const STAR_COLORS = ["#fff3a0", "#ffd0dd", "#ffffff"];

/** 固定種子 LCG，避免每幀抖動。 */
function makeRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function buildSkyline(): number[] {
  const cols = 64;
  const heights: number[] = [];
  const rand = makeRand(1337);
  for (let i = 0; i < cols; i++) heights.push(0.15 + rand() * 0.55);
  return heights;
}

function buildClouds(): { x: number; y: number; s: number }[] {
  const rand = makeRand(9001);
  const out = [];
  for (let i = 0; i < 4; i++) {
    out.push({
      x: rand() * (WIDTH + 240),
      y: 40 + rand() * (HORIZON_Y * 0.45),
      s: 14 + rand() * 12,
    });
  }
  return out;
}

function buildStars(): { x: number; y: number; r: number; phase: number; color: string }[] {
  const rand = makeRand(424242);
  const out = [];
  for (let i = 0; i < 11; i++) {
    out.push({
      x: 30 + rand() * (WIDTH - 60),
      y: 18 + rand() * (HORIZON_Y * 0.5),
      r: 6 + rand() * 8,
      phase: rand() * Math.PI * 2,
      color: STAR_COLORS[(rand() * STAR_COLORS.length) | 0],
    });
  }
  return out;
}

export function drawSky(
  ctx: CanvasRenderingContext2D,
  travel: number,
  amp: number,
  time: number,
): void {
  if (!gradient || builtVersion !== themeVersion) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    g.addColorStop(0, rgbCss(COLORS.skyTop));
    g.addColorStop(0.55, rgbCss(COLORS.skyMid));
    g.addColorStop(1, rgbCss(COLORS.skyHorizon));
    gradient = g;
    builtVersion = themeVersion;
  }
  if (!skyline) skyline = buildSkyline();

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HORIZON_Y);

  // 視差：依當前彎曲做小幅橫移
  const parallax = -worldCurve(travel, amp) * 7;
  const cartoon = STYLE.skyMode === "cartoon";

  // ── 太陽 ──
  const sunR = 150;
  const sunX = CENTER_X + parallax * 1.5;
  const sunY = HORIZON_Y - 30;
  const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunGrad.addColorStop(0, COLORS.sun);
  sunGrad.addColorStop(1, COLORS.sunLow);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  // synth：下半部 OutRun 水平掃描線
  if (STYLE.skyMode === "synth") {
    ctx.fillStyle = rgbCss(COLORS.skyMid);
    for (let i = 0; i < 9; i++) {
      const bandY = sunY + 8 + i * 14;
      const h = 3 + i * 1.4;
      ctx.fillRect(sunX - sunR, bandY, sunR * 2, h);
    }
  }
  ctx.restore();
  // cartoon：太陽手繪描邊圈
  if (cartoon) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = STYLE.outlineColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (cartoon) {
    drawHills(ctx, parallax);
    drawClouds(ctx, travel, parallax);
    drawSparkles(ctx, time);
  } else {
    // ── 遠方剪影（都市／柔和遠景）──
    const cols = skyline.length;
    const cw = (WIDTH + 80) / cols;
    ctx.fillStyle = COLORS.building;
    for (let i = 0; i < cols; i++) {
      const h = skyline[i] * 120;
      const x = i * cw - 40 + parallax * 0.5;
      ctx.fillRect(x, HORIZON_Y - h, cw + 1, h);
    }
  }

  // 地平線輝線
  ctx.fillStyle = COLORS.horizonGlow;
  ctx.fillRect(0, HORIZON_Y - 2, WIDTH, 3);
}

/** 雙層滾動圓山丘（後層淺鼠尾草、前層較深），頂緣加墨線描邊。 */
function drawHills(ctx: CanvasRenderingContext2D, parallax: number): void {
  hillBand(ctx, HORIZON_Y - 8, 64, parallax * 0.4 + 30, HILL_BACK, 2);
  hillBand(ctx, HORIZON_Y + 4, 95, parallax * 0.7, COLORS.building, 3);
}

function hillBand(
  ctx: CanvasRenderingContext2D,
  baseY: number,
  r: number,
  xShift: number,
  fill: string,
  ow: number,
): void {
  const period = 2 * r;
  let x = -60 - period + (((xShift % period) + period) % period);
  ctx.beginPath();
  ctx.moveTo(-60, HORIZON_Y + 4);
  ctx.lineTo(-60, baseY);
  while (x - r < WIDTH + 60) {
    ctx.arc(x, baseY, r, Math.PI, 0, false); // 向上的半圓凸起（y 向下，順時針掃過頂點）
    x += period;
  }
  ctx.lineTo(WIDTH + 60, HORIZON_Y + 4);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.lineWidth = ow;
  ctx.strokeStyle = STYLE.outlineColor;
  ctx.stroke();
}

/** 飄浮雲朵：以「先畫大墨色、再畫小白色」得到乾淨輪廓（無內部描邊線）。 */
function drawClouds(ctx: CanvasRenderingContext2D, travel: number, parallax: number): void {
  if (!clouds) clouds = buildClouds();
  const period = WIDTH + 240;
  const puffs = [
    [-1.5, 0.1, 0.85],
    [-0.55, -0.5, 1.05],
    [0.55, -0.45, 1.0],
    [1.5, 0.1, 0.8],
    [0, 0.25, 1.2],
  ];
  const ow = 3;
  for (const c of clouds) {
    const cx = (((c.x - travel * 7 + parallax * 0.3) % period) + period) % period - 120;
    // 墨色外擴（描邊）
    ctx.fillStyle = STYLE.outlineColor;
    for (const [dx, dy, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(cx + dx * c.s, c.y + dy * c.s, pr * c.s + ow, 0, Math.PI * 2);
      ctx.fill();
    }
    // 白色內填
    ctx.fillStyle = CLOUD_FILL;
    for (const [dx, dy, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(cx + dx * c.s, c.y + dy * c.s, pr * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** 閃爍四角星光（Star vs 魔法感）。 */
function drawSparkles(ctx: CanvasRenderingContext2D, time: number): void {
  if (!stars) stars = buildStars();
  for (const st of stars) {
    const tw = 0.5 + 0.5 * Math.sin(time * 2.2 + st.phase);
    const r = st.r * (0.55 + 0.45 * tw);
    ctx.globalAlpha = 0.35 + 0.65 * tw;
    ctx.fillStyle = st.color;
    sparkle(ctx, st.x, st.y, r);
  }
  ctx.globalAlpha = 1;
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const w = r * 0.26;
  ctx.beginPath();
  // 直軸
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - w, y);
  ctx.closePath();
  // 橫軸
  ctx.moveTo(x - r, y);
  ctx.lineTo(x, y - w);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + w);
  ctx.closePath();
  ctx.fill();
}
