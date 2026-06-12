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

/**
 * 目前緩衝尾端已連續拼出的命令字前綴長度（0..command.length）。
 * 取最大的 k 使緩衝以命令字前 k 個字母結尾；供畫面高亮輸入進度。
 * 重新起拼會自然遞補（如 "settse" → 2），打錯中斷則回落。
 */
export function commandProgress(buffer: string, command: string): number {
  const b = buffer.toLowerCase();
  const c = command.toLowerCase();
  for (let k = Math.min(b.length, c.length); k > 0; k--) {
    if (b.endsWith(c.slice(0, k))) return k;
  }
  return 0;
}
