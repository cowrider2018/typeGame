/**
 * 螢幕空間粒子系統：擊碎時的火花爆發 + 衝擊環。
 * （單字本體向後逸散的放大特效由 sprites 依 deadAge 處理。）
 */
import { COLORS, STYLE } from "../config.ts";
import type { Particle } from "../types.ts";

export class ParticleSystem {
  private parts: Particle[] = [];

  /** 在 (x,y) 噴出一束火花；size/數量隨 scale（越近越大）放大。 */
  burst(x: number, y: number, scale: number, color: string): void {
    const count = Math.min(48, 14 + Math.floor(scale * 1.2));
    const power = 120 + scale * 6;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.3 + Math.random() * 0.7);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.5,
        size: 1 + Math.random() * 3,
        color: Math.random() < 0.3 ? COLORS.burstSpark : color,
      });
    }
  }

  update(dt: number): void {
    const g = 260; // 重力
    const arr = this.parts;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        arr[i] = arr[arr.length - 1];
        arr.pop();
        continue;
      }
      p.vy += g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const arr = this.parts;
    ctx.save();
    // 霓虹用 "lighter" 疊加；卡通／Claude 用一般混合避免發光感
    if (STYLE.additiveParticles) ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const a = 1 - p.life / p.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = p.size * (0.4 + a);
      ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.restore();
  }

  clear(): void {
    this.parts.length = 0;
  }
}
