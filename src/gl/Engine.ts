import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import common from './shaders/common.glsl?raw';
import fetusGlsl from './shaders/fetus.glsl?raw';
import sacGlsl from './shaders/sac.glsl?raw';
import wombFrag from './shaders/womb.frag.glsl?raw';
import bellyBgFrag from './shaders/bellyBg.frag.glsl?raw';
import scanFrag from './shaders/us2d.frag.glsl?raw';
import { FetusRig, growth } from './FetusRig';
import { Governor } from './Governor';
import { lin } from './lin';
import { BabySwitch, BabyLayer, MotherLayer } from './SceneMeshes';

export type View = 'belly' | 'womb' | 'scan';
export type Look = 'natural' | 'hd';
export type ScanPreset = 'profile' | 'head' | 'chest';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export { lin };

/** Crown-rump length in cm (the model's unit length) */
export const crlCm = (w: number) => lin(w, [[4.2, 0.07], [5, 0.2], [6, 0.45], [7, 1.0], [8, 1.6], [9, 2.3], [10, 3.1], [11, 4.1], [12, 5.4], [13, 6.7], [14, 8.0], [15, 9.3], [16, 10.8], [17, 12], [18, 13.2], [19, 14.3], [20, 16.4], [24, 21], [28, 25], [32, 29], [36, 32.5], [40, 35], [42, 35.5]]);

export function stageOf(w: number) {
  if (w < 2.3) return { stage: 0, t: 0 };
  if (w < 3) return { stage: 1, t: (w - 2.3) / 0.7 };
  if (w < 4.2) return { stage: 2, t: (w - 3) / 1.2 };
  return { stage: 3, t: 1 };
}

interface CamState { pos: THREE.Vector3; target: THREE.Vector3 }

/** The belly view's camera (cm; the pubic bone is at y = 0): her from the head to the thighs, a little from the side */
const BELLY_HOME: [number, number, number] = [190, 48, 98];
const BELLY_TARGET: [number, number, number] = [0, 30, 5];

export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000);
  readonly controls: OrbitControls;
  readonly rig = new FetusRig();
  private scene = new THREE.Scene();
  /** the mother, drawn after everything else with a fresh depth buffer */
  private motherScene = new THREE.Scene();
  private quad: THREE.Mesh;
  private particles: THREE.Points;
  readonly babies = new BabySwitch();
  private wombBaby: BabyLayer;
  private bellyBaby: BabyLayer;
  private mother: MotherLayer;
  private mats: Record<View | 'early', THREE.ShaderMaterial>;
  private compiled = new Set<THREE.Material>();
  private compiling = new Set<THREE.Material>();
  readonly governor: Governor;
  /** true until the first view's shader is ready */
  loading = true;
  /** the WebGL context was lost (GPU reset); waiting for it to come back */
  lost = false;
  onLost?: (lost: boolean) => void;
  onReady?: () => void;
  private shared: Record<string, THREE.IUniform>;
  private camStates: Record<'belly' | 'womb', CamState>;
  private last = performance.now();
  private t = 0;
  private lastT = 0;
  private cssW = 1;
  private cssH = 1;

  week = 20;
  view: View = 'womb';
  look: Look = 'natural';
  xray = 0.65;
  scanPreset: ScanPreset = 'profile';
  scanRot = 0;
  scanOff = 0;
  /** the part of the canvas not covered by the panel, in CSS px */
  viewRect = { x: 0, y: 0, w: 1, h: 1 };
  paused = false;
  /** for checks: hold the fetus still (0) instead of letting it float */
  driftOverride: number | undefined;
  /** what the overlays need */
  readonly info = { cmPerUnit: 1, bpm: 140, pulse: 0, stage: 3, scanDepthCm: 10, fan: { x: 0, y: 0, r: 1, half: 0.6 } };
  onFrame?: () => void;

  constructor(private canvas: HTMLCanvasElement) {
    // the stencil marks the mother's silhouette, so the uterus and baby inside never show outside her
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = true;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.governor = new Governor(this.renderer.getContext() as WebGL2RenderingContext, mobile);
    this.governor.onChange = () => this.resize();
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
      this.compiled.clear();
      this.compiling.clear();
      this.onLost?.(true);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.governor.reset();
      this.onLost?.(false);
    });

    const sharedU = {
      uProjInv: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uViewProj: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      // the sac
      uWall: { value: new THREE.Vector4(0, 0, 0, 2) },
      uWallR: { value: new THREE.Vector3(1, 1.12, 0.95) },
      uPlac: { value: new THREE.Vector4() },
      uPlacN: { value: new THREE.Vector3(0, 0, 1) },
      uCordA: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uCordB: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uCordC: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uCordBound: { value: new THREE.Vector4(0, 0, 0, -1) },
      uCordR: { value: 0.03 },
      uCordS: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uPixAng: { value: 0.002 },
      uYolk: { value: new THREE.Vector4() },
      uYolkDuct: { value: new THREE.Vector4() },
      uAmnion: { value: new THREE.Vector4() },
      uZona: { value: new THREE.Vector4() },
      uStage: { value: 3 },
      uZero: { value: 0 },
      uStageT: { value: 1 },
      uFetusVis: { value: new THREE.Vector2(0, 1.01) },
    };
    this.shared = { ...this.rig.u, ...sharedU } as unknown as Record<string, THREE.IUniform>;

    const make = (frag: string, own: Record<string, THREE.IUniform>, parts: string[], early = 0) =>
      new THREE.ShaderMaterial({
        defines: { EARLY: early },
        vertexShader: VERT,
        fragmentShader: [common, ...parts, frag].join('\n'),
        uniforms: { ...this.shared, ...own },
        depthTest: true,
        depthWrite: true,
        depthFunc: THREE.AlwaysDepth,
      });

    const wombU = {
      uMode: { value: 0 },
      uLight: { value: new THREE.Vector3(0.3, 0.8, 0.5) },
      uHigh: { value: mobile ? 0 : 1 },
      uDebug: { value: 0 },
    };
    this.mats = {
      womb: make(wombFrag, wombU, [fetusGlsl, sacGlsl]),
      early: make(wombFrag, wombU, [fetusGlsl, sacGlsl], 1),
      // the belly view's backdrop; the mother and what's inside her are meshes
      belly: make(bellyBgFrag, {}, []),
      scan: make(scanFrag, {
        uApex: { value: new THREE.Vector2() },
        uRadPx: { value: 100 },
        uFanHalf: { value: 0.6 },
        uO: { value: new THREE.Vector3() },
        uU: { value: new THREE.Vector3(1, 0, 0) },
        uV: { value: new THREE.Vector3(0, -1, 0) },
        uDepth: { value: 3 },
        uSkin: { value: 0.2 },
        uSpeckF: { value: 100 },
        uFetusOn: { value: 1 },
        uOrg: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) },
        uHeartAx: { value: new THREE.Vector3(0, 1, 0) },
        uPulse: { value: 0 },
      }, [fetusGlsl, sacGlsl]),
    };

    // the backdrop writes no depth, so the meshes in front of it test against nothing
    this.mats.belly.depthWrite = false;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(geo, this.mats.womb);
    this.quad.frustumCulled = false;
    this.quad.renderOrder = -2;
    this.scene.add(this.quad);
    this.particles = makeParticles();
    this.scene.add(this.particles);

    const meshU = { uLight: wombU.uLight, uMode: wombU.uMode, uRes: sharedU.uRes, uTime: sharedU.uTime, uZero: sharedU.uZero };
    this.wombBaby = new BabyLayer(meshU, 0);
    this.scene.add(this.wombBaby.group);
    this.mother = new MotherLayer({ uRes: sharedU.uRes, uTime: sharedU.uTime, uZero: sharedU.uZero });
    this.bellyBaby = new BabyLayer({ ...meshU, uLight: this.mother.u.uKey }, 1, true);
    this.scene.add(this.mother.stencil, this.mother.inner, this.bellyBaby.group);
    this.motherScene.add(this.mother.mesh);
    // fetch her while the first shader compiles
    this.mother.load();

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.camStates = {
      womb: { pos: new THREE.Vector3(0.95, 0.3, 1.6), target: new THREE.Vector3() },
      belly: { pos: new THREE.Vector3(...BELLY_HOME), target: new THREE.Vector3(...BELLY_TARGET) },
    };
    this.applyCam();
  }

  setView(v: View) {
    if (v === this.view) return;
    this.saveCam();
    this.view = v;
    this.applyCam();
  }

  /** Embryos are shown from the side, like the classic C-shaped pictures; fetuses from the front, facing us. */
  private wombHome() {
    return this.week < 10.5 ? new THREE.Vector3(1.95, 0.3, 0.6) : new THREE.Vector3(0.75, 0.02, 1.45);
  }

  resetCamera() {
    if (this.view === 'womb') this.camStates.womb.pos.copy(this.wombHome());
    if (this.view === 'belly') this.camStates.belly.pos.set(...BELLY_HOME);
    this.applyCam();
  }

  private saveCam() {
    if (this.view === 'scan') return;
    this.camStates[this.view].pos.copy(this.camera.position);
    this.camStates[this.view].target.copy(this.controls.target);
  }

  private applyCam() {
    const c = this.controls;
    if (this.view === 'scan') {
      c.enabled = false;
      return;
    }
    c.enabled = true;
    const s = this.camStates[this.view];
    this.camera.position.copy(s.pos);
    c.target.copy(s.target);
    if (this.view === 'womb') {
      c.minDistance = 0.4;
      c.maxDistance = 2.2;
      c.minPolarAngle = 0.05;
      c.maxPolarAngle = Math.PI - 0.05;
      c.enableZoom = true;
    } else {
      c.minDistance = 55;
      c.maxDistance = 380;
      c.minPolarAngle = 0.9;
      c.maxPolarAngle = 2.0;
    }
    c.update();
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.cssW = w;
    this.cssH = h;
    this.renderer.setPixelRatio(this.governor.pixelRatio(w, h));
    this.renderer.setSize(w, h, false);
  }

  /** Called on every animation frame; draws at most 30 times a second. */
  frame() {
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (this.lost) return;
    // even while paused behind a modal, get the shader compiling so the scene is ready when it closes
    if (this.paused) {
      this.useReadyMaterial();
      return;
    }
    this.t += dt;
    if (!this.governor.due(now)) return;
    if (!this.useReadyMaterial()) return;
    this.update();
    this.governor.begin(now);
    this.draw();
    this.governor.end();
    this.onFrame?.();
  }

  /** The view needs a model that hasn't arrived yet (the womb falls back on the ray-marched baby instead). */
  get waitingForModel() {
    return this.view === 'belly' && !this.mother.ready;
  }

  private draw() {
    const r = this.renderer;
    r.render(this.scene, this.camera);
    if (this.view === 'belly' && this.mother.ready) {
      // she covers whatever is inside her, except where the x-ray fades her skin
      r.autoClear = false;
      r.clearDepth();
      r.render(this.motherScene, this.camera);
      r.autoClear = true;
    }
  }

  /** Render immediately (for snapshots). With a time, jumps the animation clock there first (for checks). */
  renderNow(time?: number) {
    if (time !== undefined) this.t = time;
    if (this.lost || !this.useReadyMaterial()) return false;
    this.update();
    this.draw();
    return true;
  }

  /** For checks: draw n frames through the governor and report the measured GPU time and the budget it settles on. */
  async bench(n = 30) {
    for (let i = 0; i < n; i++) {
      if (this.useReadyMaterial()) {
        this.t += 1 / 30;
        this.update();
        this.governor.begin(performance.now());
        this.draw();
        this.governor.end();
      }
      await new Promise(r => setTimeout(r, 40));
    }
    return { gpuMs: +this.governor.gpuMs.toFixed(2), budget: Math.round(this.governor.budget), px: +this.renderer.getPixelRatio().toFixed(3) };
  }

  /** After the first view is up, compile the other views one at a time in the background, so tabs switch instantly. */
  private prewarm() {
    const queue = [this.mats.belly, this.mats.scan, this.mats.womb].filter(m => !this.compiled.has(m));
    const next = () => {
      const m = queue.shift();
      if (!m || this.lost) return;
      if (this.compiled.has(m) || this.compiling.has(m)) return void setTimeout(next, 500);
      this.compiling.add(m);
      const scratch = new THREE.Scene();
      const mesh = new THREE.Mesh(this.quad.geometry, m);
      mesh.frustumCulled = false;
      scratch.add(mesh);
      this.renderer.compileAsync(scratch, this.camera).then(
        () => { this.compiling.delete(m); this.compiled.add(m); setTimeout(next, 500); },
        () => { this.compiling.delete(m); },
      );
    };
    setTimeout(next, 1000);
  }

  /** The material the current view and week need. */
  private wantedMaterial() {
    if (this.view === 'womb' && stageOf(this.week).stage < 3) return this.mats.early;
    return this.mats[this.view];
  }

  /**
   * Shaders compile in the background (KHR_parallel_shader_compile), so a big ray-marching program never
   * freezes the page. Until the wanted one is ready, keep showing the previous one.
   */
  private useReadyMaterial() {
    const want = this.wantedMaterial();
    if (this.compiled.has(want)) {
      this.quad.material = want;
      if (this.loading) {
        this.loading = false;
        this.onReady?.();
        this.prewarm();
        // the baby stages arrive nearest-week first
        void this.babies.preloadAll(this.week);
      }
      return true;
    }
    if (!this.compiling.has(want)) {
      this.compiling.add(want);
      const scratch = new THREE.Scene();
      const m = new THREE.Mesh(this.quad.geometry, want);
      m.frustumCulled = false;
      scratch.add(m);
      this.renderer.compileAsync(scratch, this.camera).then(
        () => { this.compiling.delete(want); this.compiled.add(want); },
        () => { this.compiling.delete(want); },
      );
    }
    return this.compiled.has(this.quad.material as THREE.Material);
  }

  private update() {
    const w = this.week;
    const { stage, t: stageT } = stageOf(w);
    this.info.stage = stage;
    this.rig.drift = this.driftOverride ?? (this.view === 'womb' && w < 30 ? THREE.MathUtils.clamp((30 - w) / 14, 0.15, 1) : 0);
    this.rig.update(Math.max(w, 4.2), this.t);
    this.info.bpm = this.rig.state.bpm;
    this.info.pulse = this.rig.state.heartPulse;
    const dt = THREE.MathUtils.clamp(this.t - this.lastT, 0, 1);
    this.lastT = this.t;
    this.babies.update(w, dt);
    // the meshes float with the rig's drift, with a slow sway and breathing of their own
    const bg = this.wombBaby.group;
    bg.quaternion.copy(this.rig.state.rot).multiply(new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0.03 * Math.sin(this.t * 0.21), 0.05 * Math.sin(this.t * 0.13), 0.02 * Math.sin(this.t * 0.17))));
    bg.scale.setScalar(1 + 0.004 * Math.sin(this.t * 1.3));
    this.wombBaby.update(this.babies);
    this.bellyBaby.update(this.babies);
    // the ray-marched embryo takes the pixels the meshes leave
    (this.shared.uFetusVis.value as THREE.Vector2).set(...this.babies.range(-1));

    const U = this.shared;
    U.uTime.value = this.t;
    U.uStage.value = stage;
    U.uStageT.value = stageT;
    this.updateSac(w, stage, stageT);

    // camera: frame the visible region (the part not covered by the panel)
    const cam = this.camera;
    const vr = this.viewRect;
    const W = this.cssW, H = this.cssH;
    cam.aspect = W / H;
    const baseFov = this.view === 'belly' ? 30 : 34;
    const visFrac = Math.max(0.3, vr.h / H);
    cam.fov = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov / 2)) / visFrac) * 180) / Math.PI;
    const offX = W / 2 - (vr.x + vr.w / 2);
    const offY = H / 2 - (vr.y + vr.h / 2);
    cam.setViewOffset(W, H, offX, offY, W, H);
    if (this.view !== 'scan') this.controls.update();
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    U.uProjInv.value.copy(cam.projectionMatrixInverse);
    U.uCamWorld.value.copy(cam.matrixWorld);
    U.uViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uCamPos.value.copy(cam.position);
    const px = this.renderer.getPixelRatio();
    U.uRes.value.set(W * px, H * px);
    U.uPixAng.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / Math.max(1, H * px);

    this.particles.visible = this.view === 'womb' && stage === 3;
    this.wombBaby.group.visible = this.view === 'womb' && stage === 3;
    const belly = this.view === 'belly';
    this.mother.stencil.visible = this.mother.inner.visible = this.bellyBaby.group.visible = belly && this.mother.ready;
    if (this.view === 'womb') this.updateWomb();
    else if (this.view === 'belly') this.updateBelly(w);
    else this.updateScan(w, stage);
    const pm = this.particles.material as THREE.ShaderMaterial;
    pm.uniforms.uTime.value = this.t;
    pm.uniforms.uPx.value = H * px / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    pm.uniforms.uHd.value = this.look === 'hd' ? 1 : 0;
  }

  /** What the cord, yolk sac and amnion fit around: the rig's body, or the baby mesh while one is showing. */
  private fetusFrame() {
    const st = this.rig.state;
    const b = this.view === 'womb' ? this.babies.main() : undefined;
    if (!b) return st;
    const q = this.wombBaby.group.quaternion;
    return { navel: b.navel.clone().applyQuaternion(q), navelDir: b.navelDir.clone().applyQuaternion(q), centre: new THREE.Vector3(), extent: b.extent };
  }

  private updateSac(w: number, stage: number, stageT: number) {
    const U = this.shared;
    const st = this.fetusFrame();
    if (stage < 3) {
      this.info.cmPerUnit = stage < 2 ? 0.0167 : 0.028;
      U.uWall.value.set(0, 0, 0, stage < 2 ? 2.6 : 2.4);
      (U.uWallR.value as THREE.Vector3).set(1, 1, stage < 2 ? 1.6 : 1);
      U.uZona.value.set(0, 0, 0, stage < 2 ? 0.375 : stageT < 0.75 ? 0.375 : 0);
      U.uAmnion.value.set(0, 0, 0, 0);
      U.uYolk.value.set(0, 0, 0, 0);
      U.uCordBound.value.set(0, 0, 0, -1);
      U.uPlac.value.set(0, 0, 100, 0.001);
      return;
    }
    U.uZona.value.set(0, 0, 0, 0);
    const cm = crlCm(w);
    this.info.cmPerUnit = cm;
    // the real sac gets tight late on; the rendered wall never comes closer than the camera can go,
    // so the view always stays inside the womb
    // real sac radius over CRL: from mean gestational-sac diameter early, from the uterine cavity later
    const Rreal = lin(w, [[4.2, 3.0], [5, 2.0], [6, 1.67], [7, 1.25], [8, 1.0], [10, 0.72], [12, 0.58], [16, 0.53], [20, 0.47], [28, 0.45], [40, 0.43]]);
    // the 3D view keeps the camera inside a roomier womb; the scan shows the real, tight one
    const R = this.view === 'scan' ? Rreal : Math.max(Rreal, 2.45);
    const wallR = U.uWallR.value as THREE.Vector3;
    wallR.set(1, 1.12, 0.95);
    // placenta up and to the side (a common lateral-fundal position), so the cord leaves the navel sideways
    // instead of wrapping round the back
    const pd = new THREE.Vector3(-0.8, 0.5, -0.3).normalize();
    // the embryo sits off-centre in a big early sac, toward the placenta side
    const off = Math.max(0, R - st.extent * 1.1) * 0.3;
    const wc = pd.clone().multiplyScalar(off);
    U.uWall.value.set(wc.x, wc.y, wc.z, R);
    const surf = (d: THREE.Vector3) => {
      const k = R / Math.sqrt((d.x / wallR.x) ** 2 + (d.y / wallR.y) ** 2 + (d.z / wallR.z) ** 2);
      return wc.clone().addScaledVector(d, k);
    };
    const plR = lin(w, [[5, 1.2], [6, 0.95], [8, 0.75], [12, 0.55], [20, 0.42], [40, 0.33]]);
    const plC = surf(pd).addScaledVector(pd, plR * 0.12);
    U.uPlac.value.set(plC.x, plC.y, plC.z, plR);
    (U.uPlacN.value as THREE.Vector3).copy(pd).negate();

    // the cord: from the navel out, around, and into the middle of the placenta
    const cordR = lin(w, [[5, 0.045], [8, 0.045], [10, 0.04], [14, 0.033], [20, 0.028], [40, 0.024]]);
    U.uCordR.value = cordR;
    const ins = plC.clone().addScaledVector(pd, -plR * 0.3);
    const n0 = st.navel.clone();
    const nd = st.navelDir.clone();
    // straight out of the navel, between the knees, before it turns toward the placenta
    const c1 = n0.clone().addScaledVector(nd, 0.12 + st.extent * 0.25 + cordR * 2);
    const span = ins.clone().sub(c1);
    const L = span.length();
    const side = new THREE.Vector3().crossVectors(span, new THREE.Vector3(0, 1, 0)).normalize();
    if (!isFinite(side.x)) side.set(1, 0, 0);
    const out = (v: THREE.Vector3) => {
      // keep the path outside the body
      const d = v.clone().sub(st.centre);
      const need = st.extent * 0.88;
      if (d.length() < need) v.copy(st.centre).addScaledVector(d.normalize(), need);
      return v;
    };
    const tt = this.t;
    const c2 = out(c1.clone().lerp(ins, 0.3).addScaledVector(side, L * 0.12 + 0.03 * Math.sin(tt * 0.4)).addScaledVector(nd, 0.18));
    const c3 = out(c1.clone().lerp(ins, 0.55).addScaledVector(side, -L * 0.22).addScaledVector(nd, 0.05 * Math.sin(tt * 0.33)));
    const c4 = out(c1.clone().lerp(ins, 0.8).addScaledVector(side, L * 0.12 + 0.02 * Math.sin(tt * 0.5)));
    const pts = [n0, c1, c2, c3, c4, ins];
    const mid = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5);
    const segs: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
      [pts[0], pts[1], mid(pts[1], pts[2])],
      [mid(pts[1], pts[2]), pts[2], mid(pts[2], pts[3])],
      [mid(pts[2], pts[3]), pts[3], mid(pts[3], pts[4])],
      [mid(pts[3], pts[4]), pts[4], pts[5]],
    ];
    const bc = new THREE.Vector3();
    pts.forEach(p => bc.add(p));
    bc.divideScalar(pts.length);
    let br = 0;
    segs.forEach(([a, b, c], i) => {
      // nudge the middle point so a segment is never a perfectly straight, evenly spaced line
      b = b.clone().add(new THREE.Vector3(0.001 * (i + 1), 0.0013, -0.0007));
      U.uCordA.value[i].set(a.x, a.y, a.z, 0);
      U.uCordB.value[i].set(b.x, b.y, b.z, 0);
      U.uCordC.value[i].set(c.x, c.y, c.z, 0);
      br = Math.max(br, a.distanceTo(bc), b.distanceTo(bc), c.distanceTo(bc));
      // a quadratic bezier stays inside the hull of its three points
      const sc = a.clone().add(b).add(c).divideScalar(3);
      U.uCordS.value[i].set(sc.x, sc.y, sc.z, Math.max(a.distanceTo(sc), b.distanceTo(sc), c.distanceTo(sc)) + cordR * 1.2);
    });
    U.uCordBound.value.set(bc.x, bc.y, bc.z, br + cordR * 2 + 0.05);

    // yolk sac until the end of the first trimester
    const yDiamMm = lin(w, [[4.2, 1.2], [5, 2.5], [6, 3.5], [7, 4.5], [9, 5.5], [10, 5.5], [11, 5], [12, 3.5], [12.6, 0]]);
    if (yDiamMm > 0.05) {
      const yr = yDiamMm / 20 / cm;
      const ydir = new THREE.Vector3(-0.2, -0.65, 0.75).normalize();
      // just outside the amnion, beside the embryo, as it shows on early scans
      const amR = lin(w, [[5.5, 0.62], [7, 0.7], [9, 0.8], [11, 0.92], [12.5, 1.05]]);
      const yc = st.centre.clone().addScaledVector(ydir, Math.max(amR, st.extent * 0.6) + yr * 1.15);
      U.uYolk.value.set(yc.x, yc.y, yc.z, yr);
      U.uYolkDuct.value.set(c1.x, c1.y, c1.z, 0);
    } else U.uYolk.value.set(0, 0, 0, 0);

    const am = w >= 5.5 && w < 12.5 ? lin(w, [[5.5, 0.62], [7, 0.7], [9, 0.8], [11, 0.92], [12.5, 1.05]]) : 0;
    U.uAmnion.value.set(st.centre.x, st.centre.y, st.centre.z, am > 0 && am < Rreal * 0.98 ? am : 0);
  }

  private updateWomb() {
    const m = this.mats.womb.uniforms; // shared with the early variant
    m.uMode.value = this.look === 'hd' ? 1 : 0;
    // the light sits above and to the left of the viewer
    const cam = this.camera;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const back = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2);
    (m.uLight.value as THREE.Vector3).copy(back).multiplyScalar(0.3).addScaledVector(up, 0.75).addScaledVector(right, -0.6).normalize();
  }

  private updateBelly(w: number) {
    const s = THREE.MathUtils.smoothstep(w, 4, 14);
    const Lu = lin(w, [[0, 7.5], [8, 9], [12, 11], [16, 14], [20, 19], [24, 23], [28, 27], [32, 30], [36, 33], [38, 33.5], [40, 32.5], [42, 32.5]]);
    const ry = Lu / 2;
    // a little narrower than it is deep late on, so it stays inside her waist
    const rx = ry * THREE.MathUtils.lerp(0.66, 0.76, s);
    const rz = ry * THREE.MathUtils.lerp(0.45, 0.78, s);
    const drop = lin(w, [[36, 0], [39, 2]]);
    // in her own frame (she stands a little turned); the layer turns it into the scene
    const uc = this.mother.update(new THREE.Vector3(0, 1.5 - drop + ry, -6 + rz), new THREE.Vector3(rx, ry, rz), this.xray);

    // the baby at its real size: head up early, head down from about week 32
    const fs = Math.min(crlCm(Math.max(w, 4.2)), Lu * 0.95);
    const qBreech = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, Math.PI + 0.5, 0));
    const qHeadDown = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI - 0.25, 0.35, 0));
    const g = this.bellyBaby.group;
    g.quaternion.copy(qBreech).slerp(qHeadDown, THREE.MathUtils.smoothstep(w, 25, 33)).premultiply(this.mother.facing);
    g.position.copy(uc);
    g.scale.setScalar(fs);
  }

  private updateScan(w: number, stage: number) {
    const m = this.mats.scan.uniforms;
    const U = this.shared;
    const st = this.rig.state;
    const px = this.renderer.getPixelRatio();
    const vr = this.viewRect;
    // the fan, in device pixels with y up
    const top = vr.y - 6;
    const avail = Math.max(120, vr.h + 20);
    const half = 0.62;
    const r = Math.min(avail, (vr.w - 24) / (2 * Math.sin(half)));
    const ax = vr.x + vr.w / 2;
    this.info.fan = { x: ax, y: top, r, half };
    (m.uApex.value as THREE.Vector2).set(ax * px, (this.cssH - top) * px);
    m.uRadPx.value = r * px;
    m.uFanHalf.value = half;
    m.uPulse.value = st.heartPulse;
    m.uFetusOn.value = stage === 3 ? 1 : 0;

    const wall = U.uWall.value as THREE.Vector4;
    const wallR = U.uWallR.value as THREE.Vector3;
    const Rmax = wall.w * Math.max(wallR.x, wallR.y, wallR.z);
    const cm = this.info.cmPerUnit;

    // the plane of the current preset
    const u = this.rig.u;
    const headM = u.uHeadM.value.elements; // column-major: row i = (e[i], e[i+3], e[i+6])
    const row = (i: number) => new THREE.Vector3(headM[i], headM[i + 3], headM[i + 6]);
    const sp = u.uSp.value;
    const axis = st.crown.clone().sub(st.rump).normalize();
    const fwd = st.navelDir.clone().addScaledVector(axis, -st.navelDir.dot(axis)).normalize();
    const lat = new THREE.Vector3().crossVectors(axis, fwd);
    let C: THREE.Vector3, Uax: THREE.Vector3, Vax: THREE.Vector3;
    if (stage < 3) {
      C = new THREE.Vector3();
      Uax = new THREE.Vector3(1, 0, 0);
      Vax = new THREE.Vector3(0, -1, 0);
    } else if (this.scanPreset === 'head') {
      C = st.headCentre.clone().addScaledVector(row(1), st.headR * 0.12);
      Uax = row(2);
      Vax = row(0).negate();
    } else if (this.scanPreset === 'chest') {
      const chest = new THREE.Vector3(sp[4].x, sp[4].y, sp[4].z).lerp(new THREE.Vector3(sp[5].x, sp[5].y, sp[5].z), 0.5);
      C = chest;
      Uax = lat.clone();
      Vax = fwd.clone().negate();
    } else {
      C = st.headCentre.clone().lerp(st.centre, 0.35);
      Uax = axis.clone();
      Vax = fwd.clone().negate();
    }
    // sweep / rotate the probe
    const N = new THREE.Vector3().crossVectors(Uax, Vax).normalize();
    const ca = Math.cos(this.scanRot), sa = Math.sin(this.scanRot);
    const U2 = Uax.clone().multiplyScalar(ca).addScaledVector(N, sa).normalize();
    const N2 = new THREE.Vector3().crossVectors(U2, Vax).normalize();
    C.addScaledVector(N2, this.scanOff * st.extent);
    const skin = stage === 3 ? Math.min(1.6 / cm, Rmax * 0.3) : 0.35;
    const dist = Rmax * 1.02 + skin;
    const O = C.clone().addScaledVector(Vax, -dist);
    (m.uO.value as THREE.Vector3).copy(O);
    (m.uU.value as THREE.Vector3).copy(U2);
    (m.uV.value as THREE.Vector3).copy(Vax);
    const depth = dist + Rmax * 1.05;
    m.uDepth.value = depth;
    m.uSkin.value = skin;
    m.uSpeckF.value = stage === 3 ? THREE.MathUtils.clamp(cm / 0.045, 6, 1200) : 30;
    this.info.scanDepthCm = depth * (stage === 3 ? cm : 1.2);

    // organs for the scan, from the skeleton
    if (stage === 3) {
      const v = (i: number) => new THREE.Vector3(sp[i].x, sp[i].y, sp[i].z);
      const spineUp = v(5).sub(v(3)).normalize();
      const chestR = sp[5].w, abdR = sp[3].w, rumpR = sp[2].w;
      const heart = v(4).lerp(v(5), 0.6).addScaledVector(fwd, chestR * 0.25).addScaledVector(lat, chestR * 0.12);
      const g = growth(w);
      const hr = w < 10 ? 0 : chestR * 0.42;
      m.uOrg.value[0].set(heart.x, heart.y, heart.z, hr);
      (m.uHeartAx.value as THREE.Vector3).copy(spineUp);
      const stom = v(3).lerp(v(4), 0.4).addScaledVector(fwd, abdR * 0.25).addScaledVector(lat, abdR * 0.35);
      m.uOrg.value[1].set(stom.x, stom.y, stom.z, w < 11 ? 0 : abdR * 0.24);
      const blad = v(2).addScaledVector(fwd, rumpR * 0.45).addScaledVector(spineUp, rumpR * 0.2);
      m.uOrg.value[2].set(blad.x, blad.y, blad.z, w < 12 ? 0 : rumpR * 0.25);
      const lungs = v(4).lerp(v(5), 0.55);
      m.uOrg.value[3].set(lungs.x, lungs.y, lungs.z, hr > 0 ? chestR * 0.85 : 0);
      void g;
    }
  }
}

function makeParticles() {
  const n = 260;
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = 0.4 + Math.cbrt(Math.random()) * 1.4;
    const a = Math.random() * Math.PI * 2, b = Math.acos(Math.random() * 2 - 1);
    pos.set([r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)], i * 3);
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 500 }, uHd: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime;
      uniform float uPx;
      varying float vA;
      void main() {
        vec3 p = position;
        p += 0.06 * vec3(sin(uTime * 0.13 + seed * 40.0), sin(uTime * 0.1 + seed * 17.0), cos(uTime * 0.11 + seed * 9.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.004 + 0.006 * seed) * uPx / -mv.z;
        vA = 0.35 + 0.4 * fract(seed * 7.13);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      uniform float uHd;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.1, length(c)) * vA;
        vec3 col = uHd > 0.5 ? vec3(0.9, 0.6, 0.35) : vec3(1.0, 0.85, 0.75);
        gl_FragColor = vec4(col * a * (uHd > 0.5 ? 0.3 : 0.6), 0.0);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 1;
  return pts;
}
