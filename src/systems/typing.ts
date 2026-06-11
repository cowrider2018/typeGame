/**
 * 首字鎖定打字邏輯（ZType 式）。processKey 為近純函式：
 * 只變更傳入單字實體的 charIndex/state，並回傳結果讓上層處理音效/計分。
 */
import { ERROR_STUN } from "../config.ts";
import { WordState, type WordEntity } from "../types.ts";

/** 將鍵盤輸入正規化為單一 a–z / 0–9 字元，否則回傳 null。 */
export function normalizeKey(raw: string): string | null {
  if (raw.length !== 1) return null;
  const k = raw.toLowerCase();
  return /[a-z0-9]/.test(k) ? k : null;
}

/** 在所有 ACTIVE 單字中，挑首字母符合且 z3d 最小（最近）的目標。 */
export function selectTarget(
  words: WordEntity[],
  key: string,
): WordEntity | null {
  let best: WordEntity | null = null;
  for (const w of words) {
    if (w.state !== WordState.ACTIVE) continue;
    if (w.text[0] !== key) continue;
    if (best === null || w.z3d < best.z3d) best = w;
  }
  return best;
}

export type TypeOutcome =
  | { kind: "none"; lockedId: null }
  | { kind: "lock"; word: WordEntity; lockedId: number }
  | { kind: "progress"; word: WordEntity; lockedId: number }
  | { kind: "destroy"; word: WordEntity; lockedId: null }
  | { kind: "error"; word: WordEntity; lockedId: number };

function lockedWord(words: WordEntity[], id: number | null): WordEntity | null {
  if (id === null) return null;
  const w = words.find((x) => x.id === id);
  return w && w.state === WordState.LOCKED ? w : null;
}

/**
 * 處理一次按鍵。回傳結果含更新後的 lockedId。
 * 完成或鎖定目標消失時 lockedId 變為 null。
 */
export function processKey(
  words: WordEntity[],
  lockedId: number | null,
  key: string,
): TypeOutcome {
  const locked = lockedWord(words, lockedId);

  if (locked) {
    const expected = locked.text[locked.charIndex];
    if (key === expected) {
      locked.charIndex++;
      if (locked.charIndex >= locked.text.length) {
        locked.state = WordState.DESTROYED;
        locked.deadAge = 0;
        return { kind: "destroy", word: locked, lockedId: null };
      }
      return { kind: "progress", word: locked, lockedId: locked.id };
    }
    locked.errorFlash = ERROR_STUN;
    return { kind: "error", word: locked, lockedId: locked.id };
  }

  // 無鎖定：嘗試鎖定最近的符合目標
  const target = selectTarget(words, key);
  if (!target) return { kind: "none", lockedId: null };

  target.state = WordState.LOCKED;
  target.charIndex = 1;
  if (target.charIndex >= target.text.length) {
    // 單字母直接擊碎
    target.state = WordState.DESTROYED;
    target.deadAge = 0;
    return { kind: "destroy", word: target, lockedId: null };
  }
  return { kind: "lock", word: target, lockedId: target.id };
}
