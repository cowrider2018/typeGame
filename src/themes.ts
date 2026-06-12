/**
 * 視覺主題資料來源。每個主題完整描述配色、字體與風格旗標，
 * 由 config.applyTheme() 就地寫入全域可變的 COLORS/FONTS/STYLE，
 * 因此所有渲染模組（在繪製當下讀取這些物件）無需改 import 即可換膚。
 */
import type { RGB } from "./config.ts";

export type ThemeId = "neon" | "claude" | "cartoon";

/** 車輛剪影款式。每個主題在 ThemeStyle.cars 列出可出現的車款池。 */
export type CarModelId = "sports" | "hatch" | "suv";

/** 配色：含舊有 17 鍵 + 原本散落寫死的色。 */
export interface ThemeColors {
  // 文字／強調
  neon: string; // 已打完字母（高亮）
  dim: string; // 未打字母
  locked: string; // 鎖定外框／導引線
  accent: string; // 游標字母
  danger: string; // 受傷／滿心
  // 天空
  skyTop: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  sun: string;
  sunLow: string;
  // 地面
  roadNear: RGB;
  roadFar: RGB;
  grassA: RGB;
  grassB: RGB;
  rumbleA: RGB;
  rumbleB: RGB;
  fog: RGB; // 遠處霧化目標色（亮主題應為亮色）
  centerDash: RGB; // 賽道中央虛線
  // 雜項
  bg: string; // 畫面背景填色（letterbox 也用）
  burst: string; // 擊碎粒子主色
  burstSpark: string; // 粒子閃點
  plateBg: string; // 單字看板底板
  heartEmpty: string; // 空心 HP
  overlayRGB: RGB; // TITLE/GAMEOVER/SETTINGS 疊層底色
  building: string; // 遠景剪影／山丘
  horizonGlow: string; // 地平線輝線
  subtitle: string; // 副標文字
  prompt: string; // 「按鍵開始」等提示
}

export interface ThemeFonts {
  ui: string; // HUD／標題／選單字體 family stack
  word: string; // 迎面單字字體 family stack
  weight: number; // 字重
}

export interface ThemeStyle {
  glow: number; // shadowBlur 乘數（neon=1、無發光=0）
  outline: number; // 文字描邊寬度（佔字級比例，0=無）
  outlineColor: string; // 描邊色
  additiveParticles: boolean; // 粒子是否用 "lighter" 疊加（霓虹感）
  skyMode: "synth" | "flat" | "cartoon"; // synth=OutRun 掃描線太陽；flat=素色天空；cartoon=山丘/雲/星光裝飾
  floorGrid: boolean; // 路面外是否畫棋盤格（false=純色地面）
  cars: CarModelId[]; // 本主題路上可出現的車款池（每台車依 bubbleSeed 在池中選一款）
}

export interface Theme {
  id: ThemeId;
  label: string;
  colors: ThemeColors;
  fonts: ThemeFonts;
  style: ThemeStyle;
}

/** 電馭叛客霓虹（原始外觀）。 */
const neon: Theme = {
  id: "neon",
  label: "NEON 霓虹",
  colors: {
    neon: "#00ffcc",
    dim: "#7a7a8c",
    locked: "#ff4fd8",
    accent: "#ffd23f",
    danger: "#ff2d55",
    skyTop: [26, 5, 48],
    skyMid: [120, 24, 110],
    skyHorizon: [255, 110, 60],
    sun: "#ffd23f",
    sunLow: "#ff4fd8",
    roadNear: [40, 36, 58],
    roadFar: [18, 14, 30],
    grassA: [22, 50, 70],
    grassB: [14, 30, 48],
    rumbleA: [240, 240, 250],
    rumbleB: [230, 30, 70],
    fog: [10, 6, 24],
    centerDash: [250, 250, 210],
    bg: "#05010f",
    burst: "#00ffcc",
    burstSpark: "#ffffff",
    plateBg: "rgba(6,4,20,0.82)",
    heartEmpty: "#3a2535",
    overlayRGB: [5, 1, 15],
    building: "rgba(8,4,22,0.85)",
    horizonGlow: "rgba(255,79,216,0.6)",
    subtitle: "#cfd0e0",
    prompt: "#ffffff",
  },
  fonts: { ui: '"Courier New", monospace', word: '"Courier New", monospace', weight: 700 },
  style: { glow: 1, outline: 0, outlineColor: "#000000", additiveParticles: true, skyMode: "synth", floorGrid: true, cars: ["sports", "suv"] },
};

/** Claude：Anthropic Serif + 赤陶／米色／黑白。亮底、襯線、近乎無發光。 */
const claude: Theme = {
  id: "claude",
  label: "CLAUDE 赤陶",
  colors: {
    neon: "#bd5d3a", // 已打＝赤陶
    dim: "#8a8175", // 未打＝暖灰
    locked: "#9b4722", // 鎖定＝深陶
    accent: "#e0995c", // 游標＝亮赭
    danger: "#b33a2b", // 磚紅
    skyTop: [240, 230, 214],
    skyMid: [243, 220, 198],
    skyHorizon: [232, 190, 160],
    sun: "#e8c8a8",
    sunLow: "#cc785c",
    roadNear: [210, 198, 178],
    roadFar: [180, 165, 145],
    grassA: [228, 219, 203], // 路面外＝純米色（floorGrid 關閉，不畫格）
    grassB: [205, 192, 170],
    rumbleA: [240, 235, 225],
    rumbleB: [204, 120, 92],
    fog: [240, 235, 225], // 亮主題：遠處淡入淺米
    centerDash: [120, 90, 70],
    bg: "#f0ebe0",
    burst: "#cc785c",
    burstSpark: "#ffffff",
    plateBg: "rgba(255,253,247,0.92)",
    heartEmpty: "#d8cfbf",
    overlayRGB: [240, 235, 224],
    building: "rgba(180,150,120,0.45)",
    horizonGlow: "rgba(204,120,92,0.5)",
    subtitle: "#5a5248",
    prompt: "#1a1a18",
  },
  fonts: { ui: '"Anthropic Serif", Georgia, serif', word: '"Anthropic Serif", Georgia, serif', weight: 300 },
  style: { glow: 0.25, outline: 0, outlineColor: "#1a1a18", additiveParticles: false, skyMode: "flat", floorGrid: false, cars: ["sports", "hatch"] },
};

/**
 * Cartoon：Star vs. the Forces of Evil 手繪卡通。
 * 錨定官方調色盤（#91ddb6 薄荷 / #ffcbd3 粉 / #f8e181 黃 / #f45d42 珊瑚 / #752d52 深梅），
 * 略低飽和、以深梅作統一墨線描邊（取代刺眼近黑），天空加山丘/雲/星光裝飾。
 */
const cartoon: Theme = {
  id: "cartoon",
  label: "CARTOON 卡通",
  colors: {
    neon: "#d94f9a", // 已打＝Star 洋紅
    dim: "#9b7fa0", // 未打＝霧紫
    locked: "#d94f9a", // 鎖定＝洋紅
    accent: "#f2b134", // 游標＝金黃
    danger: "#f45d42", // 珊瑚
    skyTop: [183, 224, 232],
    skyMid: [206, 233, 222],
    skyHorizon: [255, 224, 211],
    sun: "#f8e181",
    sunLow: "#f6c46a",
    roadNear: [176, 150, 170], // 霧紫路
    roadFar: [150, 126, 146],
    grassA: [145, 221, 182], // 薄荷
    grassB: [125, 205, 165], // 低對比深薄荷
    rumbleA: [255, 243, 224],
    rumbleB: [255, 179, 192],
    fog: [255, 224, 211], // 遠處淡入蜜桃地平線
    centerDash: [255, 247, 235],
    bg: "#b7e0e8",
    burst: "#d94f9a",
    burstSpark: "#fff3a0",
    plateBg: "rgba(255,247,239,0.95)",
    heartEmpty: "#e2c8d4",
    overlayRGB: [117, 45, 82], // 深梅霧罩
    building: "rgba(124,196,164,0.97)", // 前層山丘（鼠尾草綠，比草地略深以分辨）
    horizonGlow: "rgba(117,45,82,0.35)",
    subtitle: "#fff0dc",
    prompt: "#ffffff",
  },
  fonts: {
    ui: '"Comic Sans MS", "Comic Neue", "Baloo 2", cursive',
    word: '"Comic Sans MS", "Comic Neue", "Baloo 2", cursive',
    weight: 700,
  },
  style: { glow: 0, outline: 0.1, outlineColor: "#752d52", additiveParticles: false, skyMode: "cartoon", floorGrid: true, cars: ["hatch", "suv"] },
};

export const THEMES: Record<ThemeId, Theme> = { neon, claude, cartoon };

/** 設定選單顯示／切換順序。 */
export const THEME_ORDER: ThemeId[] = ["neon", "claude", "cartoon"];

export function isThemeId(v: unknown): v is ThemeId {
  return v === "neon" || v === "claude" || v === "cartoon";
}
