/**
 * 純合成音效（無音檔）。AudioContext 必須在使用者手勢後才會啟動，
 * 故第一次按鍵時呼叫 resume()。所有音效以振盪器 + 噪音 + 包絡合成。
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;

  /** 在使用者手勢中呼叫以建立/解鎖 AudioContext。 */
  resume(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private now(): number {
    return this.ctx!.currentTime;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
  ): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t = this.now();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain: number, slideHz = 800): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t = this.now();
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(4000, t);
    filt.frequency.exponentialRampToValueAtTime(slideHz, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  /** 打對一個字母：短 blip，音高隨 combo 升高。 */
  typeHit(combo: number): void {
    const freq = 520 + Math.min(24, combo) * 26;
    this.tone(freq, 0.08, "square", 0.18);
  }

  /** 擊碎整個字：噪音爆破 + 下掃。 */
  destroy(): void {
    this.noise(0.32, 0.5, 200);
    this.tone(420, 0.3, "sawtooth", 0.16, 90);
  }

  /** 打錯字元：低頻 buzz。 */
  error(): void {
    this.tone(120, 0.14, "square", 0.16, 80);
  }

  /** 漏字受傷：下行鋸齒。 */
  damage(): void {
    this.tone(300, 0.45, "sawtooth", 0.28, 60);
    this.noise(0.3, 0.3, 150);
  }
}
