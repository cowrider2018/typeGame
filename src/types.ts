export enum WordState {
  SPAWN = "SPAWN", // 剛生成、淡入中
  ACTIVE = "ACTIVE", // 可被聚焦（首字未符合目前前綴）
  LOCKED = "LOCKED", // 聚焦中：text 以目前已輸入前綴開頭（可同時多個）
  DESTROYED = "DESTROYED", // 擊碎逸散動畫中
  MISS = "MISS", // 越過玩家、即將移除
}

export interface WordEntity {
  id: number;
  text: string;
  charIndex: number; // 已正確輸入的字元數
  x3d: number; // 相對路中心的橫向世界座標
  worldZ: number; // 絕對前進座標（固定）；z3d = worldZ - travel
  z3d: number; // 與玩家的距離（每幀由 worldZ - travel 推導）
  state: WordState;
  spawnAge: number; // 自生成起的秒數（淡入用）
  errorFlash: number; // 打錯時的紅閃殘量（秒）
  deadAge: number; // 進入 DESTROYED/MISS 後的秒數
  bubbleSeed: number; // 0..1 固定亂數，決定對話框朝車外緣＋上方偏移的不規則量
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export enum GameState {
  TITLE = "TITLE",
  PLAYING = "PLAYING",
  GAMEOVER = "GAMEOVER",
  SETTINGS = "SETTINGS", // 主題設定選單（自 TITLE / GAMEOVER 進入）
}

/** 投影結果（螢幕座標 + 縮放係數）。 */
export interface Projected {
  screenX: number;
  screenY: number;
  scale: number;
}
