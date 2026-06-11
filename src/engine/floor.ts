/**
 * 偽 3D 地面層：逐行 floor-casting，渲染到低解析離屏緩衝，
 * 再以 imageSmoothingEnabled=false 放大回主畫面（順便得到復古色塊感）。
 */
import {
  CENTER_X,
  COLORS,
  FLOOR_BUF_SCALE,
  FOCAL,
  HEIGHT,
  HORIZON_Y,
  ROAD_HALF,
  RUMBLE,
  STYLE,
  TILE,
  WIDTH,
  Z_FAR,
  type RGB,
} from "../config.ts";
import { worldCurve, zForRow } from "./projection.ts";

const BAND_H = HEIGHT - HORIZON_Y;
const BUF_W = Math.max(1, Math.round(WIDTH * FLOOR_BUF_SCALE));
const BUF_H = Math.max(1, Math.round(BAND_H * FLOOR_BUF_SCALE));
const INV_SCALE = 1 / FLOOR_BUF_SCALE;

function pack(r: number, g: number, b: number): number {
  // little-endian: 0xAABBGGRR
  return (255 << 24) | (b << 16) | (g << 8) | r;
}

export class FloorRenderer {
  private buf: ImageData;
  private u32: Uint32Array;
  private off: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;

  constructor() {
    this.off = document.createElement("canvas");
    this.off.width = BUF_W;
    this.off.height = BUF_H;
    this.offCtx = this.off.getContext("2d")!;
    this.buf = this.offCtx.createImageData(BUF_W, BUF_H);
    this.u32 = new Uint32Array(this.buf.data.buffer);
  }

  /**
   * travel: 累積前進距離（世界單位）。amp: 當前彎曲振幅。
   * shakeX/shakeY: camera shake 螢幕位移（撞擊時擾動平滑度）。
   */
  render(
    ctx: CanvasRenderingContext2D,
    travel: number,
    amp: number,
    shakeX = 0,
    shakeY = 0,
  ): void {
    const u32 = this.u32;
    const rN = COLORS.roadNear, rF = COLORS.roadFar;
    const gA = COLORS.grassA, gB = COLORS.grassB;
    const ruA = COLORS.rumbleA, ruB = COLORS.rumbleB;
    const fog = COLORS.fog;
    const dash = COLORS.centerDash;
    const grid = STYLE.floorGrid;

    for (let by = 0; by < BUF_H; by++) {
      const screenY = HORIZON_Y + by * INV_SCALE;
      const z = zForRow(screenY);
      const worldScale = z / FOCAL;
      const wz = travel + z;
      const curve = worldCurve(wz, amp);

      // 深度 0(近)→1(遠) 與霧化係數
      const depth = clamp01((z - 4) / (Z_FAR - 4));
      const fogT = depth * depth * 0.85;

      // 沿前進方向的格子相位（V 軸滾動）
      const tileZ = Math.floor(wz / TILE);
      const dashOn = (Math.floor(wz / 1.6) & 1) === 0;
      const rumbleOn = (tileZ & 1) === 0;

      const rowBase = by * BUF_W;
      for (let bx = 0; bx < BUF_W; bx++) {
        const x = bx * INV_SCALE;
        const worldX = (x - CENTER_X) * worldScale;
        const lat = worldX - curve;
        const alat = Math.abs(lat);

        let cr: number, cg: number, cb: number;
        if (alat < ROAD_HALF) {
          if (alat > ROAD_HALF - RUMBLE) {
            // 路緣紅白條
            const c: RGB = rumbleOn ? ruA : ruB;
            cr = c[0]; cg = c[1]; cb = c[2];
          } else if (alat < 0.12 && dashOn) {
            // 中央虛線
            cr = dash[0]; cg = dash[1]; cb = dash[2];
          } else {
            // 柏油（近→遠漸暗）
            cr = lerpCh(rN[0], rF[0], depth);
            cg = lerpCh(rN[1], rF[1], depth);
            cb = lerpCh(rN[2], rF[2], depth);
          }
        } else if (grid) {
          // 路面外棋盤格
          const tileX = Math.floor(lat / TILE);
          const checker = ((tileX + tileZ) & 1) === 0;
          const c: RGB = checker ? gA : gB;
          cr = c[0]; cg = c[1]; cb = c[2];
        } else {
          // 路面外純色（如 Claude 純米地面）
          cr = gA[0]; cg = gA[1]; cb = gA[2];
        }

        // 霧化：遠處 lerp 到 fog 色
        cr = lerpCh(cr, fog[0], fogT);
        cg = lerpCh(cg, fog[1], fogT);
        cb = lerpCh(cb, fog[2], fogT);

        u32[rowBase + bx] = pack(cr, cg, cb);
      }
    }

    this.offCtx.putImageData(this.buf, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      this.off,
      0,
      0,
      BUF_W,
      BUF_H,
      shakeX,
      HORIZON_Y + shakeY,
      WIDTH,
      BAND_H,
    );
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerpCh(a: number, b: number, t: number): number {
  return (a + (b - a) * t) | 0;
}
