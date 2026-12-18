"use client";

// Live light, for what moves and so can't be baked: dad now, the car later. (The shop ignores it: its light is
// baked in, see bakedLight.ts.) three.js lights have no walls to stop them, so the sun would light dad as if he
// sat outdoors. Instead the lights follow the film: while the camera is inside (stops 1 to 4) the room's own
// light takes over: the two tube lights overhead and the desk lamp, with the sun dimmed to what comes in through
// the open front; outside, the morning sun and sky as in the bake.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useScroll } from "@react-three/drei";
import { Object3D, type DirectionalLight, type HemisphereLight, type PointLight, type SpotLight } from "three";
import { stopAt } from "./storyPath";

export default function LiveLights() {
  const scroll = useScroll();
  const sun = useRef<DirectionalLight>(null);
  const sky = useRef<HemisphereLight>(null);
  const tubes = useRef<(PointLight | null)[]>([]);
  const lamp = useRef<SpotLight>(null);
  // What the desk lamp points at (a spot light aims at an object, which has to be in the scene to count)
  const lampTarget = useMemo(() => {
    const t = new Object3D();
    t.position.set(-0.3, 0.8, -3.3);
    return t;
  }, []);

  useFrame(() => {
    // 0 outside, 1 inside: rises while flying in (stop 0 → 1), falls while going out (stop 4 → 5)
    const inside = scroll.range(0, stopAt(1)) - scroll.range(stopAt(4), stopAt(5) - stopAt(4));
    if (sun.current) sun.current.intensity = 2.4 - 2.1 * inside;
    if (sky.current) sky.current.intensity = 0.7 - 0.3 * inside;
    tubes.current.forEach((t) => t && (t.intensity = 2.2 * inside));
    if (lamp.current) lamp.current.intensity = 3 * inside;
  });

  return (
    <>
      {/* Sky light: pale blue from above, warm brown bouncing up from the ground */}
      <hemisphereLight ref={sky} args={["#dfe8f5", "#6b5a48", 0.7]} />
      {/* The low, warm morning sun from the front left, as in the bake */}
      <directionalLight ref={sun} position={[-12, 9, 14]} intensity={2.4} color="#ffe3c2" />
      {/* The tube lights (cool white), where they hang in the shop */}
      {[-1.6, 1.6].map((x, i) => (
        <pointLight
          key={x}
          ref={(l) => {
            tubes.current[i] = l;
          }}
          position={[x, 3.0, -1.8]}
          color="#eef4ff"
          intensity={0}
          distance={8}
          decay={1.5}
        />
      ))}
      {/* The desk lamp's warm pool of light on the keyboard and dad's hands */}
      <spotLight
        ref={lamp}
        position={[-0.95, 1.33, -3.5]}
        target={lampTarget}
        color="#ffd29a"
        intensity={0}
        angle={0.65}
        penumbra={0.6}
        distance={3}
        decay={1.5}
      />
      <primitive object={lampTarget} />
    </>
  );
}
