import { describe, expect, it } from "vitest";
import {
  MAX_CONCURRENT,
  SPAWN_INTERVAL_MAX,
  SPAWN_INTERVAL_MIN,
  SPEED_MAX,
  SPEED_MIN,
} from "../src/config.ts";
import { pickWord } from "../src/data/words.ts";
import { createWord } from "../src/entities/word.ts";
import { currentSpeed, Spawner, spawnInterval } from "../src/systems/spawner.ts";
import { WordState, type WordEntity } from "../src/types.ts";

describe("難度曲線", () => {
  it("生成間隔隨難度單調縮短", () => {
    expect(spawnInterval(0)).toBeCloseTo(SPAWN_INTERVAL_MAX);
    expect(spawnInterval(1)).toBeCloseTo(SPAWN_INTERVAL_MIN);
    expect(spawnInterval(0.5)).toBeLessThan(spawnInterval(0.2));
  });

  it("速度隨難度單調上升並落在邊界內", () => {
    expect(currentSpeed(0)).toBeCloseTo(SPEED_MIN);
    expect(currentSpeed(1)).toBeCloseTo(SPEED_MAX);
    expect(currentSpeed(0.5)).toBeGreaterThan(currentSpeed(0.2));
  });
});

describe("Spawner", () => {
  it("計時器到點後生成單字", () => {
    const s = new Spawner();
    const words: WordEntity[] = [];
    s.update(0.1, words, 0, 0);
    expect(words.length).toBe(1);
    // 剛重置間隔，立即再 update 不應生成
    s.update(0.1, words, 0, 0);
    expect(words.length).toBe(1);
  });

  it("達到並存上限時不再生成", () => {
    const s = new Spawner();
    const words: WordEntity[] = [];
    for (let i = 0; i < MAX_CONCURRENT; i++) {
      const w = createWord("neon", 0, 100, 100);
      w.state = WordState.ACTIVE;
      words.push(w);
    }
    s.update(5, words, 0, 0);
    expect(words.length).toBe(MAX_CONCURRENT);
  });
});

describe("pickWord", () => {
  it("回傳單字池中的字", () => {
    const w = pickWord(0.5, new Set());
    expect(typeof w).toBe("string");
    expect(w.length).toBeGreaterThan(0);
  });

  it("盡量避開場上已存在的完整單字（允許同首字母）", () => {
    const rng = () => 0; // 固定挑 tier0 第一個可用字
    const w = pickWord(0, new Set(["go"]), rng);
    expect(w).not.toBe("go");
  });
});
