// Inside the womb: the fetus (or, before week 4, the egg / blastocyst), cord, placenta and yolk sac,
// ray-marched against an analytic sac wall. Two looks: natural colour and a warm "HD live" ultrasound render.

varying vec2 vUv;
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uMode;      // 0 natural, 1 HD ultrasound
uniform float uStage;     // 0 egg, 1 fertilisation, 2 morula/blastocyst, 3 embryo/fetus
uniform float uStageT;    // progress through an early stage
uniform vec3 uLight;
uniform float uHigh;      // 1 = soft shadows and more AO samples
uniform float uDebug;     // 1 shadow, 2 AO, 3 translucency, 4 normal
uniform float uPixAng;    // angle covered by one pixel, so the hit threshold matches the resolution
uniform vec2 uFetusVis;   // the ray-marched fetus draws where lo <= fadeNoise() < hi (the meshes take over from week 6.5)

#define ID_FETUS 1.0
#define ID_CORD 2.0
#define ID_PLAC 3.0
#define ID_YOLK 4.0
#define ID_EGG 5.0
#define ID_CELL 6.0
#define ID_SPERM 7.0
#define ID_ENDO 8.0

#if EARLY
// Worley noise: distances to the nearest and second-nearest random point
vec2 worley(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  float d1 = 8.0, d2 = 8.0;
  for (int k = ZERO; k < 27; k++) {
    vec3 o = vec3(float(k % 3), float((k / 3) % 3), float(k / 9)) - 1.0;
    vec3 r = o + vec3(hash13(i + o), hash13(i + o + 17.1), hash13(i + o + 31.7)) - f;
    float dd = dot(r, r);
    if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
  }
  return sqrt(vec2(d1, d2));
}

// cells by domain repetition; only the cell the point is in is tested, so radii stay under half a cell
float sdCells(vec3 p, float sp, float rIn, float rOut, float rr, float seed, float fill) {
  vec3 id = floor(p / sp);
  vec3 f = p - (id + 0.5) * sp;
  float border = sp * 0.5 - max(max(abs(f.x), abs(f.y)), abs(f.z));
  float d = border + sp * 0.03;
  vec3 c = (id + 0.5 + (vec3(hash13(id + seed), hash13(id + seed + 7.1), hash13(id + seed + 3.3)) - 0.5) * 0.28) * sp;
  float rc = length(c);
  if (rc > rIn && rc < rOut && hash13(id + seed + 9.1) < fill) d = min(d, length(p - c) - rr * sp * (0.8 + 0.2 * hash13(id + seed + 5.7)));
  return d;
}

float sdSperm(vec3 p, float i) {
  float a = i * 2.399 + uTime * 0.04;
  float b = 1.1 + i * 1.71;
  vec3 dir = normalize(vec3(cos(a) * sin(b), cos(b) * 0.7, sin(a) * sin(b)));
  float reach = 0.6 + 0.03 * sin(uTime * 1.7 + i * 2.0);
  vec3 hc = dir * reach;
  if (length(p - hc) > 0.6) return length(p - hc) - 0.5;
  mat3 B = basisFrom(dir);
  vec3 q = (p - hc) * B;
  float head = sdEllipsoid(q - vec3(0.0, 0.0, 0.01), vec3(0.022, 0.015, 0.034));
  float L = 0.44;
  float z = clamp(q.z, 0.03, L);
  float amp = 0.03 * smoothstep(0.03, 0.2, z);
  float off = amp * sin(z * 26.0 - uTime * 16.0 + i * 1.3);
  float tail = length(vec3(q.x - off, q.y, q.z - z)) - mix(0.007, 0.0025, z / L);
  return min(head, tail * 0.6);
}

float mapEarly(vec3 p, out float id) {
  id = ID_EGG;
  float d;
  if (uStage < 1.5) {
    float r = length(p);
    d = r - 0.3 + 0.004 * noise3(p * 40.0);
    // two sparse lattices at odd angles, so the cloud of cells shows no rows
    const mat3 R1 = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
    const mat3 R2 = mat3(0.6, 0.0, 0.8, 0.64, 0.6, -0.48, -0.48, 0.8, 0.36);
    float corona = r > 0.7 ? r - 0.66
      : min(sdCells(R1 * p, 0.08, 0.42, 0.64, 0.3, 1.0, 0.42), sdCells(R2 * p + 0.031, 0.085, 0.42, 0.62, 0.3, 4.0, 0.38));
    if (corona < d) { d = corona; id = ID_CELL; }
    if (uStage > 0.5) {
      for (int i = ZERO; i < 6; i++) {
        float s = sdSperm(p, float(i));
        if (s < d) { d = s; id = ID_SPERM; }
      }
    }
  } else {
    // morula (a solid ball of a few big cells) turning into a blastocyst (a fluid-filled ball of many small,
    // flat cells, with the inner cell mass on one side)
    float t = uStageT;
    float R = mix(0.27, 0.36, smoothstep(0.2, 0.7, t));
    vec3 c = vec3(0.0, mix(0.0, -0.2, smoothstep(0.55, 1.0, t)), 0.0);
    vec3 q = p - c;
    float r = length(q);
    // each cell bulges and the borders between them dip; away from the surface the outer bound is enough
    float bulge = R * mix(0.13, 0.035, smoothstep(0.15, 0.5, t));
    d = r - R - bulge;
    if (abs(d) < 0.06 + bulge) {
      vec2 wv = worley(q / R * mix(2.3, 6.0, smoothstep(0.15, 0.5, t)));
      d = r - R - bulge * smoothstep(0.0, 0.45, wv.y - wv.x);
    }
    d = smin(d, length(q - vec3(0.0, R * 0.55, 0.12)) - R * 0.42 * smoothstep(0.2, 0.6, t), 0.08);
    id = ID_CELL;
    float lining = p.y + mix(0.75, 0.42, smoothstep(0.55, 1.0, t)) - 0.05 * fbm3(p * 5.0);
    if (lining < d) { d = lining; id = ID_ENDO; }
  }
  return d;
}

#else
bool fetusHere;

float mapMain(vec3 p, out float id) {
  id = ID_FETUS;
  float d = fetusHere ? mapFetus(p) : 1e3;
  if (uCordBound.w > 0.0 && length(p - uCordBound.xyz) - uCordBound.w < d) {
    float s;
    float c = sdCord(p, s);
    if (c < d) id = ID_CORD;
    d = smin(d, c, 0.015);
  }
  float pl = sdPlac(p);
  if (pl < d) { d = pl; id = ID_PLAC; }
  if (uYolk.w > 0.0) {
    float y = sdYolk(p);
    if (y < d) { d = y; id = ID_YOLK; }
  }
  return d;
}

#endif

float mapId(vec3 p, out float id) {
#if EARLY
  return mapEarly(p, id);
#else
  return mapMain(p, id);
#endif
}
float map(vec3 p) {
  float id;
  return mapId(p, id);
}

vec3 calcNormal(vec3 p, float e) {
  vec3 n = vec3(0.0);
  for (int i = ZERO; i < 4; i++) {
    vec3 k = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
    n += k * map(p + k * e);
  }
  return normalize(n);
}

// one loop for both: ambient occlusion samples outward, translucency samples inward
// (translucency is 0 for thick tissue, 1 for thin parts light passes through: ears, fingers, the early embryo)
vec2 aoAndTranslucency(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0, tr = 0.0;
  for (int i = ZERO; i < 6; i++) {
    if (i < 3) {
      float h = 0.012 + 0.05 * float(i * i);
      occ += (h - map(p + n * h)) * sca;
      sca *= 0.7;
    } else {
      float h = 0.012 * float((i - 2) * (i - 2));
      tr += clamp(h + map(p - n * h), 0.0, h) / h;
    }
  }
  return vec2(clamp(1.0 - 2.0 * occ, 0.0, 1.0), tr / 3.0);
}

// soft shadow toward the light
float softShadow(vec3 ro, vec3 rd) {
  float res = 1.0;
  float t = 0.02;
  for (int i = ZERO; i < 20; i++) {
    float h = map(ro + rd * t);
    res = min(res, 4.0 * h / t);
    t += clamp(h, 0.012, 0.09);
    if (res < 0.01 || t > 1.0) break;
  }
  res = clamp(res, 0.0, 1.0);
  return res * res * (3.0 - 2.0 * res);
}

vec3 wallLocal(vec3 p) { return (p - uWall.xyz) / (uWall.w * uWallR); }

vec3 shadeWall(vec3 p, vec3 rd, out float lum) {
  vec3 lp = wallLocal(p);
  vec3 n = -normalize(lp / uWallR);
  vec3 L = normalize(uLight);
  float facing = dot(normalize(lp), L);
  float glow = 0.5 + 0.5 * facing;
  float v = veins(lp * 4.0 + 1.7);
  float bump = noise3(lp * 7.0) * 0.65 + noise3(lp * 15.0) * 0.35;
  vec3 col;
  if (uStage < 1.5) {
    // the fallopian tube: soft pink folds
    float folds = 0.5 + 0.5 * sin(atan(lp.x, lp.z) * 18.0 + bump * 4.0);
    col = mix(vec3(0.5, 0.16, 0.2), vec3(1.0, 0.62, 0.6), glow * (0.55 + 0.45 * folds));
  } else {
    col = mix(vec3(0.16, 0.02, 0.03), vec3(0.9, 0.3, 0.16), glow * glow * glow);
    col *= 0.75 + 0.5 * bump;
    col = mix(col, vec3(0.22, 0.01, 0.04), clamp(v * 0.6, 0.0, 0.8) * (0.3 + 0.7 * glow));
  }
  // a wet sheen on the membrane
  vec3 H = normalize(L - rd);
  col += vec3(1.0, 0.8, 0.7) * pow(clamp(dot(n, H), 0.0, 1.0), 30.0) * 0.25 * glow;
  lum = 0.12 + 0.22 * bump * (0.6 + 0.4 * glow);
  return col;
}

void main() {
#if !EARLY
  float fn = fadeNoise();
  fetusHere = fn >= uFetusVis.x && fn < uFetusVis.y;
#endif
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 vp = uProjInv * vec4(ndc, 1.0, 1.0);
  vec3 rd = normalize((uCamWorld * vec4(vp.xyz / vp.w, 0.0)).xyz);
  vec3 ro = uCamPos;

  vec2 w = iEllipsoid(ro, rd, uWall.xyz, uWall.w * uWallR);
  float tStart = max(w.x, 0.0);
  float tEnd = w.y > 0.0 ? w.y : 30.0;

  // march
  float t = tStart;
  float hitId = 0.0;
  bool hit = false;
  for (int i = ZERO; i < 110; i++) {
    vec3 p = ro + rd * t;
    float id;
    float d = mapId(p, id);
    float eps = max(0.0003, t * uPixAng * 0.5);
    if (d < eps) { hit = true; hitId = id; break; }
    t += d * 0.9;
    if (t > tEnd) break;
  }

  vec3 col;
  float lum;
  vec3 pos;
  vec3 L = normalize(uLight);
  if (hit) {
    pos = ro + rd * t;
    vec3 n = calcNormal(pos, max(0.0005, t * uPixAng * 0.5));
    vec2 at = aoAndTranslucency(pos, n);
    float ao = at.x;
    float tr = at.y;
    float ndl = dot(n, L);
    // cast shadows only; the turn away from the light is the soft wrap term's job, so a surface's own
    // terminator doesn't get a hard edge
    float sh = uHigh > 0.5 && ndl > -0.1 ? mix(1.0, softShadow(pos + n * 0.008, L), smoothstep(-0.1, 0.35, ndl)) : 1.0;
    float wrap = clamp((ndl + 0.5) / 1.5, 0.0, 1.0);
    vec3 H = normalize(L - rd);
    float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
    float spec = pow(clamp(dot(n, H), 0.0, 1.0), 40.0) * (0.06 + 0.94 * pow(1.0 - clamp(dot(H, -rd), 0.0, 1.0), 5.0));

    vec3 alb = vec3(0.9, 0.6, 0.55);
    float gloss = 1.0;
    vec3 sssCol = vec3(1.0, 0.32, 0.22);
    if (hitId == ID_FETUS) {
      float lips;
      // a little bump detail on the skin
      n = normalize(n + (vec3(noise3(pos * 110.0), noise3(pos * 110.0 + 3.1), noise3(pos * 110.0 + 7.7)) - 0.5) * 0.035);
      alb = fetusAlbedo(pos, lips);
      gloss = 1.0 + lips;
    } else if (hitId == ID_CORD) {
      float s;
      sdCord(pos, s);
      // two arteries and a vein spiral inside translucent jelly
      vec3 T = cordTangent(pos);
      vec3 cx = normalize(cross(T, abs(T.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
      vec3 cy = cross(T, cx);
      float ang = atan(dot(n, cy), dot(n, cx));
      float ph = ang - s * 55.0;
      float vein = smoothstep(0.55, 0.9, cos(ph));
      float art = smoothstep(0.75, 0.95, cos(ph + 2.1)) + smoothstep(0.75, 0.95, cos(ph - 2.1));
      alb = vec3(0.84, 0.83, 0.88);
      alb = mix(alb, vec3(0.55, 0.38, 0.58), vein * 0.28);
      alb = mix(alb, vec3(0.75, 0.38, 0.42), art * 0.22);
      alb *= 0.95 + 0.08 * noise3(pos * 40.0);
      sssCol = vec3(0.9, 0.6, 0.65);
      gloss = 2.2;
    } else if (hitId == ID_PLAC) {
      vec3 lp = (pos - uPlac.xyz) / uPlac.w;
      float v = veins(lp * 2.2);
      alb = vec3(0.42, 0.07, 0.1) * (0.7 + 0.5 * fbm3(lp * 7.0));
      alb = mix(alb, vec3(0.25, 0.07, 0.25), clamp(v * 0.9, 0.0, 1.0));
      sssCol = vec3(0.6, 0.1, 0.1);
      gloss = 1.8;
    } else if (hitId == ID_YOLK) {
      alb = mix(vec3(0.98, 0.82, 0.55), vec3(0.85, 0.35, 0.25), clamp(veins(pos * 50.0) * 0.6, 0.0, 1.0));
      sssCol = vec3(1.0, 0.7, 0.3);
    } else if (hitId == ID_EGG) {
      alb = vec3(0.98, 0.86, 0.74) * (0.85 + 0.25 * fbm3(pos * 50.0));
      sssCol = vec3(1.0, 0.6, 0.4);
    } else if (hitId == ID_CELL) {
      alb = uStage < 1.5 ? vec3(0.98, 0.84, 0.72) : vec3(0.98, 0.78, 0.7);
      alb *= 0.85 + 0.2 * noise3(pos * 60.0);
      sssCol = vec3(1.0, 0.55, 0.4);
    } else if (hitId == ID_SPERM) {
      alb = vec3(0.92, 0.92, 0.96);
      sssCol = vec3(0.8, 0.8, 1.0);
    } else if (hitId == ID_ENDO) {
      float gl = smoothstep(0.55, 0.7, noise3(pos * 22.0));
      alb = mix(vec3(0.75, 0.2, 0.22), vec3(0.95, 0.55, 0.5), fbm3(pos * 8.0));
      alb = mix(alb, vec3(0.4, 0.05, 0.08), gl * 0.6);
      sssCol = vec3(0.9, 0.2, 0.15);
    }

    if (uDebug > 0.5) {
      gl_FragColor = vec4(uDebug < 1.5 ? vec3(sh) : uDebug < 2.5 ? vec3(ao) : uDebug < 3.5 ? vec3(tr) : n * 0.5 + 0.5, 1.0);
      return;
    }
    if (uMode < 0.5) {
      vec3 key = vec3(1.0, 0.88, 0.78) * 1.15;
      vec3 amb = vec3(0.45, 0.15, 0.12);
      col = alb * (key * wrap * mix(0.25, 1.0, sh) + amb * ao);
      col += alb * sssCol * tr * (0.55 + 0.45 * clamp(-ndl + 0.3, 0.0, 1.0)) * 0.8;
      col += vec3(0.95, 0.45, 0.3) * fre * 0.35 * ao;
      col += vec3(1.0, 0.92, 0.88) * spec * 0.32 * gloss * sh;
    } else {
      float I = (0.1 + 0.95 * wrap * mix(0.3, 1.0, sh)) * mix(0.35, 1.0, ao);
      I += tr * 0.55 + spec * 0.45 * sh + fre * 0.12;
      I *= mix(0.85, 1.0, dot(alb, vec3(0.33)));
      lum = I;
      col = hdRamp(I);
    }
    // a touch of depth haze in the fluid
    float fogAmt = 1.0 - exp(-max(t - tStart, 0.0) * 0.12);
    col = mix(col, uMode < 0.5 ? vec3(0.32, 0.07, 0.06) : vec3(0.0), fogAmt * 0.45);
  } else {
    pos = ro + rd * tEnd;
    vec3 wc = shadeWall(pos, rd, lum);
    col = uMode < 0.5 ? wc : hdRamp(lum) * 0.55;
    t = tEnd;
  }

  // translucent membranes in front of the hit: the amnion around an early embryo, the zona around the egg
  for (int k = ZERO; k < 2; k++) {
    vec4 S = k == 0 ? uAmnion : uZona;
    if (S.w <= 0.0) continue;
    vec2 m = iEllipsoid(ro, rd, S.xyz, vec3(S.w));
    for (int f = 1; f >= 0; f--) {
      float tm = f == 1 ? m.y : m.x;
      if (tm > tStart && tm < t) {
        vec3 mn = normalize(ro + rd * tm - S.xyz);
        float fr = pow(1.0 - abs(dot(mn, rd)), 2.5);
        float a = k == 0 ? mix(0.03, 0.55, fr) : mix(0.12, 0.75, fr);
        vec3 mc = uMode < 0.5 ? (k == 0 ? vec3(1.0, 0.86, 0.8) : vec3(0.95, 0.92, 0.9)) : hdRamp(0.9);
        col = mix(col, mc, a * (uMode < 0.5 ? 0.8 : 0.6));
      }
    }
  }

  // ultrasound grain in HD mode, a soft vignette in both
  if (uMode > 0.5) col *= 0.88 + 0.24 * hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 100.0);
  vec2 vv = vUv - 0.5;
  col *= 1.0 - dot(vv, vv) * 0.9;
  // the HD ramp is authored in display space already
  gl_FragColor = vec4(uMode < 0.5 ? toSRGB(aces(col * 1.05)) : col, 1.0);

  vec4 clip = uViewProj * vec4(pos, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
}
