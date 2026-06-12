import { beforeEach, describe, expect, it } from "vitest";
import {
  applyTheme,
  COLORS,
  currentThemeId,
  FONTS,
  STYLE,
  themeVersion,
} from "../src/config.ts";
import { THEMES, THEME_ORDER } from "../src/themes.ts";

describe("applyTheme", () => {
  beforeEach(() => applyTheme("neon"));

  it("切到 claude 改寫配色／字體／風格（純色地面、Light 字重）", () => {
    applyTheme("claude");
    expect(COLORS.bg).toBe(THEMES.claude.colors.bg);
    expect(FONTS.word).toContain("Anthropic Serif");
    expect(FONTS.weight).toBe(300);
    expect(STYLE.skyMode).toBe("flat");
    expect(STYLE.floorGrid).toBe(false);
    expect(currentThemeId).toBe("claude");
  });

  it("切到 cartoon 啟用描邊、卡通天空、停用霓虹疊加", () => {
    applyTheme("cartoon");
    expect(STYLE.outline).toBeGreaterThan(0);
    expect(STYLE.skyMode).toBe("cartoon");
    expect(STYLE.floorGrid).toBe(true);
    expect(STYLE.additiveParticles).toBe(false);
  });

  it("themeVersion 隨每次切換遞增", () => {
    const before = themeVersion;
    applyTheme("cartoon");
    expect(themeVersion).toBeGreaterThan(before);
  });

  it("切回 neon 還原預設外觀", () => {
    applyTheme("claude");
    applyTheme("neon");
    expect(COLORS.bg).toBe(THEMES.neon.colors.bg);
    expect(STYLE.skyMode).toBe("synth");
    expect(STYLE.additiveParticles).toBe(true);
  });

  it("THEME_ORDER 涵蓋全部已定義主題", () => {
    expect([...THEME_ORDER].sort()).toEqual(Object.keys(THEMES).sort());
  });

  it("每個主題都定義 2+ 個合法車款", () => {
    const valid = new Set(["sports", "hatch", "suv"]);
    for (const id of THEME_ORDER) {
      const cars = THEMES[id].style.cars;
      expect(cars.length).toBeGreaterThanOrEqual(2);
      for (const c of cars) expect(valid.has(c)).toBe(true);
    }
  });
});
