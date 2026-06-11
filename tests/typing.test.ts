import { describe, expect, it } from "vitest";
import { createWord } from "../src/entities/word.ts";
import { normalizeKey, processKey, selectTarget } from "../src/systems/typing.ts";
import { WordState, type WordEntity } from "../src/types.ts";

function active(text: string, z: number): WordEntity {
  const w = createWord(text, 0, z, z);
  w.state = WordState.ACTIVE;
  return w;
}

describe("normalizeKey", () => {
  it("接受 a-z 0-9 並轉小寫", () => {
    expect(normalizeKey("A")).toBe("a");
    expect(normalizeKey("7")).toBe("7");
  });
  it("拒絕非英數與多字元鍵", () => {
    expect(normalizeKey("Enter")).toBeNull();
    expect(normalizeKey("-")).toBeNull();
    expect(normalizeKey(" ")).toBeNull();
  });
});

describe("selectTarget", () => {
  it("挑首字母符合且 z3d 最小（最近）者", () => {
    const words = [active("cat", 30), active("car", 8), active("dog", 5)];
    expect(selectTarget(words, "c")?.text).toBe("car");
  });
  it("忽略非 ACTIVE 的單字", () => {
    const w = active("cat", 5);
    w.state = WordState.SPAWN;
    expect(selectTarget([w], "c")).toBeNull();
  });
  it("無符合回傳 null", () => {
    expect(selectTarget([active("dog", 5)], "z")).toBeNull();
  });
});

describe("processKey", () => {
  it("無鎖定時鎖定最近目標並消耗首字", () => {
    const words = [active("neon", 40), active("nitro", 10)];
    const r = processKey(words, null, "n");
    expect(r.kind).toBe("lock");
    if (r.kind === "lock") {
      expect(r.word.text).toBe("nitro");
      expect(r.word.state).toBe(WordState.LOCKED);
      expect(r.word.charIndex).toBe(1);
      expect(r.lockedId).toBe(r.word.id);
    }
  });

  it("鎖定後正確字元推進進度", () => {
    const w = active("go", 10);
    const lock = processKey([w], null, "g");
    const r = processKey([w], lock.lockedId, "o");
    expect(r.kind).toBe("destroy");
    expect(w.state).toBe(WordState.DESTROYED);
    expect(r.lockedId).toBeNull();
  });

  it("單字母直接擊碎", () => {
    const w = active("x", 10);
    const r = processKey([w], null, "x");
    expect(r.kind).toBe("destroy");
    expect(w.state).toBe(WordState.DESTROYED);
  });

  it("打錯字元維持鎖定並設定 errorFlash", () => {
    const w = active("dash", 10);
    const lock = processKey([w], null, "d");
    const r = processKey([w], lock.lockedId, "z");
    expect(r.kind).toBe("error");
    expect(w.state).toBe(WordState.LOCKED);
    expect(w.charIndex).toBe(1);
    expect(w.errorFlash).toBeGreaterThan(0);
    expect(r.lockedId).toBe(w.id);
  });

  it("無鎖定且無符合回傳 none", () => {
    const r = processKey([active("dog", 5)], null, "q");
    expect(r.kind).toBe("none");
    expect(r.lockedId).toBeNull();
  });

  it("鎖定目標消失（被 MISS）則退回無鎖定重新搜尋", () => {
    const w = active("dog", 5);
    w.state = WordState.MISS;
    const r = processKey([w], w.id, "d");
    expect(r.kind).toBe("none");
  });
});
