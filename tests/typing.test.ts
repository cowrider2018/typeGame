import { describe, expect, it } from "vitest";
import { createWord } from "../src/entities/word.ts";
import {
  matching,
  normalizeKey,
  processKey,
  refocus,
} from "../src/systems/typing.ts";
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

describe("matching", () => {
  it("回傳所有以前綴開頭且可聚焦的單字", () => {
    const words = [active("car", 30), active("cat", 10), active("dog", 5)];
    expect(matching(words, "c").map((w) => w.text).sort()).toEqual([
      "car",
      "cat",
    ]);
  });
  it("空前綴回傳空陣列；忽略非 ACTIVE/LOCKED", () => {
    const spawn = active("cat", 5);
    spawn.state = WordState.SPAWN;
    expect(matching([spawn], "c")).toEqual([]);
    expect(matching([active("cat", 5)], "")).toEqual([]);
  });
});

describe("refocus", () => {
  it("符合前綴者 LOCKED 並設 charIndex，其餘 ACTIVE 歸零", () => {
    const words = [active("cobra", 30), active("cat", 10), active("dog", 5)];
    const p = refocus(words, "ca");
    expect(p).toBe("ca");
    expect(words[1].state).toBe(WordState.LOCKED); // cat
    expect(words[1].charIndex).toBe(2);
    expect(words[0].state).toBe(WordState.ACTIVE); // cobra
    expect(words[0].charIndex).toBe(0);
    expect(words[2].state).toBe(WordState.ACTIVE); // dog
  });

  it("無人符合前綴時清空前綴", () => {
    const w = active("dog", 5);
    w.state = WordState.MISS;
    expect(refocus([w], "d")).toBe("");
  });
});

describe("processKey", () => {
  it("首字母聚焦所有同首字母單字", () => {
    const words = [active("car", 30), active("cat", 10), active("dog", 5)];
    const r = processKey(words, "", "c");
    expect(r.kind).toBe("focus");
    expect(r.prefix).toBe("c");
    refocus(words, r.prefix);
    expect(words[0].state).toBe(WordState.LOCKED);
    expect(words[1].state).toBe(WordState.LOCKED);
    expect(words[2].state).toBe(WordState.ACTIVE);
  });

  it("第二字母收斂聚焦集合", () => {
    const words = [active("cobra", 30), active("cat", 10)];
    refocus(words, "c"); // 兩者皆聚焦
    const r = processKey(words, "c", "a");
    expect(r.prefix).toBe("ca");
    refocus(words, r.prefix);
    expect(words[0].state).toBe(WordState.ACTIVE); // cobra 退出
    expect(words[1].state).toBe(WordState.LOCKED); // cat 維持
  });

  it("打完整字擊碎並清空前綴", () => {
    const w = active("go", 10);
    processKey([w], "", "g");
    const r = processKey([w], "g", "o");
    expect(r.kind).toBe("destroy");
    expect(w.state).toBe(WordState.DESTROYED);
    expect(r.prefix).toBe("");
  });

  it("單字母直接擊碎", () => {
    const w = active("x", 10);
    const r = processKey([w], "", "x");
    expect(r.kind).toBe("destroy");
    expect(w.state).toBe(WordState.DESTROYED);
  });

  it("延長不到但可作新字首時重錨、不算錯誤", () => {
    const words = [active("car", 10), active("dog", 8)];
    refocus(words, "ca"); // 聚焦 car
    const r = processKey(words, "ca", "d");
    expect(r.kind).toBe("focus");
    expect(r.prefix).toBe("d");
    refocus(words, r.prefix);
    expect(words[0].state).toBe(WordState.ACTIVE); // car 退出
    expect(words[1].state).toBe(WordState.LOCKED); // dog 聚焦
  });

  it("場上無字符合該鍵才算錯誤並保留前綴", () => {
    const words = [active("car", 10)];
    const r = processKey(words, "ca", "z");
    expect(r.kind).toBe("error");
    expect(r.prefix).toBe("ca"); // 保留先前聚焦
  });

  it("go/gold 並存：打 g,o 擊碎 go 而 gold 仍聚焦於 charIndex 2", () => {
    const words = [active("go", 10), active("gold", 20)];
    processKey(words, "", "g");
    const r = processKey(words, "g", "o");
    expect(r.kind).toBe("destroy");
    if (r.kind === "destroy") expect(r.word.text).toBe("go");
    expect(r.prefix).toBe("go"); // gold 仍以 go 開頭
    refocus(words, r.prefix);
    expect(words[0].state).toBe(WordState.DESTROYED);
    expect(words[1].state).toBe(WordState.LOCKED);
    expect(words[1].charIndex).toBe(2);
  });
});
