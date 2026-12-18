"use client";

// Dad at his desk, headphones on, typing. For now a realistic sample man (by ar.jethin on Sketchfab), prepared by
// scripts/blender/prepare_dad.py into public/story/dad.glb with his animations ("Sit_Typing", "Stand_Idle"). The
// real dad (step 10) goes through the same script and replaces the file: nothing here changes.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF, useScroll } from "@react-three/drei";
import type { Group, Object3D } from "three";
import { stopAt, type Vec3 } from "./storyPath";

const DAD = "/story/dad.glb";
const DRACO = "/draco/";

// Where he sits. prepare_dad.py poses him with his wrists 0.445 m in front of his origin (on the floor under his
// hips). The keyboard is at x = -0.05, z = -3.32, so his origin goes 0.445 m behind it, on the shop floor
// (0.045 m up). He faces the desk (−z), so he's turned half round.
const AT: Vec3 = [-0.05, 0.045, -3.32 + 0.445];

export default function Dad() {
  const group = useRef<Group>(null);
  const { scene, animations } = useGLTF(DAD, DRACO);
  const { actions } = useAnimations(animations, group);
  const scroll = useScroll();

  // Once the film leaves the shop for the road, he's in his car instead (Car.tsx): only one dad on screen
  useFrame(() => {
    if (group.current) group.current.visible = scroll.offset <= (stopAt(4) + stopAt(5)) / 2 - 0.02;
  });

  // A bent skeleton can move a body outside the box three.js checks to decide whether it's on screen (the box
  // is worked out for the standing pose), so his meshes are always drawn
  useMemo(() => scene.traverse((o: Object3D) => (o.frustumCulled = false)), [scene]);

  useEffect(() => {
    const typing = actions.Sit_Typing;
    typing?.reset().play(); // it loops by itself
    return () => {
      typing?.stop();
    };
  }, [actions]);

  return (
    <group ref={group} position={AT} rotation={[0, Math.PI, 0]}>
      <primitive object={scene} />
    </group>
  );
}

useGLTF.preload(DAD, DRACO);
