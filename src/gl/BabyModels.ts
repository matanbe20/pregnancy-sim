// The baby as textured meshes (generated with Meshy from reference images), one per stage. Each is normalised
// the way the ray-marched rig is: crown-rump length = 1, centred on the origin, facing +Z with the head up.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface BabyStage { week: number; file: string; navelK?: number }

/** Stages in pregnancy weeks; between two of them the meshes cross-fade. */
export const BABY_STAGES: BabyStage[] = [
  { week: 7, file: 'baby-w07.glb', navelK: 0.42 },
  { week: 9, file: 'baby-w09.glb' },
  { week: 12, file: 'baby-w12.glb' },
  { week: 16, file: 'baby-w16.glb' },
  { week: 20, file: 'baby-w20.glb' },
  { week: 24, file: 'baby-w24.glb' },
  { week: 32, file: 'baby-w32.glb' },
  { week: 38, file: 'baby-w38.glb' },
];

export interface Baby {
  week: number;
  geometry: THREE.BufferGeometry;
  map: THREE.Texture | null;
  /** crown-rump length in the file's own units */
  crlRaw: number;
  /** cord root on the belly and its outward direction, normalised space */
  navel: THREE.Vector3;
  navelDir: THREE.Vector3;
  /** rough radius of the curled body */
  extent: number;
}

let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<Baby>>();

export function modelUrl(file: string) {
  return `${import.meta.env.BASE_URL}models/${file}`;
}

export function loadGltf(file: string) {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader.loadAsync(modelUrl(file));
}

/** The first textured mesh of a glTF scene, with its node transform baked into the geometry. */
export function firstMesh(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  let found: THREE.Mesh | null = null;
  root.traverse(o => {
    if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
  });
  if (!found) throw new Error('no mesh');
  const mesh = found as THREE.Mesh;
  const geometry = mesh.geometry.clone();
  // quantised attributes (KHR_mesh_quantization) are fine to draw but awkward to edit; expand them
  for (const k of Object.keys(geometry.attributes)) {
    const a = geometry.getAttribute(k) as THREE.BufferAttribute;
    if (!(a.array instanceof Float32Array)) {
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
      geometry.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
    }
  }
  geometry.applyMatrix4(mesh.matrixWorld);
  const mat = mesh.material as THREE.MeshStandardMaterial;
  return { geometry, map: mat.map ?? null };
}

export function loadBaby(stage: BabyStage): Promise<Baby> {
  let p = cache.get(stage.file);
  if (!p) {
    p = loadGltf(stage.file).then(g => prepare(stage, g.scene));
    cache.set(stage.file, p);
  }
  return p;
}

function prepare(stage: BabyStage, root: THREE.Object3D): Baby {
  const { geometry, map } = firstMesh(root);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  // curled, the greatest length of head and trunk is the model's height (the limbs fold in front)
  const crlRaw = size.y;
  geometry.translate(-c.x, -c.y, -c.z);
  geometry.scale(1 / crlRaw, 1 / crlRaw, 1 / crlRaw);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();

  // the navel: on the belly, found from behind so folded arms and legs in front don't get in the way
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const rc = new THREE.Raycaster();
  const y = -0.5 + (stage.navelK ?? 0.38);
  rc.set(new THREE.Vector3(0, y, -5), new THREE.Vector3(0, 0, 1));
  const hits = rc.intersectObject(mesh);
  const navel = new THREE.Vector3(0, y, 0.2);
  // hits[0] enters the back, hits[1] leaves through the belly
  if (hits.length >= 2) navel.copy(hits[1].point);
  // the cord leaves forward and a little down, between the knees, rather than up past the hands to the face
  const navelDir = new THREE.Vector3(0, -0.45, 1).normalize();
  const bb = geometry.boundingBox!;
  const extent = bb.getSize(new THREE.Vector3()).length() * 0.45;
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  return { week: stage.week, geometry, map, crlRaw, navel, navelDir, extent };
}
