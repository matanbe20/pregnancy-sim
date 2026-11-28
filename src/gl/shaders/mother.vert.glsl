// The mother mesh (modelled at about week 32). The bump is squashed toward a flat belly or pushed further out
// so it matches the uterus of the week. Everything here is in the model's own units, y up. She stands turned
// a little to her left, so the bump is measured along her own facing direction, not the model's z axis.
varying vec3 vPos;
varying vec3 vN;
varying vec2 vUv;

uniform float uBump;   // bump depth relative to the model's own: 0 flat, 1 as modelled, >1 bigger
uniform vec2 uFace;    // her facing direction in the xz plane (sin, cos of the turn)
uniform vec2 uFlat;    // the front of a flat belly, along her facing: v = uFlat.x + uFlat.y * y
uniform vec4 uFoot;    // the bump's footprint: centre y, half height, centre across, half width

void main() {
  vec3 p = position;
  vec3 n = normal;
  vec3 D = vec3(uFace.x, 0.0, uFace.y);
  vec3 R = vec3(uFace.y, 0.0, -uFace.x);
  float u = dot(p, R);
  float v = dot(p, D);
  float vf = uFlat.x + uFlat.y * p.y;
  // squares by multiplying: pow() of a negative number is undefined in GLSL
  vec2 f = vec2((p.y - uFoot.x) / uFoot.y, (u - uFoot.z) / uFoot.w);
  float mask = 1.0 - smoothstep(0.55, 1.0, dot(f, f));
  if (v > vf && mask > 0.0) {
    float s = mix(1.0, uBump, mask);
    float dv = v - vf;
    p += D * dv * (s - 1.0);
    // the normals of a surface squashed along D, eased in from the flat line so there's no shading seam there
    float sn = max(mix(1.0, s, smoothstep(0.0, 0.03, dv)), 0.08);
    n += D * dot(n, D) * (1.0 / sn - 1.0);
    n = normalize(n);
  }
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vPos = wp.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
