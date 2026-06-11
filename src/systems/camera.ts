/**
 * 相機手震（trauma 衰減模型）。撞擊/受傷時 addTrauma，
 * 每幀產生衰減中的隨機位移，套用到地面與精靈渲染。
 */
export class Camera {
  trauma = 0;
  offsetX = 0;
  offsetY = 0;

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt: number): void {
    // trauma 線性衰減；位移用 trauma^2 讓收尾更柔順
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const shake = this.trauma * this.trauma;
    const max = 26 * shake;
    this.offsetX = (Math.random() * 2 - 1) * max;
    this.offsetY = (Math.random() * 2 - 1) * max * 0.7;
  }
}
