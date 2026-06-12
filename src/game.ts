/**
 * 遊戲主控：狀態機(TITLE/PLAYING/GAMEOVER) + 主迴圈，
 * 依 spec 4 的順序執行 輸入 → 更新 → 渲染。
 */
import { Sfx } from "./audio/sfx.ts";
import {
  applyTheme,
  COLORS,
  currentThemeId,
  ERROR_STUN,
  HEIGHT,
  MAX_HP,
  SCORE_PER_CHAR,
  THEME_KEY,
  WIDTH,
  Z_DANGER,
} from "./config.ts";
import { FloorRenderer } from "./engine/floor.ts";
import {
  curveAmp,
  difficulty01,
  fontPxForScale,
  projectSprite,
} from "./engine/projection.ts";
import { drawSky } from "./engine/sky.ts";
import { drawWords } from "./engine/sprites.ts";
import { ParticleSystem } from "./entities/particle.ts";
import { Camera } from "./systems/camera.ts";
import { currentSpeed, Spawner } from "./systems/spawner.ts";
import { normalizeKey, processKey, refocus } from "./systems/typing.ts";
import { commandProgress, feedCommand } from "./systems/command.ts";
import {
  drawDamageVignette,
  drawGameOver,
  drawHud,
  drawSettings,
  drawTitle,
} from "./ui/hud.ts";
import { isThemeId, THEME_ORDER, THEMES } from "./themes.ts";
import { GameState, WordState, type WordEntity } from "./types.ts";

const COMMANDS = ["setting"];

const DESTROY_DUR = 0.45;
const MISS_DUR = 0.35;
const SPAWN_FADE = 0.4;
const HS_KEY = "neon-type-racer.best";

function multiplierFor(combo: number): number {
  return 1 + Math.floor(combo / 10) * 0.5;
}

export class Game {
  private ctx: CanvasRenderingContext2D;
  private state = GameState.TITLE;

  private words: WordEntity[] = [];
  private particles = new ParticleSystem();
  private camera = new Camera();
  private spawner = new Spawner();
  private sfx = new Sfx();
  private floor = new FloorRenderer();

  private score = 0;
  private combo = 0;
  private hp = MAX_HP;
  private prefix = ""; // 目前已輸入前綴；所有 text 以此開頭的單字同時聚焦

  private elapsed = 0; // 本局存活時間
  private travel = 0; // 累積前進距離（跨局連續以維持背景動態）
  private stun = 0;
  private damageFlash = 0;
  private clock = 0; // 全域動畫時鐘

  private amp = 0;
  private difficulty = 0;

  private highScore = 0;
  private isNewBest = false;
  private lastT = 0;

  // 設定選單
  private cmdBuffer = ""; // TITLE/GAMEOVER 偵測 "setting" 的滾動緩衝
  private settingIndex = 0; // 目前選取的主題索引（THEME_ORDER）
  private settingReturn: GameState = GameState.TITLE; // 關閉設定後返回的畫面

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.highScore = Number(localStorage.getItem(HS_KEY) ?? 0) || 0;
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (isThemeId(savedTheme)) applyTheme(savedTheme);
    this.syncBg();
    window.addEventListener("keydown", (e) => this.onKey(e));
  }

  /** 將背景色同步到 body / canvas（letterbox 區域）。 */
  private syncBg(): void {
    document.body.style.background = COLORS.bg;
    this.ctx.canvas.style.background = COLORS.bg;
  }

  start(): void {
    this.lastT = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  private beginRun(): void {
    this.sfx.resume();
    this.words = [];
    this.particles.clear();
    this.spawner.reset();
    this.score = 0;
    this.combo = 0;
    this.hp = MAX_HP;
    this.prefix = "";
    this.elapsed = 0;
    this.stun = 0;
    this.damageFlash = 0;
    this.isNewBest = false;
    this.state = GameState.PLAYING;
  }

  private gameOver(): void {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.isNewBest = true;
      localStorage.setItem(HS_KEY, String(this.highScore));
    }
    this.prefix = "";
    this.state = GameState.GAMEOVER;
  }

  // ── 輸入 ──
  private onKey(e: KeyboardEvent): void {
    this.sfx.resume();
    switch (this.state) {
      case GameState.TITLE:
      case GameState.GAMEOVER:
        this.handleMenuKey(e, this.state);
        return;
      case GameState.SETTINGS:
        this.handleSettingsKey(e);
        return;
      case GameState.PLAYING:
        this.handlePlayKey(e);
        return;
    }
  }

  /** TITLE / GAMEOVER：Enter/Space 開始；輸入 "setting" 進設定。 */
  private handleMenuKey(e: KeyboardEvent, screen: GameState): void {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.cmdBuffer = "";
      this.beginRun();
      return;
    }
    const r = feedCommand(this.cmdBuffer, e.key, COMMANDS);
    this.cmdBuffer = r.buffer;
    if (r.matched === "setting") this.openSettings(screen);
  }

  /** SETTINGS：方向鍵/WS 選擇並即時預覽，1-3 直選，Enter/Esc 套用並返回。 */
  private handleSettingsKey(e: KeyboardEvent): void {
    const n = THEME_ORDER.length;
    switch (e.key) {
      case "ArrowUp":
      case "w":
      case "W":
        e.preventDefault();
        this.selectTheme((this.settingIndex - 1 + n) % n);
        break;
      case "ArrowDown":
      case "s":
      case "S":
        e.preventDefault();
        this.selectTheme((this.settingIndex + 1) % n);
        break;
      case "Enter":
      case " ":
      case "Escape":
      case "Backspace":
        e.preventDefault();
        this.closeSettings();
        break;
      default:
        if (/^[1-9]$/.test(e.key)) {
          const i = Number(e.key) - 1;
          if (i < n) this.selectTheme(i);
        }
    }
  }

  private openSettings(from: GameState): void {
    this.cmdBuffer = "";
    this.settingReturn = from;
    const i = THEME_ORDER.indexOf(currentThemeId);
    this.settingIndex = i < 0 ? 0 : i;
    this.state = GameState.SETTINGS;
  }

  private selectTheme(i: number): void {
    this.settingIndex = i;
    applyTheme(THEME_ORDER[i]); // sky 漸層依 themeVersion 自動重建
    this.syncBg();
    this.sfx.typeHit(0);
  }

  private closeSettings(): void {
    localStorage.setItem(THEME_KEY, currentThemeId); // 主題已即時套用，持久化選擇
    this.state = this.settingReturn;
  }

  /** PLAYING：前綴多重聚焦打字。 */
  private handlePlayKey(e: KeyboardEvent): void {
    const key = normalizeKey(e.key);
    if (key === null) return;
    if (this.stun > 0) return;

    const r = processKey(this.words, this.prefix, key);
    this.prefix = r.prefix;
    switch (r.kind) {
      case "focus":
        this.sfx.typeHit(this.combo);
        break;
      case "destroy": {
        this.combo++;
        const mult = multiplierFor(this.combo);
        this.score += r.word.text.length * SCORE_PER_CHAR * mult;
        this.burstAt(r.word);
        this.sfx.destroy();
        break;
      }
      case "error":
        // 場上無字符合：保留聚焦並讓其短暫紅閃示意，不解除前綴。
        this.stun = 0.15;
        this.combo = 0;
        this.camera.addTrauma(0.12);
        this.sfx.error();
        for (const w of this.words) {
          if (w.state === WordState.LOCKED) w.errorFlash = ERROR_STUN;
        }
        break;
    }
  }

  private burstAt(w: WordEntity): void {
    const p = projectSprite(w.x3d, w.z3d, w.worldZ, this.amp);
    const f = fontPxForScale(p.scale);
    this.particles.burst(p.screenX, p.screenY - f * 0.5, p.scale, COLORS.burst);
  }

  // ── 更新 ──
  private update(dt: number): void {
    this.clock += dt;

    if (this.state === GameState.PLAYING) {
      this.elapsed += dt;
      this.difficulty = difficulty01(this.elapsed);
    }
    this.amp = curveAmp(this.difficulty);

    // 背景前進：遊玩用當前速度；標題/結束維持緩速滾動
    const speed =
      this.state === GameState.PLAYING ? currentSpeed(this.difficulty) : 7;
    this.travel += speed * dt;

    this.camera.update(dt);
    this.particles.update(dt);
    this.stun = Math.max(0, this.stun - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2);

    if (this.state !== GameState.PLAYING) return;

    this.spawner.update(dt, this.words, this.travel, this.difficulty);

    for (const w of this.words) {
      w.errorFlash = Math.max(0, w.errorFlash - dt);
      if (
        w.state === WordState.SPAWN ||
        w.state === WordState.ACTIVE ||
        w.state === WordState.LOCKED
      ) {
        w.spawnAge += dt;
        w.z3d = w.worldZ - this.travel;
        if (w.state === WordState.SPAWN && w.spawnAge >= SPAWN_FADE) {
          w.state = WordState.ACTIVE;
        }
        if (w.z3d <= Z_DANGER) this.triggerMiss(w);
      } else {
        w.deadAge += dt;
      }
    }

    // 移除完成動畫的物件
    this.words = this.words.filter((w) => {
      if (w.state === WordState.DESTROYED) return w.deadAge < DESTROY_DUR;
      if (w.state === WordState.MISS) return w.deadAge < MISS_DUR;
      return true;
    });

    // 由前綴重算聚焦：納入剛 ACTIVE 的新字、清掉已無符合者的殘留前綴。
    this.prefix = refocus(this.words, this.prefix);

    if (this.hp <= 0) this.gameOver();
  }

  private triggerMiss(w: WordEntity): void {
    w.state = WordState.MISS;
    w.deadAge = 0;
    this.hp--;
    this.combo = 0;
    this.damageFlash = 1;
    this.camera.addTrauma(0.7);
    this.sfx.damage();
    // 漏掉的字可能正聚焦中；殘留前綴由下一次 refocus 自動清理。
  }

  // ── 渲染 ──
  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    drawSky(ctx, this.travel, this.amp, this.clock);
    this.floor.render(
      ctx,
      this.travel,
      this.amp,
      this.camera.offsetX,
      this.camera.offsetY,
    );

    ctx.save();
    ctx.translate(this.camera.offsetX, this.camera.offsetY);
    drawWords(ctx, this.words, this.amp, this.clock);
    this.particles.draw(ctx);
    ctx.restore();

    drawDamageVignette(ctx, this.damageFlash);

    if (this.state === GameState.PLAYING || this.state === GameState.GAMEOVER) {
      drawHud(ctx, {
        score: this.score,
        combo: this.combo,
        multiplier: multiplierFor(this.combo),
        hp: this.hp,
        maxHp: MAX_HP,
        speedFrac: this.difficulty,
      });
    }
    if (this.state === GameState.TITLE) {
      drawTitle(ctx, this.highScore, this.clock, commandProgress(this.cmdBuffer, COMMANDS[0]));
    } else if (this.state === GameState.GAMEOVER) {
      drawGameOver(
        ctx,
        this.score,
        this.highScore,
        this.isNewBest,
        this.clock,
        commandProgress(this.cmdBuffer, COMMANDS[0]),
      );
    } else if (this.state === GameState.SETTINGS) {
      drawSettings(
        ctx,
        THEME_ORDER.map((id) => THEMES[id]),
        this.settingIndex,
        this.clock,
      );
    }
  }

  // ── 主迴圈 ──
  private frame(t: number): void {
    let dt = (t - this.lastT) / 1000;
    this.lastT = t;
    if (dt > 0.05) dt = 0.05; // 分頁切回時避免大跳動
    this.update(dt);
    this.render();
    requestAnimationFrame((nt) => this.frame(nt));
  }
}
