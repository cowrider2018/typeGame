import { describe, expect, it } from "vitest";
import { feedCommand } from "../src/systems/command.ts";

const CMDS = ["setting"];

describe("feedCommand", () => {
  it("連續輸入拼出命令字時觸發並清空緩衝", () => {
    let buf = "";
    let matched: string | null = null;
    for (const ch of "setting") {
      const r = feedCommand(buf, ch, CMDS);
      buf = r.buffer;
      matched = r.matched;
    }
    expect(matched).toBe("setting");
    expect(buf).toBe("");
  });

  it("前綴雜訊後仍能命中（滾動緩衝）", () => {
    let buf = "";
    let matched: string | null = null;
    for (const ch of "abcsetting") {
      const r = feedCommand(buf, ch, CMDS);
      buf = r.buffer;
      matched = r.matched;
    }
    expect(matched).toBe("setting");
  });

  it("非英文字母不改變緩衝也不觸發", () => {
    expect(feedCommand("sett", "Enter", CMDS)).toEqual({ buffer: "sett", matched: null });
    expect(feedCommand("sett", " ", CMDS)).toEqual({ buffer: "sett", matched: null });
    expect(feedCommand("sett", "5", CMDS)).toEqual({ buffer: "sett", matched: null });
  });

  it("緩衝長度不超過最長命令字", () => {
    let buf = "";
    for (const ch of "abcdefghij") buf = feedCommand(buf, ch, CMDS).buffer;
    expect(buf.length).toBeLessThanOrEqual("setting".length);
  });

  it("大小寫不敏感", () => {
    let buf = "";
    let matched: string | null = null;
    for (const ch of "SETTING") {
      const r = feedCommand(buf, ch, CMDS);
      buf = r.buffer;
      matched = r.matched;
    }
    expect(matched).toBe("setting");
  });
});
