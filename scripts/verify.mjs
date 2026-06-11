import { chromium } from "playwright";

const errors = [];
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("console", (m) => {
  // 忽略 favicon 等資源 404，只關心真正的 JS 執行錯誤
  if (m.type() === "error" && !/Failed to load resource/.test(m.text())) {
    errors.push("console.error: " + m.text());
  }
});
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.screenshot({ path: "scripts/shot-title.png" });

// 開始遊戲 + 等障礙物生成
await page.keyboard.press("Space");
await page.waitForTimeout(2500);
await page.screenshot({ path: "scripts/shot-play.png" });

// 嘗試打字（送出 a-z 看是否會鎖定/擊碎而不報錯）
for (const k of "abcdefghijklmnopqrstuvwxyz") {
  await page.keyboard.press(k);
  await page.waitForTimeout(40);
}
await page.waitForTimeout(800);
await page.screenshot({ path: "scripts/shot-typed.png" });

await browser.close();

if (errors.length) {
  console.log("RUNTIME ERRORS:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("OK: no console/page errors. screenshots written to scripts/.");
