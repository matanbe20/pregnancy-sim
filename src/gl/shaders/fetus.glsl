// The embryo / fetus as a signed distance field. Units: crown-rump length ≈ 1.
// The skeleton (joint positions, radii, hand and foot frames) is solved on the CPU each frame by FetusRig.ts;
// this file only skins it. Y is the head direction, +Z is the belly side, X is lateral.

uniform vec4 uSp[8];     // spine: 0 tail tip, 1 tail mid, 2 rump, 3..5 back, 6 neck base, 7 head base (xyz, radius)
uniform vec4 uBelly;     // abdomen
uniform vec4 uButt[2];   // buttocks
uniform vec4 uHeart;     // the embryo's heart prominence
uniform vec4 uLiver;     // and its liver prominence
uniform vec4 uArch[3];   // pharyngeal arches
uniform vec4 uHern;      // physiological gut herniation into the cord (weeks 8-11)
uniform vec4 uHead;      // centre, radius
uniform mat3 uHeadM;     // world → head-local rotation
uniform vec4 uLimbA[4];  // shoulders L/R, hips L/R
uniform vec4 uLimbB[4];  // elbows, knees
uniform vec4 uLimbC[4];  // wrists, ankles
uniform mat3 uEndM[4];   // world → hand/foot local (the right side is mirrored)
uniform vec4 uEndS[4];   // size, webbing, digit growth, girth
uniform vec4 uFg[30];    // finger joints in hand-local units: hand*15 + finger*3 + (base, knuckle, tip)
uniform vec4 uFB[5];     // bounding spheres: whole body, then each limb
uniform vec4 uP0;        // face detail, fat, ear drop, eye open
uniform vec4 uP1;        // mouth open, eye spread, brain bulge, tail on
uniform vec4 uP2;        // skin translucency, eye pigment, vernix, hair
uniform vec4 uLat;       // the body's left-right axis; w: how much wider than deep the trunk is
uniform float uNeckK;    // how softly the head joins the trunk (an embryo has no neck; a fetus does)

vec3 eyeCentre() {
  float ex = uP1.y;
  return vec3(ex, -0.1, sqrt(max(0.05, 0.78 - ex * ex)));
}

float sdHeadLocal(vec3 q) {
  float fd = uP0.x;
  float fat = uP0.y;
  vec3 qs = vec3(abs(q.x), q.yz);
  float d = sdEllipsoid(q - vec3(0.0, 0.1, -0.08), vec3(0.88, 0.92, 1.0));
  if (uP1.z > 0.01) d = smin(d, sdEllipsoid(q - vec3(0.0, 0.4, -0.3), vec3(0.74, 0.7, 0.76) * uP1.z), 0.25);
  // the occiput: the back of the skull bulges low, over the nape (once there is a neck)
  if (fd > 0.3) d = smin(d, sdEllipsoid(q - vec3(0.0, -0.3, -0.48), vec3(0.64, 0.5, 0.58) * mix(0.6, 1.0, fd)), 0.2);
  float fs = mix(0.72, 1.0, fd);
  // the lower face is long: a baby's eyes sit halfway between crown and chin
  float face = sdEllipsoid(q - vec3(0.0, -0.53, 0.4), vec3(0.56, 0.6, 0.5) * fs);
  face = smin(face, sdEllipsoid(q - vec3(0.0, -0.83, 0.34), vec3(0.42, 0.33, 0.44) * fs), 0.12);
  // cheeks and chin sit on the face, which is smaller in an embryo: place them relative to its centre
  const vec3 FC = vec3(0.0, -0.53, 0.4);
  face = smin(face, length(qs - FC - vec3(0.32, -0.06, 0.15) * fs) - (0.21 + 0.08 * fat) * fd * fs, 0.14);
  face = smin(face, length(q - FC - vec3(0.0, -0.52, 0.15) * fs) - (0.13 + 0.03 * fat) * fd * fs, 0.12);
  d = smin(d, face, 0.28);

  if (fd > 0.03 && q.z > 0.25 && q.y < 0.3 && q.y > -1.25) {
    vec3 E = eyeCentre();
    vec3 n = normalize(E);
    // eye socket, then the closed lid bulging inside it, then the line between the lids
    // (a short capsule along the lid: a very flat ellipsoid's distance estimate smears far beyond the eye)
    d = smax(d, -(length(qs - E - n * 0.08) - 0.14 * fd), 0.09);
    d = smin(d, sdEllipsoid(qs - E + n * 0.055, vec3(0.12, 0.062, 0.075) * fd), 0.05);
    vec3 tl = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 lc = E + n * 0.012 - vec3(0.0, 0.012, 0.0);
    d = smax(d, -sdCapsule(qs, lc - tl * 0.085 * fd + vec3(0.0, 0.01, 0.0), lc + tl * 0.09 * fd - vec3(0.0, 0.012, 0.0), (0.006 + 0.03 * uP0.w) * fd), 0.012);
    // nose and mouth are modelled on a full-size face; map into that space so they stay on a smaller one
    vec3 qf = FC + (q - FC) / fs;
    vec3 qfs = vec3(abs(qf.x), qf.yz);
    // nose: bridge, tip and wings, minus the nostrils
    float nose = sdRoundCone(qf, vec3(0.0, -0.1, 0.83), vec3(0.0, -0.43, 0.95), 0.055 * fd, 0.09 * fd);
    nose = smin(nose, length(qfs - vec3(0.088, -0.5, 0.885)) - 0.066 * fd, 0.05);
    d = smin(d, nose * fs, 0.07);
    d = smax(d, -(length(qfs - vec3(0.044, -0.545, 0.93)) - 0.026 * fd) * fs, 0.015);
    // lips and the mouth line
    float lips = sdEllipsoid(qf - vec3(0.0, -0.685, 0.875), vec3(0.16, 0.055, 0.065) * fd);
    lips = min(lips, sdEllipsoid(qf - vec3(0.0, -0.8, 0.85), vec3(0.13, 0.055, 0.06) * fd));
    d = smin(d, lips * fs, 0.045);
    d = smax(d, -sdEllipsoid(qf - vec3(0.0, -0.74, 0.92), vec3(0.14, 0.006 + 0.06 * uP1.x, 0.085) * fd) * fs, 0.012);
  }
  if (fd > 0.05) {
    // on the side of the skull, wherever the ear sits (lower down early on)
    float ey = -0.24 - uP0.z;
    float ek = (ey - 0.1) / 0.92;
    float ex = 0.88 * sqrt(max(0.04, 1.0 - ek * ek - 0.0016)) - 0.03;
    vec3 qe = qs - vec3(ex, ey, -0.12);
    qe.yz = mat2(0.94, -0.34, 0.34, 0.94) * qe.yz;
    float ear = sdEllipsoid(qe, vec3(0.085, 0.19, 0.13) * fd);
    ear = smax(ear, -sdEllipsoid(qe - vec3(0.07, -0.01, 0.01), vec3(0.06, 0.12, 0.08) * fd), 0.03);
    d = smin(d, ear, 0.04);
  }
  return d;
}

float sdHead(vec3 p) {
  vec3 q = uHeadM * (p - uHead.xyz) / uHead.w;
  return sdHeadLocal(q) * uHead.w;
}

float sdTorso(vec3 p0) {
  // a trunk is wider than it is deep: squeeze the side-to-side coordinate for the spine and belly shapes
  // (that only shrinks distances, so the field stays a safe bound)
  vec3 p = p0 - uLat.xyz * dot(p0 - uSp[3].xyz, uLat.xyz) * (1.0 - 1.0 / uLat.w);
  float d = sdRoundCone(p, uSp[2].xyz, uSp[3].xyz, uSp[2].w, uSp[3].w);
  d = smin(d, sdRoundCone(p, uSp[3].xyz, uSp[4].xyz, uSp[3].w, uSp[4].w), 0.05);
  d = smin(d, sdRoundCone(p, uSp[4].xyz, uSp[5].xyz, uSp[4].w, uSp[5].w), 0.05);
  d = smin(d, sdRoundCone(p, uSp[5].xyz, uSp[6].xyz, uSp[5].w, uSp[6].w), 0.05);
  d = smin(d, sdRoundCone(p, uSp[6].xyz, uSp[7].xyz, uSp[6].w, uSp[7].w), 0.06);
  if (uP1.w > 0.5) {
    d = smin(d, sdRoundCone(p, uSp[1].xyz, uSp[2].xyz, uSp[1].w, uSp[2].w), 0.04);
    d = smin(d, sdRoundCone(p, uSp[0].xyz, uSp[1].xyz, uSp[0].w, uSp[1].w), 0.03);
  }
  // the belly bulges forward, not sideways: unsqueezed
  d = smin(d, length(p0 - uBelly.xyz) - uBelly.w, 0.16);
  d = smin(d, length(p0 - uButt[0].xyz) - uButt[0].w, 0.06);
  d = smin(d, length(p0 - uButt[1].xyz) - uButt[1].w, 0.06);
  // the cleft between the buttocks (fetal period only)
  if (uLat.w > 1.04 && d < 0.05) {
    vec3 bm = (uButt[0].xyz + uButt[1].xyz) * 0.5;
    vec3 back0 = normalize(cross(uSp[3].xyz - uSp[2].xyz, uLat.xyz));
    float cleft = sdCapsule(p0, bm + back0 * uButt[0].w * 0.6, uSp[2].xyz + back0 * uSp[2].w * 0.9, uButt[0].w * 0.12);
    d = smax(d, -cleft, uSp[4].w * 0.12);
  }
  if (uHeart.w > 0.0) d = smin(d, length(p - uHeart.xyz) - uHeart.w, 0.05);
  if (uLiver.w > 0.0) d = smin(d, length(p - uLiver.xyz) - uLiver.w, 0.06);
  if (uArch[0].w > 0.0) {
    for (int i = ZERO; i < 3; i++) d = smin(d, length(p - uArch[i].xyz) - uArch[i].w, 0.04);
  }
  if (uHern.w > 0.0) d = smin(d, length(p - uHern.xyz) - uHern.w, 0.03);
  return d;
}

float sdHand(vec3 q, int h) {
  vec4 s = uEndS[h];
  float d = sdEllipsoid(q - vec3(0.0, 0.28, 0.0), vec3(0.22, 0.29, 0.085) * vec3(1.0, 1.0, s.w));
  // early on the hand is a flat plate: the webbing fills the space between the digit rays
  if (s.y > 0.01) d = smin(d, sdEllipsoid(q - vec3(0.0, 0.5, 0.0), vec3(0.24, 0.34, 0.06) * vec3(1.0, mix(0.6, 1.0, s.z), 1.0)), 0.12);
  if (s.z > 0.02 && d < 0.45) {
    int o = h * 15;
    float f = 1e5;
    for (int i = ZERO; i < 5; i++) {
      vec4 a = uFg[o + i * 3], b = uFg[o + i * 3 + 1], c = uFg[o + i * 3 + 2];
      f = min(f, sdRoundCone(q, a.xyz, b.xyz, a.w, b.w));
      f = min(f, sdRoundCone(q, b.xyz, c.xyz, b.w, c.w));
    }
    d = smin(d, f, mix(0.035, 0.14, s.y));
  }
  return d;
}

float sdFoot(vec3 q, vec4 s) {
  float g = s.w;
  float d = sdEllipsoid(q - vec3(0.0, 0.47, -0.09), vec3(0.17 * g, 0.47, 0.12 * g));
  d = smin(d, sdEllipsoid(q - vec3(0.0, 0.3, -0.03), vec3(0.14, 0.26, 0.13) * g), 0.1);
  d = smin(d, length(q - vec3(0.0, 0.04, -0.12)) - 0.14 * g, 0.12);
  if (s.z > 0.02) {
    vec3 t = q - vec3(0.0, 0.0, -0.11);
    float z = s.z;
    float toes = length(t - vec3(0.1, 0.9 * z + 0.4 * (1.0 - z), 0.0)) - 0.07;
    toes = min(toes, length(t - vec3(0.02, 0.93 * z + 0.4 * (1.0 - z), 0.0)) - 0.05);
    toes = min(toes, length(t - vec3(-0.045, 0.9 * z + 0.4 * (1.0 - z), 0.0)) - 0.046);
    toes = min(toes, length(t - vec3(-0.1, 0.85 * z + 0.4 * (1.0 - z), 0.0)) - 0.042);
    toes = min(toes, length(t - vec3(-0.145, 0.78 * z + 0.4 * (1.0 - z), 0.0)) - 0.037);
    d = smin(d, toes, mix(0.035, 0.12, s.y));
  }
  return d;
}

float sdLimb(vec3 p, int i) {
  vec4 a = uLimbA[i], b = uLimbB[i], c = uLimbC[i];
  float d = sdRoundCone(p, a.xyz, b.xyz, a.w, b.w);
  if (c.w > 0.0) {
    d = smin(d, sdRoundCone(p, b.xyz, c.xyz, b.w, c.w), 0.025);
    vec4 s = uEndS[i];
    if (s.x > 0.0) {
      vec3 q = uEndM[i] * (p - c.xyz) / s.x;
      float e = (i < 2 ? sdHand(q, i) : sdFoot(q, s)) * s.x;
      d = smin(d, e, 0.35 * c.w);
    }
  }
  return d;
}

float mapFetus(vec3 p) {
  // well outside the bounding sphere, its distance is a safe step. Only well outside: it underestimates,
  // and soft shadows would read a small value near the sphere as an occluder.
  float d = length(p - uFB[0].xyz) - uFB[0].w;
  if (d < 0.25) {
    // the head has the most detail; well away from it, its bounding sphere is enough
    float hb = length(p - uHead.xyz) - uHead.w * 1.42;
    d = smin(sdTorso(p), hb > 0.2 ? hb : sdHead(p), uNeckK);
    for (int i = ZERO; i < 4; i++) {
      vec4 B = uFB[i + 1];
      if (B.w > 0.0 && length(p - B.xyz) - B.w < d + 0.03) {
        float l = sdLimb(p, i);
        // limbs melt into the body at the shoulder and hip, but only touch it everywhere else
        float rr = length(p - uLimbA[i].xyz) / (uLimbA[i].w * 1.4);
        d = smin(d, l, mix(0.045, 0.018, smoothstep(0.6, 1.2, rr)));
      }
    }
  }
  return d;
}

// Bones, for the 2D scan: skull, spine, ribs and long bones. uBone.x is how ossified the skeleton is (0..1).
uniform vec4 uBone;
float mapBone(vec3 p) {
  vec3 q = uHeadM * (p - uHead.xyz) / uHead.w;
  float skull = abs(sdEllipsoid(q - vec3(0.0, 0.1, -0.08), vec3(0.84, 0.88, 0.96))) - 0.035;
  skull = max(skull, -(q.y + 0.45 - 0.3 * q.z)); // open at the face
  float jaw = abs(sdEllipsoid(q - vec3(0.0, -0.83, 0.34), vec3(0.36, 0.27, 0.38))) - 0.03;
  jaw = max(jaw, max(q.y + 0.66, 0.12 - q.z)); // only the front, lower arc: the mandible
  float nasal = sdCapsule(q, vec3(0.0, -0.1, 0.82), vec3(0.0, -0.33, 0.9), 0.022);
  float d = min(min(skull, jaw), nasal) * uHead.w;
  // vertebrae: two rows of dots along the back
  for (int i = ZERO + 2; i < 7; i++) {
    vec3 a = uSp[i].xyz, b = uSp[i + 1].xyz;
    vec3 dir = normalize(b - a);
    vec3 back = normalize(cross(dir, vec3(1.0, 0.0, 0.0)));
    for (int j = ZERO; j < 2; j++) {
      vec3 c = mix(a, b, (float(j) + 0.5) / 2.0) + back * uSp[i].w * 0.62;
      d = min(d, length(p - c) - uSp[i].w * 0.1);
    }
  }
  // ribs as rings around the chest
  for (int k = ZERO; k < 4; k++) {
    vec3 c = mix(uSp[4].xyz, uSp[6].xyz, 0.2 + float(k) * 0.24);
    vec3 dir = normalize(uSp[6].xyz - uSp[4].xyz);
    vec3 v = p - c;
    float h = dot(v, dir);
    float rr = length(v - dir * h) - uSp[5].w * 0.86;
    d = min(d, length(vec2(rr, h)) - uSp[5].w * 0.045);
  }
  for (int i = ZERO; i < 4; i++) {
    if (uLimbC[i].w > 0.0) {
      d = min(d, sdCapsule(p, uLimbA[i].xyz, uLimbB[i].xyz, uLimbA[i].w * 0.26));
      d = min(d, sdCapsule(p, uLimbB[i].xyz, uLimbC[i].xyz, uLimbB[i].w * 0.26));
    }
  }
  return d;
}

// Surface colour. skin translucency drives how much of the inside (vessels, heart, liver, dark eyes) shows through.
vec3 fetusAlbedo(vec3 p, out float lipMask) {
  float st = uP2.x;
  vec3 opaque = vec3(0.9, 0.56, 0.45);
  vec3 thin = vec3(0.88, 0.36, 0.32);
  vec3 col = mix(opaque, thin, st);
  col *= 0.95 + 0.1 * fbm3(p * 22.0);
  // faint vessels under thin skin, only in patches so they don't read as contour lines
  float vmask = smoothstep(0.5, 0.75, noise3(p * 7.0 + 11.0));
  col = mix(col, vec3(0.7, 0.18, 0.22), clamp(veins(p * 30.0) * 0.16 * st * vmask, 0.0, 0.3));

  if (uHeart.w > 0.0) {
    float h = smoothstep(uHeart.w * 1.25, uHeart.w * 0.55, length(p - uHeart.xyz));
    col = mix(col, vec3(0.6, 0.05, 0.08), h * 0.85);
  }
  if (uLiver.w > 0.0) {
    float l = smoothstep(uLiver.w * 1.2, uLiver.w * 0.5, length(p - uLiver.xyz));
    col = mix(col, vec3(0.42, 0.07, 0.1), l * 0.8);
  }

  vec3 q = uHeadM * (p - uHead.xyz) / uHead.w;
  vec3 qs = vec3(abs(q.x), q.yz);
  vec3 E = eyeCentre();
  float eyeD = length(qs - E);
  float pig = (1.0 - smoothstep(0.07, 0.14, eyeD)) * uP2.y;
  col = mix(col, vec3(0.08, 0.04, 0.05), pig);
  // open eyes: a dark almond between the lids
  float open = (1.0 - smoothstep(0.06, 0.1, length((qs - E - vec3(0.0, 0.015, 0.0)) * vec3(1.0, 3.2 - 1.6 * uP0.w, 1.0)))) * smoothstep(0.0, 0.4, uP0.w);
  col = mix(col, vec3(0.05, 0.03, 0.04), open);
  lipMask = (1.0 - smoothstep(0.08, 0.17, length((q - vec3(0.0, -0.745, 0.88)) * vec3(0.8, 1.6, 1.0)))) * uP0.x;
  col = mix(col, vec3(0.88, 0.38, 0.4), lipMask * 0.55);
  float cheek = (1.0 - smoothstep(0.05, 0.22, length(qs - vec3(0.34, -0.55, 0.66)))) * uP0.x;
  col = mix(col, vec3(0.98, 0.5, 0.48), cheek * 0.3);
  if (uP2.w > 0.0) {
    float scalp = smoothstep(0.05, 0.45, q.y - 0.35 * q.z);
    float streak = 0.6 + 0.4 * noise3(vec3(q.x * 30.0, q.y * 6.0, q.z * 30.0));
    col = mix(col, vec3(0.32, 0.2, 0.16), scalp * uP2.w * streak);
  }
  if (uP2.z > 0.0) {
    float v = smoothstep(0.62, 0.78, fbm3(p * 14.0 + 3.0));
    col = mix(col, vec3(0.97, 0.94, 0.86), v * uP2.z);
  }
  return col;
}
