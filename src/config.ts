/**
 * 集中所有可調參數。座標數學以固定邏輯解析度 1280x720 為基準，
 * canvas 再由 CSS/JS 等比縮放填滿視窗。
 */
import { THEMES, type ThemeId } from "./themes.ts";

export const WIDTH = 1280;
export const HEIGHT = 720;
export const CENTER_X = WIDTH / 2;

/** 地平線螢幕 Y。地平線以下才渲染偽 3D 地面。 */
export const HORIZON_Y = Math.round(HEIGHT * 0.42); // 302

/** 虛擬相機焦距與視點高度。CAM_H*F 決定整體透視比例。 */
export const FOCAL = 320;
export const CAM_H = 5;

/** 距離邊界（世界單位）。spawn 在 Z_FAR、越過玩家於 Z_DANGER。 */
export const Z_FAR = 110;
export const Z_DANGER = 3.5;

/** 賽道與棋盤地面（世界單位）。 */
export const ROAD_HALF = 4; // 路面半寬
export const TILE = 2; // 棋盤格邊長
export const RUMBLE = 0.45; // 路緣紅白條寬度

/** 單字字體：螢幕 px = WORD_WORLD_H * scale，再夾在可讀範圍。 */
export const WORD_WORLD_H = 3.2;
export const WORD_FONT_MIN = 9;
export const WORD_FONT_MAX = 120;

/** 賽道彎曲：worldCurve(wz) = AMP * sin(wz * FREQ)。AMP 隨難度增長。 */
export const CURVE_FREQ = 0.02;
export const CURVE_AMP_MIN = 0;
export const CURVE_AMP_MAX = 3.2;

/** 前進速度（世界單位/秒）。地面與所有單字共用同一速度。 */
export const SPEED_MIN = 9;
export const SPEED_MAX = 26;

/** 生成節奏（秒）。 */
export const SPAWN_INTERVAL_MIN = 0.65;
export const SPAWN_INTERVAL_MAX = 1.8;
export const MAX_CONCURRENT = 7;

/** 難度由 0→1 在 RAMP_TIME 秒內線性爬升。 */
export const RAMP_TIME = 120;

/** 生命與連擊。 */
export const MAX_HP = 5;
export const SCORE_PER_CHAR = 100;
export const ERROR_STUN = 0.15; // 打錯後硬直秒數

/** 地面離屏緩衝降採樣倍率（越小越省、色塊越粗）。 */
export const FLOOR_BUF_SCALE = 0.5;

export type RGB = [number, number, number];

/**
 * 配色／字體／風格：以預設主題（neon）初始化的**可變**物件。
 * applyTheme() 會就地改寫它們；渲染模組在繪製當下讀取，故換膚無需改 import。
 */
export const COLORS = { ...THEMES.neon.colors };
export const FONTS = { ...THEMES.neon.fonts };
export const STYLE = { ...THEMES.neon.style };

/** 目前套用的主題 id。 */
export let currentThemeId: ThemeId = "neon";

/** 主題版本號：每次切換 +1，供有快取的渲染器（sky）偵測並重建。 */
export let themeVersion = 0;

/** localStorage 持久化鍵。 */
export const THEME_KEY = "neon-type-racer.theme";

/** 就地套用主題到 COLORS/FONTS/STYLE，並遞增 themeVersion。 */
export function applyTheme(id: ThemeId): void {
  const t = THEMES[id];
  Object.assign(COLORS, t.colors);
  Object.assign(FONTS, t.fonts);
  Object.assign(STYLE, t.style);
  currentThemeId = id;
  themeVersion++;
}
