"use client";

// The road past the shops, where dad drives: coconut palms on both sides and street lights on the near side.
// The palm is public/story/roadside.glb (made by scripts/blender/prepare_roadside.py); the street lights are plain
// shapes made here, like the one by the shop: a grey pole, an arm over the road and a flat LED head.
// Each kind of shape is drawn once for all its copies (an InstancedMesh), which keeps dozens of trees cheap.
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  type BufferGeometry,
  type Material,
  type Mesh,
} from "three";

const ROADSIDE = "/story/roadside.glb";
const DRACO = "/draco/";

// The same "random" layout on every visit: a small seeded number generator (mulberry32)
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Where the palms stand. The road runs along x (z 6.5 to 13.5); the shops line its near side up to x = 18.5,
// so palms start after them there. None too close to the camera at the "Air, rail or road" stop (34, 3, 15).
function palmSpots() {
  const random = seeded(11);
  const spots: Matrix4[] = [];
  const place = (x: number, z: number) => {
    const o = new Object3D();
    o.position.set(x, 0, z);
    o.rotation.y = random() * Math.PI * 2;
    o.scale.setScalar(0.8 + random() * 0.35);
    o.updateMatrix();
    spots.push(o.matrix.clone());
  };
  for (let x = 22; x < 74; x += 6 + random() * 4) place(x, 5.0 - random() * 1.2); // near side
  for (let x = -24; x < 74; x += 7 + random() * 5) {
    if (x > 29 && x < 39) continue;
    place(x, 15.5 + random() * 2.5); // far side
  }
  return spots;
}

// The street lights: every 18 m on the near side, past the shops
const LIGHT_XS = [24, 42, 60];
const POLE = 7.5;

// Copies of one mesh at many places: its shape (with its own place in the model folded in) and material, drawn
// once per frame for all of them
function instanced(geometry: BufferGeometry, material: Material, spots: Matrix4[]) {
  const mesh = new InstancedMesh(geometry, material, spots.length);
  spots.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere(); // around all the copies, so they're culled together, correctly
  return mesh;
}

export default function Roadside() {
  const { scene } = useGLTF(ROADSIDE, DRACO);

  const palms = useMemo(() => {
    const spots = palmSpots();
    scene.updateMatrixWorld(true);
    const meshes: InstancedMesh[] = [];
    scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const geometry = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const material = (m.material as MeshStandardMaterial).clone();
      // Fronds are flat cards with see-through edges: cut them out sharply (no blending, so no sorting problems
      // between overlapping fronds) and show both faces
      material.transparent = false;
      material.alphaTest = 0.5;
      material.side = DoubleSide;
      meshes.push(instanced(geometry, material, spots));
    });
    return meshes;
  }, [scene]);

  const lights = useMemo(() => {
    const grey = new MeshStandardMaterial({ color: "#9a9a96", roughness: 0.6, metalness: 0.4 });
    const led = new MeshStandardMaterial({ color: "#2b2b2b", emissive: "#fff3dc", emissiveIntensity: 0.15 });
    const at = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
    const pole = new CylinderGeometry(0.06, 0.09, POLE, 10).translate(0, POLE / 2, 0);
    const arm = new BoxGeometry(0.08, 0.08, 1.8).translate(0, 0, 0.9); // over the road (+z)
    const head = new BoxGeometry(0.28, 0.08, 0.6);
    return [
      instanced(pole, grey, LIGHT_XS.map((x) => at(x, 0, 5.6))),
      instanced(arm, grey, LIGHT_XS.map((x) => at(x, POLE - 0.15, 5.6))),
      instanced(head, led, LIGHT_XS.map((x) => at(x, POLE - 0.22, 7.3))),
    ];
  }, []);

  return (
    <>
      {[...palms, ...lights].map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}

useGLTF.preload(ROADSIDE, DRACO);
