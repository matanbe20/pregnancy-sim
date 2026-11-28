// The mother mesh in a soft studio light (units: cm, y up, belly toward +z). The "x-ray" slider fades the skin
// in front of the uterus to show the uterus and the baby inside, drawn before her.
varying vec3 vPos;
varying vec3 vN;
varying vec2 vUv;

uniform sampler2D map;
uniform vec3 uKey;
uniform vec3 uUterusC;
uniform vec3 uUterusR;
uniform mat3 uUterusM;    // world → uterus axes
uniform float uXray;

void main() {
  vec3 alb = texture2D(map, vUv).rgb;
  vec3 n = normalize(vN);
  vec3 rd = normalize(vPos - cameraPosition);
  vec3 L = normalize(uKey);
  float ndl = dot(n, L);
  float wrap = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);
  vec3 fillD = normalize(vec3(-0.8, 0.25, 0.5));
  vec3 rimD = normalize(vec3(-0.4, 0.5, -1.0));
  float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
  vec3 sky = mix(vec3(0.5, 0.38, 0.38), vec3(0.85, 0.78, 0.85), n.y * 0.5 + 0.5);
  vec3 col = alb * (vec3(1.0, 0.92, 0.84) * 1.15 * wrap + sky * 0.45 + vec3(0.6, 0.5, 0.7) * 0.22 * max(dot(n, fillD), 0.0));
  // warm subsurface at the light terminator
  col += alb * vec3(0.5, 0.12, 0.06) * (1.0 - abs(ndl)) * 0.35;
  col += vec3(1.0, 0.85, 0.8) * fre * max(dot(n, rimD), 0.0) * 0.4;
  vec3 H = normalize(L - rd);
  col += vec3(1.0, 0.95, 0.9) * pow(clamp(dot(n, H), 0.0, 1.0), 24.0) * 0.1;

  // x-ray: the skin over the uterus turns see-through, with soft edges at the uterus outline
  float a = 1.0;
  if (uXray > 0.001) {
    float t = length(vPos - cameraPosition);
    vec3 ro = uUterusM * (cameraPosition - uUterusC);
    vec3 rl = uUterusM * rd;
    vec2 ut = iEllipsoid(ro, rl, vec3(0.0), uUterusR);
    if (ut.y > t) {
      vec3 pu = ro + rl * max(ut.x, t);
      vec3 un = normalize(pu / (uUterusR * uUterusR));
      float ufre = pow(1.0 - abs(dot(un, rl)), 2.0);
      float skinA = mix(1.0, 0.12 + 0.6 * fre, uXray);
      a = mix(1.0, skinA, smoothstep(0.0, 0.25, 1.0 - ufre * 0.9));
    }
  }
  gl_FragColor = vec4(toSRGB(aces(col * 1.05)), a);
}
