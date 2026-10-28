// The gestational sac: wall, placenta, umbilical cord and yolk sac (shared by the womb and the 2D scan).

uniform vec4 uWall;       // sac centre, radius
uniform vec3 uWallR;      // ellipsoid proportions
uniform vec4 uPlac;       // placenta centre, radius
uniform vec3 uPlacN;      // placenta normal, pointing into the sac
uniform vec4 uCordA[4];
uniform vec4 uCordB[4];
uniform vec4 uCordC[4];
uniform vec4 uCordBound;  // bounding sphere; w < 0 = no cord
uniform vec4 uCordS[4];   // a bounding sphere per segment
uniform float uCordR;
uniform vec4 uYolk;
uniform vec4 uYolkDuct;
uniform vec4 uAmnion;     // amniotic membrane (early weeks)
uniform vec4 uZona;       // zona pellucida (egg / blastocyst)

float sdCord(vec3 p, out float s) {
  float best = 1e5;
  s = 0.0;
  for (int i = ZERO; i < 4; i++) {
    // the cubic solve is the expensive part: only for segments that could be the nearest
    float sb = length(p - uCordS[i].xyz) - uCordS[i].w;
    if (sb < best) {
      vec2 b = sdBezier(p, uCordA[i].xyz, uCordB[i].xyz, uCordC[i].xyz);
      if (b.x < best) { best = b.x; s = (float(i) + b.y) * 0.25; }
    }
  }
  return best - uCordR * (1.0 + 0.12 * smoothstep(0.85, 1.0, s));
}

// direction of the cord at a point (for the spiral of the vessels)
vec3 cordTangent(vec3 p) {
  float best = 1e5;
  vec3 tan = vec3(0.0, 1.0, 0.0);
  for (int i = ZERO; i < 4; i++) {
    vec2 b = sdBezier(p, uCordA[i].xyz, uCordB[i].xyz, uCordC[i].xyz);
    if (b.x < best) {
      best = b.x;
      tan = 2.0 * (1.0 - b.y) * (uCordB[i].xyz - uCordA[i].xyz) + 2.0 * b.y * (uCordC[i].xyz - uCordB[i].xyz);
    }
  }
  return normalize(tan);
}

mat3 basisFrom(vec3 n) {
  vec3 t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  return mat3(t, cross(n, t), n);
}

float sdPlac(vec3 p) {
  vec3 v = (p - uPlac.xyz) * basisFrom(uPlacN);
  float d = sdEllipsoid(v, vec3(uPlac.w, uPlac.w, uPlac.w * 0.22));
  if (d < uPlac.w * 0.1) d -= uPlac.w * 0.035 * (noise3(p / uPlac.w * 5.0) - 0.5);
  return d;
}

float sdYolk(vec3 p) {
  float d = length(p - uYolk.xyz) - uYolk.w;
  // the stalk droops in a gentle curve instead of a straight rod
  vec3 m = mix(uYolk.xyz, uYolkDuct.xyz, 0.5) + vec3(0.0, -0.25, 0.0) * length(uYolkDuct.xyz - uYolk.xyz);
  return min(d, sdBezier(p, uYolk.xyz, m, uYolkDuct.xyz).x - uYolk.w * 0.045);
}

