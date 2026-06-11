# NEON TYPE RACER

偽 3D 復古賽道打字遊戲。在無限延伸的霓虹賽道上奔馳，輸入迎面而來的英文單字擊碎障礙看板。

## 玩法
- **首字鎖定**：按下某字母會鎖定畫面上以該字母開頭、**距離最近**的單字。
- 鎖定後依序輸入剩餘字母；打完整字即擊碎並得分。
- 連續擊碎累積 **COMBO**，分數倍率上升；打錯字母會短暫硬直並重置連擊。
- 單字越過防線（衝到眼前）會扣血並產生撞擊手震；血量歸零即結束。
- 難度隨時間提升：速度變快、生成變密、單字變長、賽道開始蛇行。

操作：直接用鍵盤輸入英文 / 數字。標題畫面按任意鍵開始，結束畫面按 Enter 重玩。

## 開發 / 執行
```bash
npm install      # 安裝相依套件
npm run dev      # 啟動開發伺服器（http://localhost:5173）
npm run build    # 型別檢查 + production 打包到 dist/
npm run preview  # 預覽打包結果
npm run test     # 執行單元測試（投影數學 / 打字邏輯 / 難度曲線）
```

## 技術重點
- 純 Canvas2D，無 3D 引擎。地面採逐行 floor-casting，渲染到低解析離屏緩衝再放大，重現 Mode-7 復古感。
- 地面與精靈共用同一套投影與 `worldCurve`，確保賽道蛇行時文字與路面同步。
- 投影 / 打字 / 難度等純邏輯抽離為可單元測試的模組（見 `tests/`）。
- 音效以 WebAudio 即時合成，無音檔資產。

## 專案結構
```
src/
  main.ts            進入點（建立 canvas、等比縮放）
  game.ts            狀態機 + 主迴圈
  config.ts          所有可調參數
  engine/            projection / floor / sky / sprites（渲染與數學）
  entities/          word / particle
  systems/           spawner / typing / camera
  audio/sfx.ts       WebAudio 合成音效
  ui/hud.ts          HUD 與標題/結束疊層
  data/words.ts      分級單字池
tests/               vitest 單元測試
```
