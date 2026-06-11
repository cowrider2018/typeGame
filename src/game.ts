/**
 * 遊戲主控：狀態機(TITLE/PLAYING/GAMEOVER) + 主迴圈，
 * 依 spec 4 的順序執行 輸入 → 更新 → 渲染。
 */
import { Sfx } from "./audio/sfx.ts";
import {
  HEIGHT,
  MAX_HP,
  SCORE_PER_CHAR,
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
import { normalizeKey, processKey } from "./systems/typing.ts";
import {
  drawDamageVignette,
  drawGameOver,
  drawHud,
  drawTitle,
} from "./ui/hud.ts";
import { GameState, WordState, type WordEntity } from "./types.ts";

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
  private lockedId: number | null = null;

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

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.highScore = Number(localStorage.getItem(HS_KEY) ?? 0) || 0;
    window.addEventListener("keydown", (e) => this.onKey(e));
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
    this.lockedId = null;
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
    this.lockedId = null;
    this.state = GameState.GAMEOVER;
  }

  // ── 輸入 ──
  private onKey(e: KeyboardEvent): void {
    if (this.state === GameState.TITLE) {
      this.sfx.resume();
      this.beginRun();
      return;
    }
    if (this.state === GameState.GAMEOVER) {
      if (e.key === "Enter" || e.key === " ") {
        this.sfx.resume();
        this.beginRun();
      }
      return;
    }

    // PLAYING
    const key = normalizeKey(e.key);
    if (key === null) return;
    this.sfx.resume();
    if (this.stun > 0) return;

    const r = processKey(this.words, this.lockedId, key);
    this.lockedId = r.lockedId;
    switch (r.kind) {
      case "none":
        break;
      case "lock":
      case "progress":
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
        this.stun = 0.15;
        this.combo = 0;
        this.camera.addTrauma(0.12);
        this.sfx.error();
        break;
    }
  }

  private burstAt(w: WordEntity): void {
    const p = projectSprite(w.x3d, w.z3d, w.worldZ, this.amp);
    const f = fontPxForScale(p.scale);
    this.particles.burst(p.screenX, p.screenY - f * 0.5, p.scale, "#00ffcc");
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
    if (this.lockedId === w.id) this.lockedId = null;
  }

  // ── 渲染 ──
  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#05010f";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    drawSky(ctx, this.travel, this.amp);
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
      drawTitle(ctx, this.highScore, this.clock);
    } else if (this.state === GameState.GAMEOVER) {
      drawGameOver(ctx, this.score, this.highScore, this.isNewBest, this.clock);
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
