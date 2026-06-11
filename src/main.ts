import { HEIGHT, WIDTH } from "./config.ts";
import { Game } from "./game.ts";

const canvas = document.getElementById("game") as HTMLCanvasElement;

/** 將 1280x720 邏輯畫面等比縮放填滿視窗（保留比例、像素化放大）。 */
function fit(): void {
  const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
  canvas.style.width = `${Math.round(WIDTH * scale)}px`;
  canvas.style.height = `${Math.round(HEIGHT * scale)}px`;
}

window.addEventListener("resize", fit);
fit();

const game = new Game(canvas);
game.start();
