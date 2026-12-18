"use client";

// The shop and its street, built in Blender from downloaded models (scripts/blender/build_shop.py) with the light
// worked out there by Cycles (bake_shop.py), loaded from public/story/shop.glb. Here it gets:
//   - its baked light (bakedLight.ts), from the light maps and the models' vertex colours;
//   - the two painted boards: the signboard over the shutters and the services list inside;
//   - a dashboard on each monitor;
//   - the things that move: the shutters roll up as the visitor scrolls in, the fan turns, and the clock shows the
//     visitor's real time.
// Objects are found by the names given in Blender (Shutter_Left, Signboard_Face, ceiling_fan_blades, ...).
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useScroll, useTexture } from "@react-three/drei";
import {
  Box3,
  Matrix4,
  Plane,
  Quaternion,
  Raycaster,
  SRGBColorSpace,
  Vector3,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
} from "three";
import lightmaps from "@/public/story/lightmaps.json";
import { applyBakedLight } from "./bakedLight";
import { SCREEN, SCREEN_FONTS, SERVICES, SERVICES_FONTS, SIGN, SIGN_FONTS, drawScreen, drawServices, drawSign } from "./drawings";
import { stopAt } from "./storyPath";
import { useCanvasTexture } from "./useCanvasTexture";

const SHOP = "/story/shop.glb";
// The shop's shapes are Draco-compressed; the decoder (from three's examples) is served from public/draco/
const DRACO = "/draco/";

// lightmaps.json: for each group, its picture (light maps) and how bright its stored light is meant to be
type Group = { file?: string; intensity: number };
const GROUPS: Record<string, Group> = lightmaps.groups;
const MAP_FILES: Record<string, string> = Object.fromEntries(
  Object.entries(GROUPS).flatMap(([name, group]) => (group.file ? [[name, group.file]] : [])),
);

// Blender wrote each object's group ("room", "vertex", ...) and which UV set its light map uses onto the object;
// a model made of several parts keeps it on the object above the parts
function bakedInfo(o: Object3D): { lightmap: string; lightmap_uv?: number } | null {
  for (let p: Object3D | null = o; p; p = p.parent) {
    if (typeof p.userData.lightmap === "string") return p.userData as { lightmap: string; lightmap_uv?: number };
  }
  return null;
}

function firstMesh(o: Object3D | undefined): Mesh | null {
  let found: Mesh | null = null;
  o?.traverse((c) => {
    if (!found && (c as Mesh).isMesh) found = c as Mesh;
  });
  return found;
}

function materialsOf(o: Object3D): MeshStandardMaterial[] {
  const list: MeshStandardMaterial[] = [];
  o.traverse((c) => {
    const m = (c as Mesh).material;
    if (m) list.push(...((Array.isArray(m) ? m : [m]) as MeshStandardMaterial[]));
  });
  return list;
}

// Turns `node` about a line through `point` along `axis` (both in world space): returns a function that sets the
// angle. Used for the fan's blades and the clock's hands, whose own centres aren't where they turn.
function turner(node: Object3D, point: Vector3, axis: Vector3) {
  const toParent = node.parent!.matrixWorld.clone().invert();
  const p = point.clone().applyMatrix4(toParent);
  const a = axis.clone().transformDirection(toParent);
  node.updateMatrix();
  const rest = node.matrix.clone();
  const there = new Matrix4().makeTranslation(p.x, p.y, p.z);
  const back = new Matrix4().makeTranslation(-p.x, -p.y, -p.z);
  const spin = new Matrix4();
  node.matrixAutoUpdate = false; // its matrix is set here every frame
  return (angle: number) => {
    spin.makeRotationAxis(a, angle);
    node.matrix.copy(there).multiply(spin).multiply(back).multiply(rest);
    node.matrixWorldNeedsUpdate = true;
  };
}

// Everything that's worked out once, when the shop has loaded
function prepare(scene: Object3D, maps: Record<string, Texture>) {
  scene.updateMatrixWorld(true);

  // 1. Baked light. Light-map pictures follow glTF's convention (not flipped) and are stored as sRGB.
  for (const map of Object.values(maps)) {
    map.flipY = false;
    map.colorSpace = SRGBColorSpace;
    map.channel = 1;
    map.needsUpdate = true;
  }
  const mapFor = new Map<string, Texture>();
  const lightMap = (group: string, channel: number) => {
    const key = `${group}:${channel}`;
    if (!mapFor.has(key)) {
      const map = channel === 1 ? maps[group] : maps[group].clone();
      map.channel = channel; // which UV set: 1 is the second (the first is the textures')
      mapFor.set(key, map);
    }
    return mapFor.get(key)!;
  };
  const bakedCopies = new Map<string, Material>();
  scene.traverse((o) => {
    const mesh = o as Mesh;
    const info = bakedInfo(mesh);
    if (!mesh.isMesh || !info || mesh.userData.baked) return;
    const group = GROUPS[info.lightmap];
    if (!group) return;
    const vertex = !group.file;
    if (vertex && !mesh.geometry.getAttribute("color")) return;
    const channel = info.lightmap_uv ?? 1;
    const bake = (m: Material) => {
      const key = `${m.uuid}:${info.lightmap}:${channel}`;
      if (!bakedCopies.has(key)) {
        bakedCopies.set(
          key,
          applyBakedLight(
            m,
            vertex
              ? { kind: "vertex", intensity: group.intensity }
              : { kind: "map", map: lightMap(info.lightmap, channel), intensity: group.intensity },
          ),
        );
      }
      return bakedCopies.get(key)!;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(bake) : bake(mesh.material);
    mesh.userData.baked = true;
  });

  // 2. The shutters slide up into their housing; anything above the housing's bottom edge is cut away (a
  // clipping plane keeps only what's below it), so the curtain seems to wind up inside.
  const housing = scene.getObjectByName("Shutter_Housing");
  const shutters = ["Shutter_Left", "Shutter_Right"].flatMap((n) => scene.getObjectByName(n) ?? []);
  const shutterBox = new Box3();
  shutters.forEach((s) => shutterBox.expandByObject(s));
  const housingBottom = housing ? new Box3().setFromObject(housing).min.y : shutterBox.max.y;
  const clip = new Plane(new Vector3(0, -1, 0), housingBottom);
  shutters.forEach((s) => materialsOf(s).forEach((m) => (m.clippingPlanes = [clip])));
  const shutterRest = shutters.map((s) => s.position.y);
  const shutterTravel = shutterBox.max.y - shutterBox.min.y + 0.05;

  // 3. The fan's blades turn about the vertical line through their middle
  const blades = scene.getObjectByName("ceiling_fan_blades");
  const spinFan = blades ? turner(blades, new Box3().setFromObject(blades).getCenter(new Vector3()), new Vector3(0, 1, 0)) : null;

  // 4. The clock's hands turn about the clock's centre, along the line it faces. Each hand's starting angle
  // (clockwise from 12) is read from where it points in the model.
  const clockBody = scene.getObjectByName("wall_clock");
  const hands: { set: (angle: number) => void; start: number; which: "hours" | "minute" | "second" }[] = [];
  if (clockBody) {
    const centre = new Box3().setFromObject(clockBody).getCenter(new Vector3());
    const facing = clockBody.getWorldQuaternion(new Quaternion());
    const out = new Vector3(0, 0, 1).applyQuaternion(facing);
    const right = new Vector3(1, 0, 0).applyQuaternion(facing);
    const up = new Vector3(0, 1, 0).applyQuaternion(facing);
    for (const which of ["hours", "minute", "second"] as const) {
      const hand = scene.getObjectByName(`wall_clock_${which}_hand`);
      if (!hand) continue;
      const towards = new Box3().setFromObject(hand).getCenter(new Vector3()).sub(centre);
      hands.push({ set: turner(hand, centre, out), start: Math.atan2(towards.dot(right), towards.dot(up)), which });
    }
  }

  // 5. The two boards' faces (their UVs cover the front exactly: see bake_shop.py)
  const sign = firstMesh(scene.getObjectByName("Signboard_Face"));
  const services = firstMesh(scene.getObjectByName("ServicesBoard_Face"));

  // 6. Each monitor's screen: a ray from in front of the monitor, at screen height, finds the front of its panel;
  // the dashboard goes just in front of that. (The monitor model is one piece, with no separate screen.)
  const raycaster = new Raycaster();
  const screens = ["Monitor_Left", "Monitor_Right"].flatMap((name) => {
    const monitor = scene.getObjectByName(name);
    if (!monitor) return [];
    const box = new Box3().setFromObject(monitor);
    const turn = monitor.getWorldQuaternion(new Quaternion());
    const forward = new Vector3(0, 0, 1).applyQuaternion(turn);
    const width = (box.max.x - box.min.x) * 0.9;
    const height = (width * 9) / 16;
    const centre = box.getCenter(new Vector3());
    centre.y = box.max.y - 0.02 - height / 2;
    raycaster.set(centre.clone().addScaledVector(forward, 1), forward.clone().negate());
    const hit = raycaster.intersectObject(monitor, true)[0];
    if (!hit) return [];
    return [{ name, position: hit.point.addScaledVector(forward, 0.004), quaternion: turn, width, height }];
  });

  return { shutters, shutterRest, shutterTravel, spinFan, hands, sign, services, screens };
}

export default function ShopModel() {
  const { scene } = useGLTF(SHOP, DRACO);
  const maps = useTexture(MAP_FILES);
  const shop = useMemo(() => prepare(scene, maps), [scene, maps]);
  const scroll = useScroll();

  const signPicture = useCanvasTexture(SIGN.width, SIGN.height, drawSign, SIGN_FONTS);
  const servicesPicture = useCanvasTexture(SERVICES.width, SERVICES.height, drawServices, SERVICES_FONTS);
  const screenPicture = useCanvasTexture(SCREEN.width, SCREEN.height, drawScreen, SCREEN_FONTS);

  // Paint the boards: the drawing becomes the face's colour (and, for the signboard, its glow). Their UVs follow
  // glTF's convention, so the canvas pictures aren't flipped.
  const signMaterial = useMemo(() => {
    const paint = (mesh: Mesh | null, picture: Texture, glow: boolean) => {
      if (!mesh) return null;
      const m = mesh.material as MeshStandardMaterial;
      picture.flipY = false;
      m.map = picture;
      m.color.set("#ffffff");
      if (glow) {
        m.emissiveMap = picture;
        m.emissive.set("#ffffff");
        m.emissiveIntensity = 0; // switched on in useFrame
      }
      m.needsUpdate = true;
      return m;
    };
    paint(shop.services, servicesPicture, false);
    return paint(shop.sign, signPicture, true);
  }, [shop, signPicture, servicesPicture]);

  useFrame(({ clock }) => {
    // Shutters: rolled up over the first half of the scroll from the street (stop 0) to the shop front (stop 1)
    const open = scroll.range(0, stopAt(1) * 0.5);
    shop.shutters.forEach((s, i) => {
      s.position.y = shop.shutterRest[i] + open * shop.shutterTravel;
      s.visible = open < 0.999;
    });

    // The signboard switches on as the film opens: for the first 1.2 s two out-of-step waves switch it on and
    // off, like tube lights starting up, then it glows steadily
    const t = clock.elapsedTime;
    const flicker = t < 1.2 ? (Math.sin(t * 37) + Math.sin(t * 23) > 0.4 ? 1 : 0.1) : 1;
    if (signMaterial) signMaterial.emissiveIntensity = 0.9 * Math.min(1, t / 1.6) * flicker;

    // The fan: about two turns a second
    shop.spinFan?.(-t * Math.PI * 2 * 2.2);

    // The clock: the visitor's own time. Angles are clockwise from 12; turning clockwise, as seen from the
    // front, is turning backwards about the line the clock faces.
    const now = new Date();
    const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (now.getHours() % 12) + minutes / 60;
    const angle = { hours: hours / 12, minute: minutes / 60, second: seconds / 60 };
    for (const hand of shop.hands) hand.set(-(angle[hand.which] * Math.PI * 2 - hand.start));
  });

  return (
    <>
      <primitive object={scene} />
      {shop.screens.map((s) => (
        <mesh key={s.name} position={s.position} quaternion={s.quaternion}>
          <planeGeometry args={[s.width, s.height]} />
          {/* A screen makes its own light: not lit by the scene */}
          <meshBasicMaterial map={screenPicture} color="#e9e9e9" />
        </mesh>
      ))}
    </>
  );
}

// Start downloading the shop as soon as this file loads, before the scene asks for it
useGLTF.preload(SHOP, DRACO);
