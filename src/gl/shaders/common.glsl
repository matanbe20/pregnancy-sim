// Shared SDF helpers, noise and tone mapping.
#define PI 3.14159265359
// a loop start the compiler can't see through, so loops around SDF calls stay loops instead of being unrolled
uniform int uZero;
#define ZERO uZero

float dot2(vec2 v) { return dot(v, v); }
float dot2(vec3 v) { return dot(v, v); }

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// per-pixel threshold for dissolving one fetus model into another; every shader that draws a fetus uses the
// same one, so the outgoing and incoming models cover complementary pixels
float fadeNoise() {
  return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm3(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * noise3(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}

// thin dark lines that branch like capillaries
float veins(vec3 p) {
  float n = abs(noise3(p) * 2.0 - 1.0);
  float m = abs(noise3(p * 2.1 + 4.3) * 2.0 - 1.0);
  return (1.0 - smoothstep(0.0, 0.07, n)) + 0.6 * (1.0 - smoothstep(0.0, 0.05, m));
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float smax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
}

float sdEllipsoid(vec3 p, vec3 r) {
  r = max(r, vec3(1e-4));
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / k1;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

// iq's round cone between two points
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  if (a2 <= 1e-9) return length(p - (r1 > r2 ? a : b)) - max(r1, r2);
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  float x2 = dot2(pa * l2 - ba * y);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

// iq's exact distance to a quadratic bezier; returns (distance, t)
vec2 sdBezier(vec3 pos, vec3 A, vec3 B, vec3 C) {
  vec3 a = B - A;
  vec3 b = A - 2.0 * B + C;
  // nearly straight: the cubic solve loses precision, so measure to the line instead
  if (dot(b, b) < 0.002 * dot(a, a) + 1e-9) {
    vec3 pa = pos - A, ca = C - A;
    float h = clamp(dot(pa, ca) / dot(ca, ca), 0.0, 1.0);
    return vec2(length(pa - ca * h), h);
  }
  vec3 c = a * 2.0;
  vec3 d = A - pos;
  float kk = 1.0 / dot(b, b);
  float kx = kk * dot(a, b);
  float ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0;
  float kz = kk * dot(d, a);
  vec2 res;
  float p = ky - kx * kx;
  float p3 = p * p * p;
  float q = kx * (2.0 * kx * kx - 3.0 * ky) + kz;
  float h = q * q + 4.0 * p3;
  if (h >= 0.0) {
    h = sqrt(h);
    vec2 x = (vec2(h, -h) - q) / 2.0;
    vec2 uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
    float t = clamp(uv.x + uv.y - kx, 0.0, 1.0);
    res = vec2(dot2(d + (c + b * t) * t), t);
  } else {
    float z = sqrt(-p);
    float v = acos(clamp(q / (p * z * 2.0), -1.0, 1.0)) / 3.0;
    float m = cos(v);
    float n = sin(v) * 1.732050808;
    vec3 t = clamp(vec3(m + m, -n - m, n - m) * z - kx, 0.0, 1.0);
    float dis = dot2(d + (c + b * t.x) * t.x);
    res = vec2(dis, t.x);
    dis = dot2(d + (c + b * t.y) * t.y);
    if (dis < res.x) res = vec2(dis, t.y);
  }
  res.x = sqrt(res.x);
  return res;
}

// ray vs. axis-aligned ellipsoid centred at c with radii r; returns (tNear, tFar), tFar < 0 on a miss
vec2 iEllipsoid(vec3 ro, vec3 rd, vec3 c, vec3 r) {
  vec3 o = (ro - c) / r;
  vec3 d = rd / r;
  float a = dot(d, d);
  float b = dot(o, d);
  float cc = dot(o, o) - 1.0;
  float h = b * b - a * cc;
  if (h < 0.0) return vec2(-1.0, -1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h) / a;
}

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// the colour ramp of a warm "HD live" ultrasound render
vec3 hdRamp(float x) {
  x = clamp(x, 0.0, 1.4);
  vec3 c = mix(vec3(0.0), vec3(0.24, 0.07, 0.02), smoothstep(0.0, 0.18, x));
  c = mix(c, vec3(0.72, 0.34, 0.11), smoothstep(0.15, 0.5, x));
  c = mix(c, vec3(1.0, 0.72, 0.42), smoothstep(0.45, 0.9, x));
  c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(0.85, 1.35, x));
  return c;
}
