// A classic 2D (B-mode) ultrasound: a fan-shaped slice through the same fetus model.
// Each pixel maps to a point on the scan plane; echo strength comes from the tissue there (fluid is black,
// soft tissue grey and speckled, bone bright with a shadow behind it).

varying vec2 vUv;
uniform vec2 uRes;
uniform vec2 uApex;       // px, gl coordinates (y up)
uniform float uRadPx;     // px for the full depth
uniform float uFanHalf;   // half-angle of the sector, radians
uniform vec3 uO;          // probe position (fetus space)
uniform vec3 uU;          // lateral axis of the plane
uniform vec3 uV;          // beam axis (into the body)
uniform float uDepth;     // depth of the image, fetus units
uniform float uSkin;      // thickness of the mother's abdominal wall, fetus units
uniform float uSpeckF;    // speckle frequency, per fetus unit
uniform float uTime;
uniform float uStage;     // < 2.5: no pregnancy visible yet
uniform float uFetusOn;
uniform vec4 uOrg[5];     // heart, stomach, bladder, lungs, kidneys-ish
uniform vec3 uHeartAx;
uniform float uPulse;

float speckle(vec3 P) {
  vec3 N = cross(uU, uV);
  vec3 s = vec3(dot(P, uU) * 0.45, dot(P, uV), dot(P, N)) * uSpeckF;
  float a = noise3(s);
  float b = noise3(s * 2.3 + 7.1);
  float n = a * 0.65 + b * 0.35;
  return 0.25 + 1.5 * n * n;
}

float fetusEcho(vec3 P, float f) {
  float e = 0.3 + 0.12 * fbm3(P * uSpeckF * 0.08);
  // head: brain is dark, with the bright midline and choroid plexus
  vec3 q = uHeadM * (P - uHead.xyz) / uHead.w;
  float brain = sdEllipsoid(q - vec3(0.0, 0.1, -0.08), vec3(0.8, 0.84, 0.92));
  if (brain < 0.0) {
    e = 0.1 + 0.05 * fbm3(q * 6.0);
    e += 0.45 * (1.0 - smoothstep(0.008, 0.025, abs(q.x))) * smoothstep(-0.35, -0.2, q.y);
    vec3 qs = vec3(abs(q.x), q.yz);
    e += 0.4 * (1.0 - smoothstep(0.08, 0.16, length(qs - vec3(0.28, 0.15, -0.2)))) ;
    e += 0.25 * (1.0 - smoothstep(0.0, 0.02, abs(length(qs - vec3(0.25, 0.1, 0.05)) - 0.2))) ;
  }
  // eye orbits
  vec3 qs = vec3(abs(q.x), q.yz);
  e = mix(e, 0.04, (1.0 - smoothstep(0.08, 0.12, length(qs - eyeCentre() + normalize(eyeCentre()) * 0.12))) * uP0.x);
  // heart: four dark chambers in a bright muscular wall, beating
  vec4 H = uOrg[0];
  if (H.w > 0.0) {
    float hd = length(P - H.xyz) - H.w * (1.0 + 0.06 * uPulse);
    if (hd < H.w * 0.15) {
      vec3 v = P - H.xyz;
      float along = dot(v, uHeartAx);
      vec3 side = normalize(cross(uHeartAx, uV));
      e = length(v) / H.w < 0.82 ? 0.06 : 0.55;
      // the septum and the valve plane cross the chambers
      e = mix(e, 0.6, 1.0 - smoothstep(0.0, H.w * 0.08, abs(along)));
      e = mix(e, 0.6, 1.0 - smoothstep(0.0, H.w * 0.08, abs(dot(v, side))));
      if (hd > 0.0) e = mix(e, 0.45, smoothstep(0.0, H.w * 0.15, hd));
    }
    // lungs around the heart are brighter than the liver
    float lu = length(P - uOrg[3].xyz) - uOrg[3].w;
    if (lu < 0.0 && hd > 0.0) e = 0.45 + 0.1 * fbm3(P * uSpeckF * 0.1);
  }
  // stomach and bladder: fluid, so black
  for (int i = ZERO + 1; i < 3; i++) {
    if (uOrg[i].w <= 0.0) continue;
    float od = length(P - uOrg[i].xyz) - uOrg[i].w;
    if (od < 0.0) e = 0.03;
    e += 0.25 * exp(-abs(od) / (uOrg[i].w * 0.12));
  }
  return e;
}

float echoAt(vec3 P, float depth) {
  // the mother's abdominal wall: skin line, fat, muscle
  if (depth < uSkin) {
    float f = depth / uSkin;
    float e = f < 0.06 ? 0.8 : f < 0.5 ? 0.22 + 0.12 * sin(f * 40.0) : 0.45 + 0.2 * sin(f * 90.0);
    return e * speckle(P);
  }
  vec3 wl = (P - uWall.xyz) / (uWall.w * uWallR);
  float lw = length(wl);
  float e;
  if (uStage < 2.5) {
    // no sac yet: the uterus with a thick, bright lining
    e = 0.4 + 0.15 * fbm3(P * 3.0);
    float lining = abs(wl.y) / 0.25 + length(wl.xz) * 0.3;
    e = mix(e, 0.75, 1.0 - smoothstep(0.6, 1.0, lining));
    e = mix(e, 0.95, 1.0 - smoothstep(0.0, 0.05, abs(wl.y)));
    return e * speckle(P);
  }
  if (lw > 1.0) {
    e = 0.4 + 0.18 * fbm3(wl * 6.0);
  } else {
    e = 0.015;
  }
  e += 0.5 * exp(-abs(lw - 1.0) / 0.012);

  float pl = sdPlac(P);
  if (pl < 0.0) e = 0.52 + 0.14 * fbm3(P / uPlac.w * 5.0);
  e += 0.35 * exp(-abs(pl) / (uPlac.w * 0.02));

  if (uYolk.w > 0.0) {
    float yd = length(P - uYolk.xyz) - uYolk.w;
    if (yd < 0.0) e = 0.03;
    e += 0.85 * exp(-abs(yd) / (uYolk.w * 0.12));
  }
  if (uAmnion.w > 0.0) e += 0.35 * exp(-abs(length(P - uAmnion.xyz) - uAmnion.w) / 0.006);

  if (uCordBound.w > 0.0 && length(P - uCordBound.xyz) < uCordBound.w) {
    float s;
    float c = sdCord(P, s);
    if (c < 0.0) e = 0.38 - 0.3 * step(0.62, noise3(P * uSpeckF * 0.15));
    e += 0.4 * exp(-abs(c) / (uCordR * 0.15));
  }

  if (uFetusOn > 0.5) {
    float f = mapFetus(P);
    if (f < 0.0) e = fetusEcho(P, f);
    e += 0.5 * exp(-abs(f) / 0.004);
    if (uBone.x > 0.01 && length(P - uFB[0].xyz) < uFB[0].w) {
      float b = mapBone(P);
      e = mix(e, 1.05, (1.0 - smoothstep(0.0, 0.004, b)) * uBone.x);
    }
  }
  return e * speckle(P);
}

void main() {
  vec2 rel = vec2(gl_FragCoord.x - uApex.x, uApex.y - gl_FragCoord.y);
  float r = length(rel);
  float ang = atan(rel.x, rel.y);
  float depthN = r / uRadPx;
  float inFan = (1.0 - smoothstep(uFanHalf - 0.01, uFanHalf, abs(ang))) * (1.0 - smoothstep(0.995, 1.0, depthN)) * step(0.0, rel.y) * smoothstep(0.02, 0.05, depthN);
  if (inFan <= 0.0) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  float depth = depthN * uDepth;
  vec3 dir = normalize(uU * sin(ang) + uV * cos(ang));
  vec3 P = uO + dir * depth;
  float e = echoAt(P, depth);

  // shadows behind bone, brighter tissue behind fluid
  float sh = 1.0;
  float fluid = 0.0;
  if (uStage > 2.5) {
    // only beams that pass through the fetus before reaching this depth can be shadowed by bone
    vec2 fb = iEllipsoid(uO, dir, uFB[0].xyz, vec3(uFB[0].w));
    bool through = uFetusOn > 0.5 && uBone.x > 0.05 && fb.y > 0.0 && fb.x < depth;
    for (int k = ZERO + 1; k <= 5; k++) {
      vec3 Q = uO + dir * depth * float(k) / 6.0;
      vec3 wl = (Q - uWall.xyz) / (uWall.w * uWallR);
      if (dot(wl, wl) < 1.0) fluid += 1.0;
      if (through && length(Q - uFB[0].xyz) < uFB[0].w && mapBone(Q) < 0.0) sh *= mix(1.0, 0.35, uBone.x);
    }
  }
  e *= sh * (1.0 + 0.055 * fluid);
  // gain falls off with depth; a faint flicker like a live image
  e *= 1.12 - 0.3 * depthN;
  e *= 0.94 + 0.12 * hash12(floor(gl_FragCoord.xy * 0.7) + floor(uTime * 24.0));
  e = clamp(e, 0.0, 1.2);
  vec3 col = vec3(pow(e, 0.95)) * vec3(1.0, 0.98, 0.94);
  gl_FragColor = vec4(col * inFan, 1.0);
}
