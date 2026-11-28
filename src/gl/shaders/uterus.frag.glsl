// The uterus in the belly view's x-ray window: the far wall (with the placenta) is drawn from inside, the near
// wall as a faint film over the baby that thickens toward the outline.
varying vec3 vPos;
varying vec3 vN;
varying vec2 vUv;

uniform vec3 uUterusC;
uniform vec3 uUterusR;
uniform mat3 uUterusM;    // world → uterus axes
uniform vec3 uPlacDir;    // placenta direction in uterus space
uniform float uNear;      // 1 for the near wall

void main() {
  vec3 q = uUterusM * (vPos - uUterusC);
  vec3 lp = q / uUterusR;
  vec3 rd = uUterusM * normalize(vPos - cameraPosition);
  vec3 col;
  float a = 1.0;
  if (uNear < 0.5) {
    float pl = smoothstep(0.55, 0.75, dot(normalize(lp), uPlacDir));
    col = mix(vec3(0.42, 0.09, 0.09), vec3(0.75, 0.25, 0.2), 0.5 + 0.5 * normalize(lp).y);
    col = mix(col, vec3(0.32, 0.05, 0.1) * (0.8 + 0.4 * fbm3(lp * 8.0)), pl);
  } else {
    vec3 un = normalize(q / (uUterusR * uUterusR));
    float ufre = pow(1.0 - abs(dot(un, rd)), 2.0);
    col = mix(vec3(0.85, 0.3, 0.3), vec3(0.55, 0.08, 0.12), clamp(veins(lp * 4.0) * 0.6, 0.0, 1.0));
    a = 0.1 + 0.5 * ufre;
  }
  gl_FragColor = vec4(toSRGB(aces(col * 1.05)), a);
}
