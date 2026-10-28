// Keeps the ray-marched views from monopolising the GPU (which the browser and the rest of the desktop share):
// a fixed pixel budget instead of device resolution, a 30 fps cap, and a watchdog on the measured GPU time
// per frame that shrinks the budget fast and grows it back slowly.

interface TimerExt { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

export class Governor {
  budget: number;
  readonly min = 40_000;
  readonly max: number;
  /** smoothed GPU milliseconds per frame (0 until measured) */
  gpuMs = 0;
  /** smoothed milliseconds between drawn frames */
  intervalMs = 0;
  readonly frameMs = 1000 / 30;
  onChange?: () => void;

  private ext: TimerExt | null;
  private active: WebGLQuery | null = null;
  private pending: WebGLQuery[] = [];
  private lastDraw = 0;
  private sinceChange = 0;

  constructor(private gl: WebGL2RenderingContext, mobile: boolean) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null;
    // big desktop screens can afford close to native resolution; the watchdog trims it if the GPU can't
    this.max = mobile ? 320_000 : 1_800_000;
    this.budget = mobile ? 110_000 : 320_000;
  }

  /** Is it time to draw another frame? */
  due(now: number) {
    return now - this.lastDraw >= this.frameMs - 3;
  }

  /** Device pixel ratio that fits the budget for a canvas of this CSS size. */
  pixelRatio(cssW: number, cssH: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return Math.min(dpr, Math.max(0.2, Math.sqrt(this.budget / Math.max(1, cssW * cssH))));
  }

  begin(now: number) {
    if (this.lastDraw) {
      const iv = now - this.lastDraw;
      this.intervalMs = this.intervalMs ? this.intervalMs * 0.8 + iv * 0.2 : iv;
      // without a GPU timer the interval is the only signal; a very long one means the GPU is drowning
      if (!this.ext && iv > 150 && iv < 2000) this.scale(0.55);
    }
    this.lastDraw = now;
    if (this.ext && !this.active && this.pending.length < 4) {
      this.active = this.gl.createQuery();
      if (this.active) this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.active);
    }
  }

  end() {
    if (this.ext && this.active) {
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.pending.push(this.active);
      this.active = null;
    }
    this.poll();
    this.adapt();
  }

  /** After a lost context: start again small. */
  reset() {
    this.active = null;
    this.pending = [];
    this.budget = this.min * 1.5;
    this.gpuMs = 0;
    this.onChange?.();
  }

  private poll() {
    const gl = this.gl;
    let worst = 0;
    while (this.pending.length) {
      const q = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      this.pending.shift();
      const disjoint = gl.getParameter(this.ext!.GPU_DISJOINT_EXT);
      const ms = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
      gl.deleteQuery(q);
      if (disjoint || !(ms > 0)) continue;
      this.gpuMs = this.gpuMs ? this.gpuMs * 0.7 + ms * 0.3 : ms;
      worst = Math.max(worst, ms);
    }
    if (worst > 30) this.scale(0.55);
  }

  private adapt() {
    if (++this.sinceChange < 12) return;
    if (this.ext) {
      if (!this.gpuMs) return;
      if (this.gpuMs > 11) this.scale(0.8);
      else if (this.gpuMs < 5.5) this.scale(this.gpuMs < 3 ? 1.25 : 1.1);
    } else if (this.intervalMs) {
      if (this.intervalMs > 48) this.scale(0.8);
      else if (this.intervalMs < 36) this.scale(1.06);
    }
  }

  private scale(f: number) {
    const b = Math.min(this.max, Math.max(this.min, this.budget * f));
    this.sinceChange = 0;
    if (Math.abs(b - this.budget) / this.budget < 0.04) return;
    this.budget = b;
    if (f < 1) {
      // frames already in flight were drawn at the old size; don't let them trigger another cut
      this.gpuMs *= f;
      this.pending.forEach(q => this.gl.deleteQuery(q));
      this.pending = [];
    }
    this.onChange?.();
  }
}
