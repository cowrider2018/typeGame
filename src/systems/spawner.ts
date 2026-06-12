/**
 * 障礙物生成器：依難度調整生成間隔、選字（允許同首字母並存以支援前綴收斂，
 * 僅避免完全相同的文字），並把單字放在路面範圍內的隨機橫向位置。
 */
import {
  MAX_CONCURRENT,
  ROAD_HALF,
  SPAWN_INTERVAL_MAX,
  SPAWN_INTERVAL_MIN,
  SPEED_MAX,
  SPEED_MIN,
  Z_FAR,
} from "../config.ts";
import { pickWord } from "../data/words.ts";
import { lerp } from "../engine/projection.ts";
import { createWord } from "../entities/word.ts";
import { WordState, type WordEntity } from "../types.ts";

/** 當前生成間隔（秒）：難度越高越短。 */
export function spawnInterval(difficulty: number): number {
  return lerp(SPAWN_INTERVAL_MAX, SPAWN_INTERVAL_MIN, clamp01(difficulty));
}

/** 當前前進速度（世界單位/秒）：地面與單字共用。 */
export function currentSpeed(difficulty: number): number {
  return lerp(SPEED_MIN, SPEED_MAX, clamp01(difficulty));
}

export class Spawner {
  private timer = 0;

  reset(): void {
    this.timer = 0;
  }

  /** 推進計時器；必要時生成新單字並推入 words。 */
  update(
    dt: number,
    words: WordEntity[],
    travel: number,
    difficulty: number,
  ): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = spawnInterval(difficulty);

    const alive = words.filter(
      (w) => w.state !== WordState.DESTROYED && w.state !== WordState.MISS,
    );
    if (alive.length >= MAX_CONCURRENT) return;

    const used = new Set<string>();
    for (const w of alive) used.add(w.text);

    const text = pickWord(difficulty, used);
    const lane = (Math.random() * 2 - 1) * ROAD_HALF * 0.72;
    words.push(createWord(text, lane, travel + Z_FAR, Z_FAR));
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
