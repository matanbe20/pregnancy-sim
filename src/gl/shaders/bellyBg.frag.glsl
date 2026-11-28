// Backdrop of the belly view: a warm studio gradient with a soft halo.
varying vec2 vUv;
uniform mat4 uProjInv;
uniform mat4 uCamWorld;

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 vp = uProjInv * vec4(ndc, 1.0, 1.0);
  vec3 rd = normalize((uCamWorld * vec4(vp.xyz / vp.w, 0.0)).xyz);
  vec3 col = mix(vec3(0.93, 0.74, 0.7), vec3(1.0, 0.92, 0.88), smoothstep(-0.3, 0.6, rd.y));
  col += vec3(0.08, 0.05, 0.06) * exp(-dot(vUv - vec2(0.5, 0.55), vUv - vec2(0.5, 0.55)) * 6.0);
  col *= 1.0 - dot(vUv - 0.5, vUv - 0.5) * 0.35;
  gl_FragColor = vec4(toSRGB(aces(col * 1.05)), 1.0);
}
