// A fetal Doppler heartbeat: two filtered-noise "whooshes" per beat, at the week's heart rate.

export class Heartbeat {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private master: GainNode | null = null;
  private timer = 0;
  private next = 0;
  bpm = 140;
  get on() { return this.timer !== 0; }

  start() {
    if (this.on) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      // the womb sounds muffled: everything goes through a low-pass
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      this.master.connect(lp).connect(this.ctx.destination);
      // and a constant soft hiss under it, like the real device
      const hiss = this.ctx.createBufferSource();
      hiss.buffer = this.noise;
      hiss.loop = true;
      const hf = this.ctx.createBiquadFilter();
      hf.type = 'bandpass';
      hf.frequency.value = 400;
      hf.Q.value = 0.6;
      const hg = this.ctx.createGain();
      hg.gain.value = 0.035;
      hiss.connect(hf).connect(hg).connect(this.master);
      hiss.start();
    }
    void this.ctx.resume();
    this.master!.gain.value = 0.9;
    this.next = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = 0;
    if (this.master) this.master.gain.value = 0;
    void this.ctx?.suspend();
  }

  private whoosh(at: number, gain: number, freq: number, dur: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(freq * 1.4, at);
    bp.frequency.exponentialRampToValueAtTime(freq, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.02);
  }

  private schedule() {
    const ctx = this.ctx!;
    const period = 60 / this.bpm;
    while (this.next < ctx.currentTime + 0.25) {
      this.whoosh(this.next, 0.9, 260, period * 0.42);
      this.whoosh(this.next + period * 0.38, 0.5, 200, period * 0.38);
      this.next += period;
    }
  }
}
