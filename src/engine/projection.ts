/**
 * 純投影 / 彎曲數學。無副作用、不碰 DOM，方便單元測試。
 * 地面 (floor-casting) 與精靈共用同一套座標系與 worldCurve，確保兩者同步。
 */
import {
  CAM_H,
  CENTER_X,
  CURVE_AMP_MAX,
  CURVE_AMP_MIN,
  CURVE_FREQ,
  FOCAL,
  HORIZON_Y,
  RAMP_TIME,
  WORD_FONT_MAX,
  WORD_FONT_MIN,
  WORD_WORLD_H,
  type RGB,
} from "../config.ts";
import type { Projected } from "../types.ts";

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

/** 難度 0..1，依存活時間在 RAMP_TIME 秒內線性爬升。 */
export function difficulty01(elapsed: number): number {
  return clamp(elapsed / RAMP_TIME, 0, 1);
}

/** 當前彎曲振幅（隨難度增長）。 */
export function curveAmp(difficulty: number): number {
  return lerp(CURVE_AMP_MIN, CURVE_AMP_MAX, clamp(difficulty, 0, 1));
}

/** 賽道在絕對前進座標 wz 處的橫向世界偏移。 */
export function worldCurve(wz: number, amp: number): number {
  return amp * Math.sin(wz * CURVE_FREQ);
}

/** 螢幕行 y（地平線以下）對應的前方距離 z。 */
export function zForRow(y: number): number {
  return (CAM_H * FOCAL) / (y - HORIZON_Y);
}

/** 距離 z 的地面行螢幕 Y（精靈底部即貼此線）。 */
export function screenYForZ(z: number): number {
  return HORIZON_Y + (CAM_H * FOCAL) / z;
}

/**
 * 將精靈的 (x3d, z3d) 投影到螢幕。
 * worldZ 為其絕對前進座標（= travel + z3d），用於計算同步的彎曲偏移。
 */
export function projectSprite(
  x3d: number,
  z3d: number,
  worldZ: number,
  amp: number,
): Projected {
  const scale = FOCAL / z3d;
  const curve = worldCurve(worldZ, amp);
  return {
    screenX: CENTER_X + (x3d + curve) * scale,
    screenY: HORIZON_Y + CAM_H * scale,
    scale,
  };
}

/** 由縮放係數換算單字字級（夾在可讀範圍）。 */
export function fontPxForScale(scale: number): number {
  return clamp(WORD_WORLD_H * scale, WORD_FONT_MIN, WORD_FONT_MAX);
}

export function rgbCss([r, g, b]: RGB): string {
  return `rgb(${r},${g},${b})`;
}
