/**
 * 「祕密字」偵測：在 TITLE / GAMEOVER 畫面把玩家連續輸入的字母累積到滾動緩衝，
 * 當尾端等於某個命令字（如 "setting"）時觸發。純函式，方便單元測試。
 */

export interface CommandResult {
  buffer: string; // 更新後的滾動緩衝
  matched: string | null; // 命中的命令字，否則 null
}

/**
 * 餵入一次按鍵。
 * - 僅接受單一英文字母；其餘按鍵不改變緩衝、不觸發。
 * - 緩衝只保留尾端「最長命令字長度」的字元，避免無限成長。
 * - 命中任一命令字時回傳該字並清空緩衝。
 */
export function feedCommand(
  buffer: string,
  key: string,
  commands: string[],
): CommandResult {
  if (key.length !== 1 || !/[a-z]/i.test(key)) {
    return { buffer, matched: null };
  }
  const maxLen = commands.reduce((m, c) => Math.max(m, c.length), 0);
  if (maxLen === 0) return { buffer: "", matched: null };

  const next = (buffer + key.toLowerCase()).slice(-maxLen);
  for (const cmd of commands) {
    if (next.endsWith(cmd)) return { buffer: "", matched: cmd };
  }
  return { buffer: next, matched: null };
}
