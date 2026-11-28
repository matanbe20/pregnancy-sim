// The meshes drawn around the ray-marched scenes: the baby in the womb view, and the mother with the uterus
// and the baby inside her in the belly view.
import * as THREE from 'three';
import common from './shaders/common.glsl?raw';
import babyVert from './shaders/baby.vert.glsl?raw';
import babyFrag from './shaders/baby.frag.glsl?raw';
import motherVert from './shaders/mother.vert.glsl?raw';
import motherFrag from './shaders/mother.frag.glsl?raw';
import uterusFrag from './shaders/uterus.frag.glsl?raw';
import { BABY_STAGES, type Baby, loadBaby, loadGltf, firstMesh } from './BabyModels';
import { lin } from './lin';

const FADE_S = 0.7;
type U = Record<string, THREE.IUniform>;

/** Which baby model is on screen (-1 = the ray-marched embryo of the first weeks) and the dissolve from the last one. */
export class BabySwitch {
  readonly babies: (Baby | undefined)[] = BABY_STAGES.map(() => undefined);
  cur = -1;
  prev = -1;
  private t = 1;
  private pending = new Set<number>();

  /** The stage for a week: the nearest model, switching halfway between two. */
  static want(w: number) {
    if (w < 6.5) return -1;
    let best = 0;
    for (let i = 1; i < BABY_STAGES.length; i++) if (w >= (BABY_STAGES[i - 1].week + BABY_STAGES[i].week) / 2) best = i;
    return best;
  }

  load(i: number) {
    if (i < 0 || this.babies[i] || this.pending.has(i)) return Promise.resolve();
    this.pending.add(i);
    return loadBaby(BABY_STAGES[i]).then(
      b => { this.babies[i] = b; this.pending.delete(i); },
      () => { this.pending.delete(i); },
    );
  }

  /** Fetch every stage, the ones nearest this week first, one at a time. */
  async preloadAll(w: number) {
    const order = BABY_STAGES.map((_, i) => i).sort((a, b) => Math.abs(BABY_STAGES[a].week - w) - Math.abs(BABY_STAGES[b].week - w));
    for (const i of order) await this.load(i);
  }

  update(w: number, dt: number) {
    const want = BabySwitch.want(w);
    void this.load(want);
    // keep showing what's there until the wanted model has arrived
    const target = want < 0 || this.babies[want] ? want : this.cur;
    if (target !== this.cur) {
      this.prev = this.cur;
      this.cur = target;
      this.t = 0;
    }
    this.t = Math.min(1, this.t + dt / FADE_S);
  }

  /** The fade-threshold range [lo, hi) a model draws in; the incoming and outgoing ones split the pixels. */
  range(i: number): [number, number] {
    const f = this.t * this.t * (3 - 2 * this.t);
    if (i === this.cur) return this.t >= 1 ? [0, 1.01] : [0, f];
    if (i === this.prev && this.t < 1) return [f, 1.01];
    return [0, 0];
  }

  /** The model nearest done fading in (for the cord and anything else that needs one body). */
  main(): Baby | undefined {
    return this.cur >= 0 ? this.babies[this.cur] : undefined;
  }
}

function babyMaterial(shared: U, scene: number, stencil: boolean) {
  const m = new THREE.ShaderMaterial({
    vertexShader: babyVert,
    fragmentShader: [common, babyFrag].join('\n'),
    uniforms: { ...shared, map: { value: null }, uScene: { value: scene }, uFade: { value: new THREE.Vector2() }, uTrans: { value: 0.3 } },
  });
  if (stencil) inStencil(m);
  return m;
}

/** Only draw where the mother's silhouette marked the stencil. */
function inStencil(m: THREE.Material) {
  m.stencilWrite = true;
  m.stencilRef = 1;
  m.stencilFunc = THREE.EqualStencilFunc;
  m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
}

/** Two mesh slots, the incoming and the outgoing model. */
export class BabyLayer {
  readonly group = new THREE.Group();
  private slots: THREE.Mesh[] = [];

  constructor(shared: U, scene: number, stencil = false) {
    for (let k = 0; k < 2; k++) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), babyMaterial(shared, scene, stencil));
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.slots.push(mesh);
      this.group.add(mesh);
    }
  }

  update(sw: BabySwitch) {
    [sw.cur, sw.prev].forEach((idx, k) => {
      const mesh = this.slots[k];
      const b = idx >= 0 ? sw.babies[idx] : undefined;
      const r = sw.range(idx);
      mesh.visible = !!b && r[1] > r[0];
      if (!b || !mesh.visible) return;
      mesh.geometry = b.geometry;
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      u.map.value = b.map;
      (u.uFade.value as THREE.Vector2).set(r[0], r[1]);
      // thin early skin lets a lot of light through; it thickens and fills out with fat
      u.uTrans.value = lin(b.week, [[7, 0.8], [12, 0.5], [24, 0.28], [38, 0.15]]);
    });
  }

  /** Nothing to draw (not loaded yet, or the ray-marched embryo is on). */
  get empty() {
    return this.slots.every(s => !s.visible);
  }
}

// The mother model as generated: 1.903 units tall, pubic bone at y = -0.08, standing turned about 20° to her
// left. Measured along her own facing direction (v forward, u across): a flat belly's front line, and the bump.
const MOTHER_CM = 165 / 1.903;
const PUBIS_Y = -0.08;
const FACING = 0.35;
const FLAT = new THREE.Vector2(0.1, 0.03);
const BUMP_Y = 0.13;
const BUMP_U = 0.025;
const BUMP_FRONT = 0.261;

/** The mother (drawn last, after a depth clear) and the uterus shown through her skin. */
export class MotherLayer {
  /** marks her silhouette in the stencil, before the uterus and the baby (main scene) */
  readonly stencil: THREE.Mesh;
  /** the uterus walls (main scene) */
  readonly inner = new THREE.Group();
  /** her (her own scene, drawn after a depth clear so nothing inside can show through where she is opaque) */
  readonly mesh: THREE.Mesh;
  readonly u: U;
  loaded = false;
  private uterusBack: THREE.Mesh;
  private uterusFront: THREE.Mesh;

  constructor(shared: U) {
    this.u = {
      ...shared,
      map: { value: null },
      uKey: { value: new THREE.Vector3(0.65, 0.75, 0.9) },
      uUterusC: { value: new THREE.Vector3() },
      uUterusR: { value: new THREE.Vector3(1, 1, 1) },
      // world → uterus axes (the uterus turns with her)
      uUterusM: { value: new THREE.Matrix3() },
      uXray: { value: 0.65 },
      uBump: { value: 1 },
      uFace: { value: new THREE.Vector2(Math.sin(FACING), Math.cos(FACING)) },
      uFlat: { value: FLAT.clone() },
      // the whole bump, flanks included; the arms hang behind the flat belly line, so they're never moved,
      // and it stops below the breasts
      uFoot: { value: new THREE.Vector4(0.15, 0.21, BUMP_U, 0.24) },
      uPlacDir: { value: new THREE.Vector3(0, 0.7, -0.7).normalize() },
    };
    const geo = new THREE.BufferGeometry();
    const stencilMat = new THREE.ShaderMaterial({
      vertexShader: motherVert,
      fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
      uniforms: this.u,
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
    });
    stencilMat.stencilWrite = true;
    stencilMat.stencilRef = 1;
    stencilMat.stencilFunc = THREE.AlwaysStencilFunc;
    stencilMat.stencilZPass = THREE.ReplaceStencilOp;
    this.stencil = new THREE.Mesh(geo, stencilMat);
    this.stencil.renderOrder = -1;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: motherVert,
      fragmentShader: [common, motherFrag].join('\n'),
      uniforms: this.u,
      transparent: true,
    }));
    for (const m of [this.stencil, this.mesh]) {
      m.frustumCulled = false;
      m.scale.setScalar(MOTHER_CM);
      m.position.set(0, -PUBIS_Y * MOTHER_CM, 0);
    }

    const sphere = new THREE.SphereGeometry(1, 48, 32);
    const wall = (near: number) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: babyVert,
        fragmentShader: [common, uterusFrag].join('\n'),
        uniforms: { ...this.u, uNear: { value: near } },
        side: near ? THREE.FrontSide : THREE.BackSide,
        transparent: !!near,
        depthWrite: !near,
      });
      inStencil(m);
      return new THREE.Mesh(sphere, m);
    };
    this.uterusBack = wall(0);
    this.uterusFront = wall(1);
    this.uterusFront.renderOrder = 1;
    this.inner.add(this.uterusBack, this.uterusFront);
  }

  load() {
    if (this.loaded) return;
    this.loaded = true;
    loadGltf('mother.glb').then(g => {
      const { geometry, map } = firstMesh(g.scene);
      if (map) map.colorSpace = THREE.SRGBColorSpace;
      this.u.map.value = map;
      this.stencil.geometry = geometry;
      this.mesh.geometry = geometry;
    }, () => { this.loaded = false; });
  }

  get ready() {
    return !!this.u.map.value;
  }

  /** Her turn, for whatever sits inside her (the uterus and the baby turn with her). */
  readonly facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), FACING);

  /**
   * Fit her to the uterus of the week. The uterus is given in her own frame (cm; x across, y up, z forward
   * from the pubic bone); returns its centre in the scene. The bump's front sits a few cm in front of the
   * uterus (skin, fat and the uterine wall), squashed flat early on and pushed further out at term.
   */
  update(ucLocal: THREE.Vector3, ur: THREE.Vector3, xray: number) {
    const uc = ucLocal.clone().add(new THREE.Vector3(BUMP_U * MOTHER_CM, 0, 0)).applyQuaternion(this.facing);
    (this.u.uUterusC.value as THREE.Vector3).copy(uc);
    (this.u.uUterusR.value as THREE.Vector3).copy(ur);
    (this.u.uUterusM.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.facing.clone().invert()));
    this.u.uXray.value = xray;
    const front = (ucLocal.z + ur.z + 3.4) / MOTHER_CM;
    const flat = FLAT.x + FLAT.y * BUMP_Y;
    this.u.uBump.value = THREE.MathUtils.clamp((front - flat) / (BUMP_FRONT - flat), 0, 2);
    for (const m of [this.uterusBack, this.uterusFront]) {
      m.position.copy(uc);
      m.quaternion.copy(this.facing);
      m.scale.copy(ur);
    }
    return uc;
  }
}
