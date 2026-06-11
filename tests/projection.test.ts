import { describe, expect, it } from "vitest";
import { CAM_H, FOCAL, HORIZON_Y, WORD_FONT_MAX, WORD_FONT_MIN } from "../src/config.ts";
import {
  difficulty01,
  fontPxForScale,
  projectSprite,
  screenYForZ,
  worldCurve,
  zForRow,
} from "../src/engine/projection.ts";

describe("projection 數學", () => {
  it("zForRow 與 screenYForZ 互為逆運算", () => {
    for (const y of [HORIZON_Y + 10, HORIZON_Y + 100, 700]) {
      const z = zForRow(y);
      expect(screenYForZ(z)).toBeCloseTo(y, 5);
    }
  });

  it("離地平線越遠（y 越小）距離 z 越大", () => {
    expect(zForRow(HORIZON_Y + 5)).toBeGreaterThan(zForRow(HORIZON_Y + 200));
  });

  it("精靈底部螢幕 Y 等於該距離的地面行（貼齊地面）", () => {
    const p = projectSprite(0, 20, 20, 0);
    expect(p.screenY).toBeCloseTo(screenYForZ(20), 5);
    expect(p.scale).toBeCloseTo(FOCAL / 20, 5);
  });

  it("近處精靈比遠處大（scale 更大）", () => {
    expect(projectSprite(0, 5, 5, 0).scale).toBeGreaterThan(
      projectSprite(0, 80, 80, 0).scale,
    );
  });

  it("彎曲使精靈橫向偏移，且與 worldCurve 一致", () => {
    const amp = 3;
    const wz = 17;
    const p = projectSprite(0, 10, wz, amp);
    const expectedX = (worldCurve(wz, amp)) * (FOCAL / 10);
    expect(p.screenX - 1280 / 2).toBeCloseTo(expectedX, 5);
  });

  it("difficulty01 夾在 0..1", () => {
    expect(difficulty01(-5)).toBe(0);
    expect(difficulty01(1e9)).toBe(1);
  });

  it("fontPxForScale 夾在可讀範圍", () => {
    expect(fontPxForScale(0.0001)).toBe(WORD_FONT_MIN);
    expect(fontPxForScale(1e6)).toBe(WORD_FONT_MAX);
  });

  it("screenYForZ 使用 CAM_H 與 FOCAL", () => {
    expect(screenYForZ(CAM_H * FOCAL)).toBeCloseTo(HORIZON_Y + 1, 5);
  });
});
