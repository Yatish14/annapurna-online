"use client";

// Dad's white Kia Carens (a 6-speed manual), with dad driving it. The car is public/story/car.glb, prepared by
// scripts/blender/prepare_car.py; its measurements (wheels, steering wheel, gear stick) are in car.json. Dad is a
// second copy of dad.glb playing "Sit_Driving", a 6-second loop made by prepare_dad.py: hands on the wheel, and
// twice a loop a gear change with the clutch. drive.json holds that loop's timing, so the steering wheel and the
// gear stick here move exactly with his hands.
// The scroll drives the car down the road (carX in storyPath.ts); the wheels turn by the distance covered.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF, useScroll } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CanvasTexture, MathUtils, Quaternion, Vector3, type Group, type Object3D } from "three";
import carInfo from "@/public/story/car.json";
import drive from "@/public/story/drive.json";
import { CAR_LANE_Z, carX, stopAt } from "./storyPath";

const CAR = "/story/car.glb";
const DAD = "/story/dad.glb";
const DRACO = "/draco/";

const STEER_AXIS = new Vector3(...carInfo.steering.axis).normalize();
const FORWARD_AXIS = new Vector3(0, 0, 1); // the gear stick tilts forwards about the car's left-right line
const SIDE_AXIS = new Vector3(1, 0, 0);

// The gear stick's tilt at moment u of the loop (0 to 1): eased between the keys, as prepare_dad.py did it
function gearTilt(u: number) {
  const keys = drive.gear;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (u >= a.at && u <= b.at) {
      const s = b.at > a.at ? (u - a.at) / (b.at - a.at) : 0;
      const e = s * s * (3 - 2 * s); // the same ease as the Blender script (smoothstep)
      return { forward: a.forward + (b.forward - a.forward) * e, side: a.side + (b.side - a.side) * e };
    }
  }
  return { forward: keys[keys.length - 1].forward, side: keys[keys.length - 1].side };
}

// A soft dark patch under the car, standing in for its shadow on the road (drawn once, no lighting needed)
function useShadowTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 64, 10, 128, 64, 128);
    g.addColorStop(0, "rgba(0,0,0,0.75)");
    g.addColorStop(0.55, "rgba(0,0,0,0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    return new CanvasTexture(c);
  }, []);
}

export default function Car() {
  const scroll = useScroll();
  const car = useRef<Group>(null);
  const driver = useRef<Group>(null);
  const { scene: carScene } = useGLTF(CAR, DRACO);
  const { scene: dadScene, animations } = useGLTF(DAD, DRACO);
  // A copy of dad with his own skeleton: the other one is at his desk (Dad.tsx), and one model can't be in two places
  const dad = useMemo(() => {
    const copy = clone(dadScene);
    copy.traverse((o: Object3D) => (o.frustumCulled = false));
    const phones = copy.getObjectByName("Headphones");
    if (phones) phones.visible = false; // no headphones at the wheel
    return copy;
  }, [dadScene]);
  const { actions } = useAnimations(animations, driver);
  const shadow = useShadowTexture();

  // The parts that move, found by the names prepare_car.py gave them
  const parts = useMemo(() => {
    const get = (name: string) => carScene.getObjectByName(name) ?? null;
    return {
      spin: ["Spin_FL", "Spin_FR", "Spin_RL", "Spin_RR"].map(get).filter((o): o is Object3D => !!o),
      steering: get("Steering"),
      gear: get("Gear"),
    };
  }, [carScene]);
  const turn = useMemo(() => ({ fwd: new Quaternion(), side: new Quaternion() }), []);

  useEffect(() => {
    const driving = actions.Sit_Driving;
    driving?.reset().play();
    return () => {
      driving?.stop();
    };
  }, [actions]);

  useFrame(() => {
    const offset = scroll.offset;
    const x = carX(offset);
    if (car.current) {
      car.current.position.x = x;
      // Only once the film reaches the road; until then dad is at his desk
      car.current.visible = offset > (stopAt(4) + stopAt(5)) / 2 - 0.02;
    }
    // Wheels roll by the distance driven: angle = distance / radius (backwards about z, as the car goes +x)
    const roll = -x / carInfo.wheelRadius;
    for (const w of parts.spin) w.rotation.z = roll;

    // Where dad is in his loop (0 to 1), from his animation's own clock, so wheel and stick match his hands
    const driving = actions.Sit_Driving;
    const clip = driving?.getClip();
    const u = driving && clip ? (driving.time % clip.duration) / clip.duration : 0;
    if (parts.steering) {
      parts.steering.quaternion.setFromAxisAngle(STEER_AXIS, MathUtils.degToRad(drive.steerDegrees) * Math.sin(2 * Math.PI * u));
    }
    if (parts.gear) {
      const { forward, side } = gearTilt(u);
      turn.fwd.setFromAxisAngle(FORWARD_AXIS, -MathUtils.degToRad(forward)); // knob towards +x (the front)
      turn.side.setFromAxisAngle(SIDE_AXIS, -MathUtils.degToRad(side));
      parts.gear.quaternion.multiplyQuaternions(turn.fwd, turn.side);
    }
  });

  return (
    <group ref={car} position={[carX(0), 0, CAR_LANE_Z]} visible={false}>
      <primitive object={carScene} />
      {/* Dad in the driver's seat: prepare_dad.py posed him with the car's middle at his origin, facing its front */}
      <group ref={driver} rotation={[0, Math.PI / 2, 0]}>
        <primitive object={dad} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={1}>
        <planeGeometry args={[5.4, 2.6]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} color="#000000" opacity={0.9} />
      </mesh>
    </group>
  );
}

useGLTF.preload(CAR, DRACO);
