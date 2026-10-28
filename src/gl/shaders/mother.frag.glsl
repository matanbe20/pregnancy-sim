// The mother: a soft, faceless figurine (units: cm, y up, belly toward +z). The belly grows with the uterus,
// and the "x-ray" slider fades the skin over the uterus to show the fetus inside at its real size and position.

varying vec2 vUv;
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uUterusC;
uniform vec3 uUterusR;
uniform vec3 uBellyC;
uniform vec3 uBellyR;
uniform vec3 uNavel;
uniform float uOutie;     // the navel pops out late in pregnancy
uniform float uLinea;     // linea nigra
uniform mat3 uFetM;       // mother → fetus rotation
uniform vec3 uFetC;       // fetus centre in mother space
uniform float uFetS;      // cm per fetus unit
uniform vec4 uArmS[2];
uniform vec4 uArmE[2];
uniform vec4 uArmW[2];
uniform mat3 uHandMM[2];  // world → hand local
uniform mat3 uHeadMM;
uniform float uXray;
uniform vec3 uPlacDir;    // placenta direction in uterus space
uniform vec3 uKey;
uniform float uPixAng;

const vec3 SKIN = vec3(0.62, 0.36, 0.26);
const vec3 TOP = vec3(0.55, 0.12, 0.2);
const vec3 SKIRT = vec3(0.3, 0.22, 0.5);
const vec3 HAIR = vec3(0.05, 0.025, 0.018);

float sdArm(vec3 p, int i) {
  float d = sdRoundCone(p, uArmS[i].xyz, uArmE[i].xyz, uArmS[i].w, uArmE[i].w);
  d = smin(d, sdRoundCone(p, uArmE[i].xyz, uArmW[i].xyz, uArmE[i].w, uArmW[i].w), 1.5);
  vec3 q = uHandMM[i] * (p - uArmW[i].xyz);
  float hand = sdEllipsoid(q - vec3(0.0, 7.0, 0.3), vec3(3.9, 7.8, 1.25));
  hand = smin(hand, sdRoundCone(q, vec3(2.8, 2.5, 0.6), vec3(5.0, 6.8, 0.9), 1.15, 0.9), 1.2);
  return smin(d, hand, 1.8);
}

float sdHeadM(vec3 p, out float hair) {
  vec3 q = uHeadMM * (p - vec3(0.0, 70.0, 0.5));
  float d = sdEllipsoid(q, vec3(7.8, 10.0, 9.0));
  d = smin(d, sdEllipsoid(q - vec3(0.0, -5.0, 2.4), vec3(5.4, 5.6, 6.0)), 4.0);
  d = smin(d, sdEllipsoid(q - vec3(0.0, -0.8, 8.6), vec3(0.9, 2.2, 1.4)), 1.6);
  // hair: a cap over the top and back, and a low bun
  float h = sdEllipsoid(q - vec3(0.0, 0.8, -1.0), vec3(8.5, 10.3, 9.6));
  h = smax(h, -(q.y + 4.0 - 0.9 * max(q.z, 0.0) + 0.15 * min(q.z, 0.0)), 1.5);
  h = smin(h, sdEllipsoid(q - vec3(0.0, 2.0, -10.5), vec3(5.0, 4.6, 4.2)), 2.0);
  hair = h;
  return min(d, h);
}

float sdBody(vec3 p) {
  vec3 q = vec3(abs(p.x), p.yz);
  float d = sdEllipsoid(p - vec3(0.0, 3.0, -2.0), vec3(16.5, 13.0, 11.0));
  d = smin(d, sdEllipsoid(p - vec3(0.0, 19.0, -2.5), vec3(12.5, 11.0, 9.0)), 8.0);
  d = smin(d, sdEllipsoid(p - vec3(0.0, 33.0, -2.5), vec3(14.0, 12.0, 9.8)), 8.0);
  d = smin(d, sdEllipsoid(p - vec3(0.0, 45.0, -3.0), vec3(15.0, 8.0, 8.6)), 6.0);
  d = smin(d, sdCapsule(q, vec3(0.0, 50.0, -3.5), vec3(15.5, 49.5, -3.5), 5.2), 6.0);
  d = smin(d, length(q - vec3(7.8, 39.5, 4.6)) - 7.6, 4.0);
  d = smin(d, sdRoundCone(p, vec3(0.0, 50.0, -3.5), vec3(0.0, 62.0, -1.2), 6.0, 5.0), 4.0);
  d = smin(d, length(q - vec3(7.5, 1.0, -8.5)) - 9.5, 6.0);
  d = smin(d, sdEllipsoid(p - uBellyC, uBellyR), 9.0);
  // the navel: a dimple that flattens and then pops out
  float nv = length(p - uNavel);
  d += 0.55 * (1.0 - smoothstep(0.0, 1.4, nv)) * (1.0 - 1.6 * uOutie);
  // skirt from below the bump down, with soft folds
  float y = p.y;
  float r = mix(17.0, 29.0, clamp((5.0 - y) / 110.0, 0.0, 1.0));
  vec2 xz = p.xz - vec2(0.0, -1.5 + max(5.0 - y, 0.0) * 0.03);
  float ang = atan(xz.x, xz.y);
  float folds = sin(ang * 9.0 + y * 0.06) * 1.1 * smoothstep(0.0, -35.0, y);
  float skirt = (length(xz * vec2(1.0, 1.12)) - r - folds) * 0.8;
  skirt = max(skirt, y - 6.0 + 0.12 * max(p.z, 0.0));
  d = smin(d, skirt, 1.0);
  return d;
}

float mapM(vec3 p) {
  float hair;
  float d = smin(sdBody(p), sdHeadM(p, hair), 2.5);
  // arms melt into the shoulders but only rest on the belly
  for (int i = ZERO; i < 2; i++) {
    // skip the arm unless it could be the nearest thing
    vec3 ac = (uArmS[i].xyz + uArmW[i].xyz) * 0.5;
    float ab = length(p - ac) - (length(uArmS[i].xyz - uArmW[i].xyz) * 0.5 + 15.0);
    if (ab < d + 4.0) {
      float k = mix(4.0, 0.25, smoothstep(5.0, 12.0, length(p - uArmS[i].xyz)));
      d = smin(d, sdArm(p, i), k);
    }
  }
  return d;
}

vec3 normalM(vec3 p) {
  vec3 n = vec3(0.0);
  for (int i = ZERO; i < 4; i++) {
    vec3 k = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
    n += k * mapM(p + k * 0.02);
  }
  return normalize(n);
}

float aoM(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = ZERO; i < 3; i++) {
    float h = 0.6 + 2.8 * float(i * i);
    occ += (h - mapM(p + n * h)) * sca;
    sca *= 0.7;
  }
  return clamp(1.0 - 0.07 * occ, 0.0, 1.0);
}

float shadowM(vec3 ro, vec3 rd) {
  float res = 1.0, t = 0.6;
  for (int i = ZERO; i < 18; i++) {
    float h = mapM(ro + rd * t);
    res = min(res, 6.0 * h / t);
    t += clamp(h, 0.8, 9.0);
    if (res < 0.02 || t > 100.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

vec3 materialAt(vec3 p) {
  float hair;
  float dh = sdHeadM(p, hair);
  float da = min(sdArm(p, 0), sdArm(p, 1));
  float db = sdBody(p);
  if (hair < 0.15 && hair <= dh + 0.1) return HAIR * (0.85 + 0.3 * noise3(vec3(p.x * 1.5, p.y * 0.15, p.z * 1.5)));
  if (da < db - 0.05 && da < dh) {
    float sleeve = min(length(p - uArmS[0].xyz), length(p - uArmS[1].xyz));
    return sleeve < 9.0 ? TOP : SKIN;
  }
  if (dh < db) return SKIN;
  // top over the chest, skirt below the bump
  float topLine = 35.5 - 0.05 * p.z;
  if (p.y > topLine && p.y < 52.5) return TOP;
  if (p.y < 6.2 - 0.12 * max(p.z, 0.0)) return SKIRT * (0.9 + 0.1 * sin(atan(p.x, p.z) * 9.0 + p.y * 0.06));
  vec3 c = SKIN;
  // linea nigra, from the navel down
  float ln = (1.0 - smoothstep(0.15, 0.6, abs(p.x))) * smoothstep(uNavel.y + 1.0, uNavel.y - 2.0, p.y) * uLinea;
  c = mix(c, c * vec3(0.72, 0.6, 0.55), ln);
  float nv = length(p - uNavel);
  c = mix(c, c * 0.75, (1.0 - smoothstep(0.3, 1.0, nv)) * 0.6);
  return c;
}

// --- inside the uterus (x-ray) ---
vec3 insideUterus(vec3 ro, vec3 rd, float t0, float t1, vec3 L) {
  vec3 pf = uFetM * (ro - uFetC) / uFetS;
  vec3 rf = uFetM * rd;
  float t = t0 / uFetS;
  float tEnd = t1 / uFetS;
  bool hit = false;
  for (int i = ZERO; i < 64; i++) {
    vec3 p = pf + rf * t;
    float d = mapFetus(p);
    if (d < 0.003) { hit = true; break; }
    t += d;
    if (t > tEnd) break;
  }
  vec3 Lf = uFetM * L;
  vec3 col;
  if (hit) {
    vec3 p = pf + rf * t;
    // normal from four taps, then two occlusion taps along it, all through one call site
    vec3 n = vec3(0.0);
    float occ = 0.0;
    for (int i = ZERO; i < 6; i++) {
      if (i < 4) {
        vec3 k = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
        n += k * mapFetus(p + k * 0.002);
        if (i == 3) n = normalize(n);
      } else {
        float h = 0.04 * float(i - 3);
        occ += h - mapFetus(p + n * h);
      }
    }
    float lips;
    vec3 alb = fetusAlbedo(p, lips);
    float ao = clamp(1.0 - 3.0 * occ, 0.0, 1.0);
    float wrap = clamp((dot(n, Lf) + 0.5) / 1.5, 0.0, 1.0);
    float fre = pow(1.0 - clamp(dot(n, -rf), 0.0, 1.0), 3.0);
    col = alb * (vec3(1.0, 0.85, 0.75) * wrap * 1.05 + vec3(0.42, 0.14, 0.12) * ao) + vec3(0.9, 0.4, 0.3) * fre * 0.25;
    col = mix(col, vec3(0.6, 0.2, 0.15), 1.0 - exp(-(t * uFetS - t0) * 0.012));
  } else {
    // the back wall of the uterus, with the placenta on it
    vec3 pb = ro + rd * t1;
    vec3 lp = (pb - uUterusC) / uUterusR;
    float pl = smoothstep(0.55, 0.75, dot(normalize(lp), uPlacDir));
    col = mix(vec3(0.42, 0.09, 0.09), vec3(0.75, 0.25, 0.2), 0.5 + 0.5 * normalize(lp).y);
    col = mix(col, vec3(0.32, 0.05, 0.1) * (0.8 + 0.4 * fbm3(lp * 8.0)), pl);
  }
  return col;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 vp = uProjInv * vec4(ndc, 1.0, 1.0);
  vec3 rd = normalize((uCamWorld * vec4(vp.xyz / vp.w, 0.0)).xyz);
  vec3 ro = uCamPos;

  // backdrop: a warm studio gradient with a soft halo
  vec3 bg = mix(vec3(0.93, 0.74, 0.7), vec3(1.0, 0.92, 0.88), smoothstep(-0.3, 0.6, rd.y));
  bg += vec3(0.08, 0.05, 0.06) * exp(-dot(vUv - vec2(0.5, 0.55), vUv - vec2(0.5, 0.55)) * 6.0);

  // bounding box of the figure
  vec2 bb = iEllipsoid(ro, rd, vec3(0.0, 15.0, 2.0), vec3(42.0, 92.0, 42.0));
  vec3 col = bg;
  if (bb.y > 0.0) {
    float t = max(bb.x, 0.0);
    bool hit = false;
    for (int i = ZERO; i < 100; i++) {
      vec3 p = ro + rd * t;
      float d = mapM(p);
      if (d < max(0.01, t * uPixAng * 0.5)) { hit = true; break; }
      t += d * 0.9;
      if (t > bb.y) break;
    }
    if (hit) {
      vec3 p = ro + rd * t;
      vec3 n = normalM(p);
      vec3 alb = materialAt(p);
      vec3 L = normalize(uKey);
      float ndl = dot(n, L);
      float sh = shadowM(p + n * 0.3, L);
      float ao = aoM(p, n);
      float wrap = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);
      vec3 fillD = normalize(vec3(-0.8, 0.25, 0.5));
      vec3 rimD = normalize(vec3(-0.4, 0.5, -1.0));
      float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
      vec3 sky = mix(vec3(0.5, 0.38, 0.38), vec3(0.85, 0.78, 0.85), n.y * 0.5 + 0.5);
      col = alb * (vec3(1.0, 0.92, 0.84) * 1.25 * wrap * mix(0.3, 1.0, sh) + sky * 0.38 * ao + vec3(0.6, 0.5, 0.7) * 0.22 * max(dot(n, fillD), 0.0));
      // warm subsurface at the light terminator
      col += alb * vec3(0.5, 0.12, 0.06) * (1.0 - abs(ndl)) * 0.35 * ao;
      col += vec3(1.0, 0.85, 0.8) * fre * max(dot(n, rimD), 0.0) * 0.55;
      vec3 H = normalize(L - rd);
      col += vec3(1.0, 0.95, 0.9) * pow(clamp(dot(n, H), 0.0, 1.0), 24.0) * 0.12 * sh;

      // x-ray: look through the skin into the uterus
      if (uXray > 0.001) {
        vec2 ut = iEllipsoid(ro, rd, uUterusC, uUterusR);
        if (ut.y > t) {
          float t0 = max(ut.x, t);
          vec3 pu = ro + rd * t0;
          vec3 un = normalize((pu - uUterusC) / (uUterusR * uUterusR));
          float ufre = pow(1.0 - abs(dot(un, rd)), 2.0);
          vec3 inner = insideUterus(ro, rd, t0, ut.y, L);
          vec3 lp = (pu - uUterusC) / uUterusR;
          vec3 wallC = mix(vec3(0.85, 0.3, 0.3), vec3(0.55, 0.08, 0.12), clamp(veins(lp * 4.0) * 0.6, 0.0, 1.0));
          inner = mix(inner, wallC, 0.1 + 0.5 * ufre);
          float skinA = mix(1.0, 0.12 + 0.6 * fre, uXray);
          // fade at the uterus outline so the window has soft edges
          skinA = mix(1.0, skinA, smoothstep(0.0, 0.25, 1.0 - ufre * 0.9));
          col = mix(inner, col, skinA);
        }
      }
    }
  }
  col *= 1.0 - dot(vUv - 0.5, vUv - 0.5) * 0.35;
  gl_FragColor = vec4(toSRGB(aces(col * 1.05)), 1.0);
}
