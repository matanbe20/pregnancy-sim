import * as THREE from 'three';
import { kf, heartRate } from '../data/weeks';

// Solves the fetal skeleton for a gestational week (continuous, so scrubbing morphs smoothly) plus the
// movements of the moment, and writes it into the uniforms that fetus.glsl skins.
// The body is first built with torso length 1, then rescaled so the crown-rump length is 1.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0);

export function makeFetusUniforms() {
  const v4s = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
  const m3s = (n: number) => Array.from({ length: n }, () => new THREE.Matrix3());
  return {
    uSp: { value: v4s(8) },
    uBelly: { value: new THREE.Vector4() },
    uButt: { value: v4s(2) },
    uHeart: { value: new THREE.Vector4() },
    uLiver: { value: new THREE.Vector4() },
    uArch: { value: v4s(3) },
    uHern: { value: new THREE.Vector4() },
    uHead: { value: new THREE.Vector4() },
    uHeadM: { value: new THREE.Matrix3() },
    uLimbA: { value: v4s(4) },
    uLimbB: { value: v4s(4) },
    uLimbC: { value: v4s(4) },
    uEndM: { value: m3s(4) },
    uEndS: { value: v4s(4) },
    uFg: { value: v4s(30) },
    uFB: { value: v4s(5) },
    uP0: { value: new THREE.Vector4() },
    uP1: { value: new THREE.Vector4() },
    uP2: { value: new THREE.Vector4() },
    uBone: { value: new THREE.Vector4() },
    uLat: { value: new THREE.Vector4(1, 0, 0, 1) },
    uNeckK: { value: 0.07 },
  };
}
export type FetusUniforms = ReturnType<typeof makeFetusUniforms>;

/** Everything about the week that isn't pose. Lengths are relative to the torso (rump to neck base). */
export function growth(w: number) {
  return {
    // head radius as a fraction of crown-rump length: from mean head circumference / CRL from week 10 on,
    // and from embryo proportions (head about as big as the trunk) before that
    head: kf(w, [[4.5, 0.17], [5, 0.19], [6, 0.21], [7, 0.23], [8, 0.245], [9, 0.255], [10, 0.26], [11, 0.24], [12, 0.21], [14, 0.195], [16, 0.18], [20, 0.17], [24, 0.168], [28, 0.166], [32, 0.162], [36, 0.157], [40, 0.152]]),
    abdR: kf(w, [[5, 0.13], [6, 0.15], [8, 0.19], [10, 0.24], [12, 0.25], [16, 0.24], [20, 0.23], [28, 0.24], [34, 0.26], [40, 0.27]]),
    chestR: kf(w, [[5, 0.13], [6, 0.14], [8, 0.16], [10, 0.2], [12, 0.21], [16, 0.21], [20, 0.21], [28, 0.22], [34, 0.24], [40, 0.25]]),
    rumpR: kf(w, [[5, 0.08], [6, 0.09], [8, 0.11], [12, 0.12], [20, 0.14], [30, 0.17], [40, 0.2]]),
    // leg folding: hip flexion (0 = straight down the body, π/2 = thigh forward) and knee flexion (0 = straight).
    // The fetal position tightens as space runs out.
    hipFlex: kf(w, [[7, 1.1], [9, 1.4], [10, 1.6], [12, 1.7], [20, 1.75], [28, 1.9], [34, 2.05], [40, 2.15]]),
    kneeFlex: kf(w, [[7, 0.3], [9, 1.0], [10, 1.5], [12, 1.7], [20, 1.8], [28, 2.1], [34, 2.4], [40, 2.55]]),
    neckR: kf(w, [[5, 0.1], [6, 0.11], [10, 0.14], [20, 0.12], [30, 0.14], [40, 0.16]]),
    neckLen: kf(w, [[6, 0.06], [10, 0.1], [14, 0.16], [20, 0.17], [40, 0.15]]),
    curl: kf(w, [[4.3, 0.5], [5, 3.2], [6, 3.15], [7, 2.8], [8, 2.2], [9, 1.7], [10, 1.35], [12, 1.05], [16, 0.85], [24, 0.95], [32, 1.3], [36, 1.5], [40, 1.6]]),
    // extra bend at the neck on top of the trunk's curl. The curl already tips the head forward, so the head's
    // axis ends up about 100° from vertical at week 6 (face on the heart bulge), 70° at 8, 30° at 12, and the
    // chin drops toward the chest again late in pregnancy
    headFlex: kf(w, [[5, 0.2], [6, 0.17], [7, 0.1], [8, 0.12], [9, 0.1], [10, 0.05], [12, 0.0], [16, 0.12], [24, 0.1], [32, 0.2], [40, 0.28]]),
    tail: kf(w, [[4.5, 0.12], [5, 0.42], [6, 0.4], [7, 0.27], [8, 0.1], [8.8, 0]]),
    upperArm: kf(w, [[5.6, 0], [6.3, 0.06], [7, 0.1], [8, 0.17], [9, 0.22], [10, 0.25], [12, 0.28], [20, 0.33], [40, 0.4]]),
    forearm: kf(w, [[6.2, 0], [7, 0.07], [8, 0.13], [9, 0.18], [10, 0.22], [12, 0.25], [20, 0.3], [40, 0.35]]),
    hand: kf(w, [[6.2, 0.04], [7, 0.09], [8, 0.12], [10, 0.16], [12, 0.2], [20, 0.25], [40, 0.29]]),
    thigh: kf(w, [[6, 0], [6.6, 0.04], [7, 0.07], [8, 0.13], [9, 0.19], [10, 0.23], [12, 0.29], [20, 0.35], [40, 0.45]]),
    shin: kf(w, [[6.6, 0], [7.3, 0.05], [8, 0.1], [9, 0.16], [10, 0.21], [12, 0.26], [20, 0.32], [40, 0.42]]),
    foot: kf(w, [[6.8, 0.04], [8, 0.1], [10, 0.16], [12, 0.21], [20, 0.29], [40, 0.38]]),
    armR: kf(w, [[6, 0.045], [8, 0.055], [12, 0.066], [20, 0.072], [30, 0.08], [40, 0.092]]),
    legR: kf(w, [[6, 0.055], [8, 0.07], [12, 0.09], [20, 0.102], [30, 0.115], [40, 0.13]]),
    web: kf(w, [[7, 1], [8, 0.75], [9, 0.35], [10, 0.08], [10.8, 0]]),
    digits: kf(w, [[6.6, 0], [7.2, 0.15], [8, 0.5], [9, 0.8], [10, 1]]),
    faceDetail: kf(w, [[6.5, 0], [8, 0.3], [9, 0.55], [10, 0.75], [12, 0.95], [14, 1]]),
    earDrop: kf(w, [[7, 0.35], [10, 0.25], [12, 0.12], [16, 0.03], [20, 0]]),
    fat: kf(w, [[22, 0], [26, 0.12], [30, 0.35], [34, 0.65], [38, 0.9], [40, 1]]),
    brainBulge: kf(w, [[5, 1], [7, 0.9], [8, 0.6], [9, 0.2], [10, 0]]),
    heart: kf(w, [[4.8, 0], [5.3, 0.15], [6, 0.19], [7, 0.18], [8, 0.13], [9, 0.07], [10, 0]]),
    liver: kf(w, [[5.8, 0], [7, 0.16], [8, 0.18], [9, 0.14], [10, 0.06], [11, 0]]),
    arches: kf(w, [[4.8, 0], [5.3, 1], [6.3, 1], [7.2, 0]]),
    hern: kf(w, [[7.8, 0], [8.5, 1], [10.5, 1], [11.6, 0]]),
    eyePig: kf(w, [[5.8, 0], [6.5, 0.6], [7, 1], [9, 1], [10, 0.55], [12, 0.25], [16, 0.08], [20, 0]]),
    eyeX: kf(w, [[7, 0.62], [9, 0.5], [10, 0.42], [13, 0.31]]),
    skin: kf(w, [[6, 1], [10, 0.9], [16, 0.75], [22, 0.55], [26, 0.45], [30, 0.25], [36, 0.12], [40, 0.08]]),
    vernix: kf(w, [[19, 0], [24, 0.35], [34, 0.5], [38, 0.35], [41, 0.12]]),
    hair: kf(w, [[24, 0], [30, 0.25], [38, 0.45]]),
    mobility: kf(w, [[6.8, 0], [7.5, 0.3], [9, 0.7], [12, 1], [30, 1], [40, 0.5]]),
    bone: kf(w, [[8, 0], [10, 0.4], [12, 0.75], [16, 1]]),
  };
}

// --- smooth pseudo-random motion -------------------------------------------------------------
function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** A slow wobble in -1..1 made of incommensurate sines. */
function wob(t: number, seed: number) {
  return (Math.sin(t * 0.71 + seed * 3.1) * 0.5 + Math.sin(t * 1.37 + seed * 1.7) * 0.3 + Math.sin(t * 2.13 + seed * 5.3) * 0.2);
}
/** 0..1 envelope of an occasional event (a kick, a yawn): at most one per period, with a given chance. */
function event(t: number, period: number, dur: number, chance: number, seed: number) {
  const i = Math.floor(t / period);
  if (hash(i * 13.7 + seed) > chance) return 0;
  const start = i * period + hash(i * 7.3 + seed + 1) * (period - dur);
  const u = (t - start) / dur;
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(u * Math.PI) ** 2;
}

function ik(a: THREE.Vector3, target: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) {
  const dir = target.clone().sub(a);
  let d = dir.length();
  dir.divideScalar(d || 1);
  d = THREE.MathUtils.clamp(d, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  const po = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const mid = a.clone().addScaledVector(dir, x).addScaledVector(po, h);
  const end = a.clone().addScaledVector(dir, d);
  return { mid, end };
}

function orthoFrame(yAxis: THREE.Vector3, zHint: THREE.Vector3) {
  const y = yAxis.clone().normalize();
  const z = zHint.clone().addScaledVector(y, -zHint.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return { x, y, z };
}

function setRows(m: THREE.Matrix3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) {
  m.set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z);
}

export interface RigState {
  heartPulse: number;     // 0..1, peaks on each beat
  bpm: number;
  navel: THREE.Vector3;   // cord root
  navelDir: THREE.Vector3;
  headCentre: THREE.Vector3;
  headR: number;
  crown: THREE.Vector3;
  rump: THREE.Vector3;
  centre: THREE.Vector3;
  extent: number;         // rough radius of the curled body
  activity: number;       // how busy the baby is right now, for the UI
  rot: THREE.Quaternion;  // the whole-body drift, for the meshes
}

export class FetusRig {
  readonly u = makeFetusUniforms();
  readonly state: RigState = {
    heartPulse: 0, bpm: 140, navel: V(), navelDir: V(0, 0, 1), headCentre: V(), headR: 0.2,
    crown: V(), rump: V(), centre: V(), extent: 0.5, activity: 0, rot: new THREE.Quaternion(),
  };
  /** extra whole-body drift; the womb view lets an early embryo float, the belly view holds it still */
  drift = 1;

  update(w: number, t: number) {
    const g = growth(w);
    const m = g.mobility;
    const st = this.state;

    // --- heart and breathing
    st.bpm = heartRate(w);
    const beat = (t * st.bpm) / 60;
    st.heartPulse = Math.exp(-(beat - Math.floor(beat)) * 7);
    const breathe = w >= 10 ? Math.sin(t * 1.4) * 0.5 + 0.5 : 0;

    // --- events (all ≤ 1) and the overall level of activity
    const awake = 0.5 + 0.5 * Math.sin(t * 0.09 + 1.3);
    const kickL = w >= 9 ? event(t, 9, 1.6, 0.55 * m * awake + 0.1, 1) : 0;
    const kickR = w >= 9 ? event(t + 3.1, 11, 1.4, 0.5 * m * awake + 0.1, 2) : 0;
    const startle = w >= 7.5 && w < 14 ? event(t, 7, 0.9, 0.5, 3) : 0;
    const suck = w >= 13 ? event(t, 26, 12, 0.6, 4) : 0;
    const yawn = w >= 15 ? event(t, 23, 4.5, 0.45, 5) : 0;
    const look = w >= 27 ? event(t, 17, 6, 0.6, 6) : 0;
    const hiccup = w >= 25 ? event(t, 31, 6, 0.4, 7) * (Math.sin(t * 9) > 0.7 ? 1 : 0) : 0;
    st.activity = Math.max(kickL, kickR, startle, suck * 0.5, yawn * 0.6) * m;

    const T = 1;
    const curl = g.curl * (1 - 0.15 * startle);
    const segs = [0.24, 0.26, 0.26, 0.24];
    // --- spine: the direction angle sweeps from -curl/2 (pointing up and back) to +curl/2 (up and forward)
    const joints: THREE.Vector3[] = [];
    const angles: number[] = [];
    const nSeg = segs.length;
    let p = V(0, 0, 0);
    let theta = -curl / 2;
    joints.push(p.clone());
    angles.push(theta);
    for (let i = 0; i < nSeg; i++) {
      const th = theta + (curl / nSeg) * 0.5;
      p = p.clone().add(V(0, Math.cos(th), Math.sin(th)).multiplyScalar(segs[i] * T));
      theta += curl / nSeg;
      joints.push(p);
      angles.push(theta);
    }
    const up = (th: number) => V(0, Math.cos(th), Math.sin(th));
    const fw = (th: number) => V(0, -Math.sin(th), Math.cos(th));
    // neck
    const neckTh = theta + 0.15 * g.headFlex;
    const neckTop = joints[nSeg].clone().addScaledVector(up(neckTh), g.neckLen);
    // tail: continues the curve below the rump, curling forward
    const tailLen = g.tail;
    const tailDir1 = up(angles[0] - 0.5).negate();
    const tailMid = joints[0].clone().addScaledVector(tailDir1, tailLen * 0.55);
    const tailTip = tailMid.clone().addScaledVector(up(angles[0] - 1.3).negate(), tailLen * 0.45);

    // --- head (its size is solved below, once the trunk is known)
    const headTh = theta + g.headFlex + 0.12 * m * wob(t * 0.11, 2) - 0.1 * yawn + 0.15 * look;
    const yaw = 0.4 * m * wob(t * 0.13, 1) * (1 - suck * 0.6);
    const hUp = up(headTh);
    let hFw = fw(headTh);
    let hRt = new THREE.Vector3().crossVectors(hUp, hFw);
    const qYaw = new THREE.Quaternion().setFromAxisAngle(hUp, yaw);
    hFw.applyQuaternion(qYaw);
    hRt.applyQuaternion(qYaw);

    // --- trunk girth. An embryo is a tube with a head (the growth() values, in trunk units); from about week 10
    // girths follow the head the way real circumferences do (abdomen a little under head circumference
    // mid-pregnancy, equal or more at term), so they become fractions of the head radius.
    const toHead = THREE.MathUtils.smoothstep(w, 9.5, 12.5);
    const girth = (early: number, k: number, rad: number) => early + (k * rad - early) * toHead;
    // abdominal / head circumference, and the abdomen's front-to-back radius per head radius that gives it
    // (the trunk is 1.16× wider than deep, and the belly bulge adds the rest)
    const abdK = 0.807 * kf(w, [[12, 0.8], [16, 0.85], [20, 0.88], [24, 0.9], [28, 0.93], [32, 0.97], [36, 1.02], [40, 1.06]]);
    const neckK = kf(w, [[12, 0.44], [30, 0.48], [40, 0.54]]);
    const trunk = (rad: number) => {
      const abd = girth(g.abdR, abdK, rad);
      const chest = girth(g.chestR, abdK * 0.94, rad);
      const rump = girth(g.rumpR, abdK * 0.8, rad);
      const neck = girth(g.neckR, neckK, rad);
      const sp: [THREE.Vector3, number][] = [
        [tailTip, 0.012 * T],
        [tailMid, rump * 0.45],
        [joints[0], rump],
        [joints[1], abd * 0.92],
        [joints[2], abd * 0.98 * (1 + 0.01 * breathe)],
        [joints[3], chest * (1 + 0.015 * breathe)],
        [joints[4], neck],
        [neckTop, neck * 0.95],
      ];
      return { abd, chest, rump, neck, sp };
    };
    // size the head so that radius / crown-rump length matches the week; CRL depends on the head (and the
    // trunk on the head), so iterate; it settles in a few rounds
    // from the fetal period the head sits low on a short neck, chin over the chest
    const seat = kf(w, [[9, 0.62], [14, 0.45]]);
    // the neck sits under the middle of the skull: the occiput overhangs it behind, the jaw in front
    const headAt = (rad: number) => neckTop.clone().addScaledVector(hUp, rad * seat).addScaledVector(hFw, rad * kf(w, [[9, -0.12], [12, 0.02]]));
    // Crown-rump length: on early scans it's the greatest length of the curled embryo, but the figures for later
    // weeks are sitting height, measured with the spine straight. Matching a curled fetus to those would blow
    // up its trunk, so blend from the curled length to the straightened one.
    const straightK = THREE.MathUtils.smoothstep(w, 10, 16);
    const trunkArc = segs.reduce((a, b) => a + b, 0) * T + g.neckLen;
    const greatest = (hc: THREE.Vector3, rad: number, sp: [THREE.Vector3, number][]) => {
      const body: [THREE.Vector3, number][] = [[hc, rad], ...sp.slice(g.tail > 0.01 ? 0 : 2, 7)];
      let L = 0.2;
      for (let i = 0; i < body.length; i++) {
        for (let j = i + 1; j < body.length; j++) L = Math.max(L, body[i][0].distanceTo(body[j][0]) + body[i][1] + body[j][1] * 0.9);
      }
      const straight = sp[2][1] + trunkArc + rad * (seat + 0.92);
      return L + (straight - L) * straightK;
    };
    let R = g.head;
    for (let i = 0; i < 5; i++) R = g.head * greatest(headAt(R), R, trunk(R).sp);
    const tr = trunk(R);
    const sp = tr.sp;
    const headC = headAt(R);

    const belly = joints[1].clone().lerp(joints[2], 0.5).addScaledVector(fw((angles[1] + angles[2]) / 2), tr.abd * 0.3);
    const bellyR = tr.abd * 0.78 * (1 + 0.02 * breathe);
    const fwB = fw((angles[1] + angles[2]) / 2);
    const navel = belly.clone().addScaledVector(fwB, bellyR * 0.92).addScaledVector(up(angles[1]), -bellyR * 0.25);

    const fw0 = fw(angles[0]), up0 = up(angles[0]);
    const butt = [1, -1].map(s => joints[0].clone().addScaledVector(X, s * tr.rump * 0.42).addScaledVector(fw0, -tr.rump * 0.28).addScaledVector(up0, -tr.rump * 0.1));
    const buttR = tr.rump * (0.55 + 0.1 * g.fat);

    const fw3 = fw(angles[3]), up3 = up(angles[3]);
    const heart = joints[3].clone().addScaledVector(fw3, tr.chest * 0.72).addScaledVector(up3, -0.05);
    const heartR = g.heart * (1 + 0.07 * st.heartPulse);
    const liver = joints[1].clone().lerp(joints[2], 0.6).addScaledVector(fwB, tr.abd * 0.75);
    const arches = [0, 1, 2].map(i => joints[4].clone().lerp(neckTop, 0.2 + i * 0.35).addScaledVector(fw(neckTh), tr.neck * 0.85 + 0.02));
    const hern = navel.clone().addScaledVector(fwB, 0.05);

    // --- limbs (IK to targets around the face and the buttocks)
    const sh = [1, -1].map(s => joints[3].clone().lerp(joints[4], 0.35).addScaledVector(X, s * tr.chest * 0.98).addScaledVector(fw3, -tr.chest * 0.12));
    const hip = [1, -1].map(s => joints[0].clone().addScaledVector(X, s * tr.rump * 0.76).addScaledVector(up0, tr.rump * 0.35).addScaledVector(fw0, tr.rump * 0.25));
    const mouth = headC.clone().addScaledVector(hUp, -R * 0.74).addScaledVector(hFw, R * 0.9);

    const limbA: [THREE.Vector3, number][] = [];
    const limbB: [THREE.Vector3, number][] = [];
    const limbC: [THREE.Vector3, number][] = [];
    const ends: { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3; size: number }[] = [];
    const fat = g.fat;

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const Xs = X.clone().multiplyScalar(s);
      const l1 = g.upperArm, l2 = g.forearm;
      // resting: hands near the cheeks and chin, drifting
      // just in front of the face (one hand at the cheek, the other lower, by the chin and chest)
      const rest = headC.clone()
        .addScaledVector(hUp, -R * (0.62 + 0.2 * wob(t * 0.2, 10 + i) + 0.85 * i))
        .addScaledVector(hFw, R * (1.15 + 0.12 * wob(t * 0.17, 20 + i) - 0.05 * i))
        .addScaledVector(Xs, R * (0.72 + 0.12 * wob(t * 0.15, 30 + i) - 0.3 * i));
      // one hand (the left) goes to the mouth when sucking
      const suckAmt = i === 0 ? suck : 0;
      const target = rest.lerp(mouth.clone().addScaledVector(hUp, -g.hand * 0.55).addScaledVector(hFw, g.hand * 0.1), suckAmt);
      // embryo: arms just reach forward and down from the shoulder
      const reach = Math.min(1, (l1 + l2) / 0.25);
      const early = sh[i].clone().addScaledVector(fw3, (l1 + l2) * 0.8).addScaledVector(up3, -(l1 + l2) * 0.4);
      target.lerp(early, 1 - reach);
      target.addScaledVector(fw3, startle * (l1 + l2) * 0.5).addScaledVector(Xs, startle * (l1 + l2) * 0.4);
      // elbows hang down and a little out
      const pole = up3.clone().negate().addScaledVector(Xs, 0.6).addScaledVector(fw3, 0.1);
      // never reach further than ~85% of the arm, so the elbow always stays bent
      const toT = target.clone().sub(sh[i]);
      const maxReach = (l1 + l2) * 0.85;
      if (toT.length() > maxReach) target.copy(sh[i]).addScaledVector(toT.normalize(), maxReach);
      const { mid, end } = l1 > 0.001 ? ik(sh[i], target, l1, Math.max(l2, 0.001), pole) : { mid: sh[i].clone(), end: sh[i].clone() };
      const ar = girth(g.armR, kf(w, [[12, 0.24], [20, 0.28], [28, 0.29], [34, 0.31], [40, 0.33]]), R);
      limbA.push([sh[i], ar * (l1 > 0.001 ? 1 : 0.0001)]);
      limbB.push([mid, ar * 0.78]);
      limbC.push([end, l2 > 0.001 ? ar * 0.62 : 0]);
      // hand frame: fingers carry on from the forearm, bent toward the face; the palm faces the body; thumb lateral
      const fa = end.clone().sub(mid).normalize();
      if (!isFinite(fa.x) || fa.lengthSq() < 0.5) fa.copy(fw3);
      const aim = suckAmt > 0 ? mouth.clone().sub(end).normalize() : hUp.clone().multiplyScalar(0.6).add(fa);
      const yh = fa.clone().lerp(aim.normalize(), 0.45 + 0.2 * wob(t * 0.3, 40 + i)).normalize();
      const fr = orthoFrame(yh, Xs.clone().multiplyScalar(-0.6).addScaledVector(fw3, -0.8));
      if (fr.x.dot(Xs) < 0) fr.x.negate();
      ends.push({ ...fr, size: g.hand });
    }
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const Xs = X.clone().multiplyScalar(s);
      const l1 = g.thigh, l2 = g.shin;
      const kick = i === 0 ? kickL : kickR;
      // angles in the body's side plane, measured from straight ahead (fw0) toward the head (up0)
      const hipF = g.hipFlex - 0.45 * kick + 0.08 * m * wob(t * 0.21, 50 + i) + 0.12 * startle;
      const kneeF = g.kneeFlex * (1 - 0.75 * kick) + 0.1 * m * wob(t * 0.19, 55 + i);
      const inPlane = (ang: number) => fw0.clone().multiplyScalar(Math.cos(ang)).addScaledVector(up0, Math.sin(ang));
      const thT = hipF - Math.PI / 2;
      // thighs spread a little, so the knees come up either side of the belly
      const thigh = inPlane(thT).addScaledVector(Xs, 0.3 + 0.12 * g.fat).normalize();
      const shT = thT - kneeF;
      // shins angle in, so the ankles cross in front of the bottom
      const shinDir = inPlane(shT).addScaledVector(Xs, -0.32 - 0.08 * i).normalize();
      const mid = hip[i].clone().addScaledVector(thigh, l1);
      const end = mid.clone().addScaledVector(shinDir, l2);
      const lr = girth(g.legR, kf(w, [[12, 0.29], [20, 0.37], [28, 0.39], [34, 0.43], [40, 0.47]]), R);
      limbA.push([hip[i], lr * (l1 > 0.001 ? 1 : 0.0001)]);
      limbB.push([mid, lr * 0.68]);
      limbC.push([end, l2 > 0.001 ? lr * 0.45 : 0]);
      // the foot sits at a right angle to the shin, a little pointed and turned in
      const fT = shT + Math.PI / 2 - 0.3 - 0.4 * kick + 0.25 * g.fat;
      // late on there's no room: the feet turn in and cross in front of the bottom
      const yf = inPlane(fT).addScaledVector(Xs, -0.4 - 0.45 * g.fat).normalize();
      const fr = orthoFrame(yf, inPlane(fT + Math.PI / 2));
      if (fr.x.dot(Xs) > 0) fr.x.negate();
      ends.push({ ...fr, size: g.foot });
    }

    // --- fingers, in hand units
    for (let h = 0; h < 2; h++) {
      const grip = THREE.MathUtils.clamp(0.45 + 0.4 * wob(t * 0.35, 60 + h) + (h === 0 ? suck * 0.4 : 0), 0, 1.2);
      const dg = g.digits;
      const girth = 1 + 0.35 * fat;
      const base = [[0.14, 0.52, 0.44], [0.048, 0.54, 0.48], [-0.046, 0.53, 0.45], [-0.135, 0.5, 0.36]];
      for (let f = 0; f < 5; f++) {
        const o = h * 15 + f * 3;
        let b: THREE.Vector3, d1: THREE.Vector3, d2: THREE.Vector3, len: number, r0: number;
        if (f < 4) {
          const [bx, by, bl] = base[f];
          b = V(bx, by, 0);
          const a1 = grip * 0.75 * (0.8 + 0.1 * f), a2 = a1 + grip * 0.9;
          d1 = V(bx * 0.35, Math.cos(a1), Math.sin(a1)).normalize();
          d2 = V(bx * 0.25, Math.cos(a2), Math.sin(a2)).normalize();
          len = bl * dg;
          r0 = 0.041 * girth;
        } else {
          b = V(0.17, 0.18, 0.03);
          d1 = V(0.6, 0.62, 0.3 + 0.25 * grip).normalize();
          d2 = V(0.25 - 0.3 * grip, 0.85, 0.35 + 0.45 * grip).normalize();
          len = 0.34 * dg;
          r0 = 0.05 * girth;
        }
        const k = b.clone().addScaledVector(d1, len * 0.55);
        const tip = k.clone().addScaledVector(d2, len * 0.45);
        this.u.uFg.value[o].set(b.x, b.y, b.z, r0);
        this.u.uFg.value[o + 1].set(k.x, k.y, k.z, r0 * 0.88);
        this.u.uFg.value[o + 2].set(tip.x, tip.y, tip.z, r0 * 0.78);
      }
    }

    // --- normalise: centre the body, scale to crown-rump = 1, and let it drift
    const crown = headC.clone().addScaledVector(hUp, R * 0.92);
    const rumpPt = joints[0].clone().addScaledVector(up0, -tr.rump);
    // crown-rump length as sonographers measure it: the greatest length of head and trunk (no limbs).
    // For a curled embryo that runs from the top of the curve to the rump, not from the head.
    const crl = greatest(headC, R, sp);
    const k = 1 / crl;
    const centre = headC.clone().add(joints[1]).multiplyScalar(0.5);
    const d = this.drift;
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      d * (0.25 * Math.sin(t * 0.05) + 0.1 * wob(t * 0.03, 70)) + 0.15 * hiccup * 0.1,
      d * 0.5 * Math.sin(t * 0.037),
      d * 0.18 * Math.sin(t * 0.043 + 1),
    ));
    const R3 = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(rot));
    const RT = R3.clone().transpose();
    const tp = (v: THREE.Vector3) => v.clone().sub(centre).applyQuaternion(rot).multiplyScalar(k);
    const set4 = (dst: THREE.Vector4, v: THREE.Vector3, r: number) => {
      const q = tp(v);
      dst.set(q.x, q.y, q.z, r * k);
    };

    const u = this.u;
    sp.forEach(([v, r], i) => set4(u.uSp.value[i], v, r));
    set4(u.uBelly.value, belly, bellyR);
    set4(u.uButt.value[0], butt[0], buttR);
    set4(u.uButt.value[1], butt[1], buttR);
    set4(u.uHeart.value, heart, heartR);
    set4(u.uLiver.value, liver, g.liver);
    arches.forEach((a, i) => set4(u.uArch.value[i], a, 0.035 * g.arches * (1 - i * 0.2)));
    set4(u.uHern.value, hern, 0.06 * g.hern);
    set4(u.uHead.value, headC, R);
    const headM = new THREE.Matrix3();
    setRows(headM, hRt, hUp, hFw);
    u.uHeadM.value.multiplyMatrices(headM, RT);
    for (let i = 0; i < 4; i++) {
      set4(u.uLimbA.value[i], limbA[i][0], limbA[i][1]);
      set4(u.uLimbB.value[i], limbB[i][0], limbB[i][1]);
      set4(u.uLimbC.value[i], limbC[i][0], limbC[i][1]);
      const e = ends[i];
      const mm = new THREE.Matrix3();
      setRows(mm, e.x, e.y, e.z);
      u.uEndM.value[i].multiplyMatrices(mm, RT);
      const isHand = i < 2;
      u.uEndS.value[i].set(
        limbC[i][1] > 0 ? e.size * k : 0,
        g.web,
        isHand ? g.digits : THREE.MathUtils.clamp((w - 7.5) / 2.5, 0, 1),
        1 + 0.45 * fat,
      );
    }
    // bounding spheres: the whole body, then each limb with its hand or foot
    const all: THREE.Vector3[] = [headC, crown, rumpPt, tailTip, belly, ...limbC.map(l => l[0])];
    const bc = new THREE.Vector3();
    all.forEach(v => bc.add(v));
    bc.divideScalar(all.length);
    let br = 0;
    all.forEach(v => (br = Math.max(br, v.distanceTo(bc))));
    br += Math.max(R, tr.abd, g.foot, g.hand) + 0.1;
    set4(u.uFB.value[0], bc, br);
    for (let i = 0; i < 4; i++) {
      const a = limbA[i][0], c = limbC[i][0];
      if (limbA[i][1] < 0.001) { u.uFB.value[i + 1].set(0, 0, 0, -1); continue; }
      const mc = a.clone().add(c).multiplyScalar(0.5);
      const r = Math.max(a.distanceTo(mc), c.distanceTo(mc)) + ends[i].size * 1.1 + limbA[i][1];
      set4(u.uFB.value[i + 1], mc, r);
    }
    const mouthOpen = Math.max(yawn, w >= 12 ? event(t + 5, 13, 2.2, 0.35 * m, 8) * 0.35 : 0);
    u.uP0.value.set(g.faceDetail, g.fat, g.earDrop, w >= 27 ? look : 0);
    u.uP1.value.set(mouthOpen, g.eyeX, g.brainBulge, g.tail > 0.01 ? 1 : 0);
    u.uP2.value.set(g.skin, g.eyePig, g.vernix, g.hair);
    u.uBone.value.set(g.bone, 0, 0, 0);
    const lat = X.clone().applyQuaternion(rot);
    u.uLat.value.set(lat.x, lat.y, lat.z, kf(w, [[7, 1.0], [10, 1.08], [16, 1.14], [40, 1.16]]));
    // a broad blend while the head sits right on the curled embryo's chest; from week 10 a small one, so the
    // skull overhangs the nape and the jaw stands clear of the throat
    u.uNeckK.value = THREE.MathUtils.lerp(0.07, R * k * 0.17, THREE.MathUtils.smoothstep(w, 8.5, 11));

    // --- what the scene needs to know
    st.navel.copy(tp(navel));
    st.navelDir.copy(fwB).applyQuaternion(rot).normalize();
    st.headCentre.copy(tp(headC));
    st.headR = R * k;
    st.crown.copy(tp(crown));
    st.rump.copy(tp(rumpPt));
    st.centre.copy(tp(bc));
    st.extent = br * k;
    st.rot.copy(rot);
    void R3;
  }
}
