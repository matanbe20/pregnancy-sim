// The baby mesh, lit to match the ray-marched womb around it (natural colour or "HD live" ultrasound),
// or in the belly view's x-ray window. Two stages can be on screen at once while one dissolves into the next.
varying vec3 vPos;
varying vec3 vN;
varying vec2 vUv;

uniform sampler2D map;
uniform vec3 uLight;
uniform float uMode;      // 0 natural, 1 HD ultrasound
uniform float uScene;     // 0 the womb view, 1 inside the belly (x-ray)
uniform vec2 uFade;       // draw where lo <= fadeNoise() < hi
uniform float uTrans;     // how much light passes through (thin embryo skin is almost see-through)
uniform vec2 uRes;
uniform float uTime;

void main() {
  float fn = fadeNoise();
  if (fn < uFade.x || fn >= uFade.y) discard;

  vec3 alb = texture2D(map, vUv).rgb;
  vec3 n = normalize(vN);
  vec3 rd = normalize(vPos - cameraPosition);
  if (!gl_FrontFacing) n = -n;
  vec3 L = normalize(uLight);
  float ndl = dot(n, L);
  float wrap = clamp((ndl + 0.5) / 1.5, 0.0, 1.0);
  vec3 H = normalize(L - rd);
  float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
  float spec = pow(clamp(dot(n, H), 0.0, 1.0), 40.0) * (0.06 + 0.94 * pow(1.0 - clamp(dot(H, -rd), 0.0, 1.0), 5.0));
  // the texture carries its own soft occlusion; a little more under overhangs (normals facing down)
  float ao = 0.8 + 0.2 * n.y;
  float back = clamp(-ndl + 0.3, 0.0, 1.0);

  vec3 col;
  if (uScene > 0.5) {
    col = alb * (vec3(1.0, 0.85, 0.75) * wrap * 1.05 + vec3(0.42, 0.14, 0.12) * ao);
    col += alb * vec3(1.0, 0.32, 0.22) * uTrans * 0.5;
    col += vec3(0.9, 0.4, 0.3) * fre * 0.25;
    gl_FragColor = vec4(toSRGB(aces(col * 1.05)), 1.0);
    return;
  }

  float dist = length(vPos - cameraPosition);
  float fogAmt = 1.0 - exp(-dist * 0.12);
  vec2 vv = gl_FragCoord.xy / uRes - 0.5;
  if (uMode < 0.5) {
    vec3 key = vec3(1.0, 0.88, 0.78) * 1.15;
    vec3 amb = vec3(0.45, 0.15, 0.12);
    col = alb * (key * wrap + amb * ao);
    col += alb * vec3(1.0, 0.32, 0.22) * uTrans * (0.55 + 0.45 * back) * 0.8;
    col += vec3(0.95, 0.45, 0.3) * fre * 0.35 * ao;
    col += vec3(1.0, 0.92, 0.88) * spec * 0.32;
    col = mix(col, vec3(0.32, 0.07, 0.06), fogAmt * 0.45);
    col *= 1.0 - dot(vv, vv) * 0.9;
    gl_FragColor = vec4(toSRGB(aces(col * 1.05)), 1.0);
  } else {
    float I = (0.1 + 0.95 * wrap) * mix(0.35, 1.0, ao);
    I += uTrans * 0.55 * (0.5 + 0.5 * back) + spec * 0.45 + fre * 0.12;
    I *= mix(0.8, 1.05, dot(alb, vec3(0.33)) * 1.6);
    col = hdRamp(I);
    col = mix(col, vec3(0.0), fogAmt * 0.45);
    col *= 0.88 + 0.24 * hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 100.0);
    col *= 1.0 - dot(vv, vv) * 0.9;
    gl_FragColor = vec4(col, 1.0);
  }
}
