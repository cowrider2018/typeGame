import { describe, expect, it } from "vitest";
import { commandProgress, feedCommand } from "../src/systems/command.ts";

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

describe("commandProgress", () => {
  it("空緩衝為 0", () => {
    expect(commandProgress("", "setting")).toBe(0);
  });

  it("逐字累進對應前綴長度", () => {
    expect(commandProgress("s", "setting")).toBe(1);
    expect(commandProgress("se", "setting")).toBe(2);
    expect(commandProgress("sett", "setting")).toBe(4);
    expect(commandProgress("settin", "setting")).toBe(6);
  });

  it("滾動緩衝取尾端最長符合前綴", () => {
    expect(commandProgress("xse", "setting")).toBe(2);
  });

  it("中斷後重新起拼可遞補", () => {
    expect(commandProgress("settse", "setting")).toBe(2);
  });

  it("完全不符回 0", () => {
    expect(commandProgress("abc", "setting")).toBe(0);
  });

  it("大小寫不敏感", () => {
    expect(commandProgress("SE", "setting")).toBe(2);
  });
});
