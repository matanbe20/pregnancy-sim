// The mother mesh (modelled at about week 32). The bump is squashed toward a flat belly or pushed further out
// so it matches the uterus of the week. Everything here is in the model's own units: y up, belly toward +z.
varying vec3 vPos;
varying vec3 vN;
varying vec2 vUv;

uniform float uBump;   // bump depth relative to the model's own: 0 flat, 1 as modelled, >1 bigger
uniform vec2 uFlat;    // the front of a flat belly: z = uFlat.x + uFlat.y * y
uniform vec3 uFoot;    // the bump's footprint: centre y, half height, half width

void main() {
  vec3 p = position;
  vec3 n = normal;
  float zf = uFlat.x + uFlat.y * p.y;
  // squares by multiplying: pow() of a negative number is undefined in GLSL (it left her right side untouched)
  vec2 f = vec2((p.y - uFoot.x) / uFoot.y, p.x / uFoot.z);
  float r2 = dot(f, f);
  float mask = 1.0 - smoothstep(0.55, 1.0, r2);
  if (p.z > zf && mask > 0.0) {
    float s = mix(1.0, uBump, mask);
    float dz = p.z - zf;
    p.z = zf + dz * s;
    // the normals of a surface squashed along z, eased in from the flat line so there's no shading seam there
    float sn = mix(1.0, s, smoothstep(0.0, 0.03, dz));
    n = normalize(vec3(n.x, n.y, n.z / max(sn, 0.08)));
  }
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vPos = wp.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
