/**
 * 遠景層：合成波漸層天空 + OutRun 掃描線太陽 + 遠方都市剪影。
 * 隨賽道彎曲做極輕微「橫向」視差，完全不做縱向縮放（依 spec 2.1）。
 */
import { CENTER_X, COLORS, HORIZON_Y, WIDTH } from "../config.ts";
import { rgbCss, worldCurve } from "./projection.ts";

let gradient: CanvasGradient | null = null;
let skyline: number[] | null = null;

function buildSkyline(): number[] {
  // 以固定種子生成遠方天際線高度，避免每幀抖動。
  const cols = 64;
  const heights: number[] = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < cols; i++) {
    heights.push(0.15 + rand() * 0.55);
  }
  return heights;
}

export function drawSky(
  ctx: CanvasRenderingContext2D,
  travel: number,
  amp: number,
): void {
  if (!gradient) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    g.addColorStop(0, rgbCss(COLORS.skyTop));
    g.addColorStop(0.55, rgbCss(COLORS.skyMid));
    g.addColorStop(1, rgbCss(COLORS.skyHorizon));
    gradient = g;
  }
  if (!skyline) skyline = buildSkyline();

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HORIZON_Y);

  // 視差：依當前彎曲做小幅橫移
  const parallax = -worldCurve(travel, amp) * 7;

  // ── OutRun 太陽 ──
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
  // 下半部水平掃描線（露出底色）
  ctx.fillStyle = rgbCss(COLORS.skyMid);
  for (let i = 0; i < 9; i++) {
    const bandY = sunY + 8 + i * 14;
    const h = 3 + i * 1.4;
    ctx.fillRect(sunX - sunR, bandY, sunR * 2, h);
  }
  ctx.restore();

  // ── 遠方都市剪影（緊貼地平線）──
  const cols = skyline.length;
  const cw = (WIDTH + 80) / cols;
  ctx.fillStyle = "rgba(8,4,22,0.85)";
  for (let i = 0; i < cols; i++) {
    const h = skyline[i] * 120;
    const x = i * cw - 40 + parallax * 0.5;
    ctx.fillRect(x, HORIZON_Y - h, cw + 1, h);
  }

  // 地平線霓虹輝線
  ctx.fillStyle = "rgba(255,79,216,0.6)";
  ctx.fillRect(0, HORIZON_Y - 2, WIDTH, 3);
}
