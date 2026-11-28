// The baby mesh (and the uterus shell in the belly view): world position and normal for the fragment shader.
varying vec3 vPos;
varying vec3 vN;
varying vec2 vUv;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
