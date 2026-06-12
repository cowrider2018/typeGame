/**
 * 前綴多重聚焦打字邏輯。維護一個已輸入前綴字串，場上所有 text 以該前綴
 * 開頭的單字同時聚焦（state=LOCKED）；前綴變長則聚焦集合收斂。processKey 為
 * 近純函式：只變更傳入單字實體的 state/deadAge，並回傳新前綴讓上層處理音效/計分。
 */
import { WordState, type WordEntity } from "../types.ts";

/** 將鍵盤輸入正規化為單一 a–z / 0–9 字元，否則回傳 null。 */
export function normalizeKey(raw: string): string | null {
  if (raw.length !== 1) return null;
  const k = raw.toLowerCase();
  return /[a-z0-9]/.test(k) ? k : null;
}

/** 可被聚焦/匹配的單字（已生成完、尚未擊碎或漏掉）。 */
function isTargetable(w: WordEntity): boolean {
  return w.state === WordState.ACTIVE || w.state === WordState.LOCKED;
}

/** prefix 非空時，回傳所有 isTargetable 且 text 以 prefix 開頭的單字。 */
export function matching(words: WordEntity[], prefix: string): WordEntity[] {
  if (prefix === "") return [];
  return words.filter((w) => isTargetable(w) && w.text.startsWith(prefix));
}

/**
 * 由 prefix 重算聚焦視覺：符合者 LOCKED 並把 charIndex 設為 prefix 長度，
 * 其餘 ACTIVE 且 charIndex 歸零。若 prefix 已無任何符合者，回傳 ""（清掉殘留
 * 前綴，例如聚焦中的單字被 MISS / 擊碎後）。每幀呼叫以納入剛 ACTIVE 的新字。
 */
export function refocus(words: WordEntity[], prefix: string): string {
  const live = prefix !== "" && matching(words, prefix).length > 0 ? prefix : "";
  for (const w of words) {
    if (!isTargetable(w)) continue;
    const on = live !== "" && w.text.startsWith(live);
    w.state = on ? WordState.LOCKED : WordState.ACTIVE;
    w.charIndex = on ? live.length : 0;
  }
  return live;
}

export type TypeOutcome =
  | { kind: "focus"; prefix: string } // 建立／收斂／重錨聚焦
  | { kind: "destroy"; word: WordEntity; prefix: string }
  | { kind: "error"; prefix: string }; // 場上完全無字符合該鍵：保留原前綴

/**
 * 處理一次按鍵。先試以「前綴+鍵」延長收斂；延長不到則以「單鍵」重錨到新字首群；
 * 仍無符合才算真錯誤並保留原前綴。回傳新前綴（視覺由上層每幀 refocus 套用）。
 */
export function processKey(
  words: WordEntity[],
  prefix: string,
  key: string,
): TypeOutcome {
  // 1) 試延長目前前綴
  let next = prefix + key;
  let group = matching(words, next);
  // 2) 延長不到 → 改以單鍵重錨（prefix==="" 時與步驟 1 相同）
  if (group.length === 0) {
    next = key;
    group = matching(words, next);
  }
  // 3) 仍無符合 → 真錯誤，保留原前綴
  if (group.length === 0) return { kind: "error", prefix };

  // 單字文字唯一 → 至多一個剛好被前綴打完
  const done = group.find((w) => w.text.length === next.length);
  if (done) {
    done.state = WordState.DESTROYED;
    done.deadAge = 0;
    // 仍有更長的字以 next 開頭（如 go/gold）→ 維持前綴；否則回到無前綴
    const rest = matching(words, next).length > 0 ? next : "";
    return { kind: "destroy", word: done, prefix: rest };
  }
  return { kind: "focus", prefix: next };
}
