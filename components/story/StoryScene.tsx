"use client";

// The 3D film on /story. ScrollControls turns the page's scroll into a number from 0 to 1 (scroll.offset);
// every frame the camera is put at that point along its path, so scrolling is what moves the camera.
import { Suspense, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ScrollControls, useScroll, Environment, Lightformer, Loader } from "@react-three/drei";
import { AgXToneMapping, BackSide, CatmullRomCurve3, Color, Vector3 } from "three";
import { CAR_LANE_Z, STOPS, carX, stopAt, type Vec3 } from "./storyPath";
import Car from "./Car";
import Roadside from "./Roadside";
import { checkViewer } from "./viewer";
import ShopModel from "./ShopModel";
import Dad from "./Dad";
import LiveLights from "./LiveLights";
import Effects from "./Effects";
import Machines from "./Machines";

// A point inside dad's car (measured from its middle) where it is on the road at scroll position `offset`
const inCar = (p: Vec3, offset: number, out = new Vector3()) => out.set(carX(offset) + p[0], p[1], CAR_LANE_Z + p[2]);

// Moves the camera along a smooth curve through every stop. Nothing is drawn: it only steers the camera.
function CameraRig() {
  const scroll = useScroll();
  // Two smooth curves through the stops: one for where the camera is, one for what it looks at. "centripetal"
  // keeps each curve from looping or overshooting between points that are close together (inside the shop).
  // A stop inside the car goes into the curves where the car is at that stop. Made once (useMemo).
  const { path, target, look, ride, rideLook } = useMemo(() => {
    const at = (s: (typeof STOPS)[number], p: Vec3, i: number) => (s.inCar ? inCar(p, stopAt(i)) : new Vector3(...p));
    return {
      path: new CatmullRomCurve3(STOPS.map((s, i) => at(s, s.camera, i)), false, "centripetal"),
      target: new CatmullRomCurve3(STOPS.map((s, i) => at(s, s.lookAt, i)), false, "centripetal"),
      look: new Vector3(),
      ride: new Vector3(),
      rideLook: new Vector3(),
    };
  }, []);
  // useFrame runs about 60 times a second, just before each picture is drawn
  useFrame(({ camera }) => {
    const offset = scroll.offset;
    // getPoint(t) gives the point a fraction t of the way along the curve, and passes stop i at t = stopAt(i).
    // scroll.offset is already smoothed (the `damping` below), so the camera eases rather than jumps.
    path.getPoint(offset, camera.position);
    target.getPoint(offset, look);
    // Near a stop inside the car, the camera rides along with it (the curve alone would let the car drive away
    // from the camera): blend towards the seat in the moving car, fully at the stop, none half-way to the next
    STOPS.forEach((s, i) => {
      if (!s.inCar) return;
      const near = Math.max(0, 1 - Math.abs(offset - stopAt(i)) * (STOPS.length - 1) * 2);
      const w = near * near * (3 - 2 * near);
      if (w === 0) return;
      camera.position.lerp(inCar(s.camera, offset, ride), w);
      look.lerp(inCar(s.lookAt, offset, rideLook), w);
    });
    camera.lookAt(look);
  });
  return null;
}

// The morning sky the shop was baked under: peach at the horizon, pale blue higher up, a deeper blue overhead.
// A big ball around everything, painted on the inside by a tiny shader that colours by height.
const SKY = { horizon: "#f2c9a1", low: "#a9c3df", top: "#7f9fcb" };
function DawnSky() {
  const uniforms = useMemo(
    () => ({
      horizon: { value: new Color(SKY.horizon) },
      low: { value: new Color(SKY.low) },
      top: { value: new Color(SKY.top) },
    }),
    [],
  );
  return (
    <mesh scale={180} renderOrder={-1}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying float height;
          void main() {
            height = normalize(position).y; // -1 straight down, 0 at the horizon, 1 straight up
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`}
        fragmentShader={`
          uniform vec3 horizon, low, top;
          varying float height;
          void main() {
            float h = max(height, 0.0);
            vec3 c = mix(horizon, low, smoothstep(0.0, 0.25, h));
            gl_FragColor = vec4(mix(c, top, smoothstep(0.25, 1.0, h)), 1.0);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  );
}

// Moves the captions (ordinary page elements over the film, outside the 3D) up the screen as the visitor scrolls,
// in step with the camera: by the same smoothed scroll amount, one screen-height per stop. (drei's <Scroll html>
// did this, but it starts a second React app inside the page, which React 19 warns about in development.)
function CaptionMover({ target }: { target: RefObject<HTMLDivElement | null> }) {
  const scroll = useScroll();
  useFrame(({ size }) => {
    if (target.current) {
      target.current.style.transform = `translate3d(0, ${-scroll.offset * (STOPS.length - 1) * size.height}px, 0)`;
    }
  });
  return null;
}

// One caption card per stop, each a screen-height apart, so a card is on screen when the camera is at its stop
function Captions() {
  return STOPS.map((stop, i) => (
    <section key={stop.title} className="story-caption" style={{ top: `${i * 100}%` }}>
      <div className="story-caption-card">
        <h2>{stop.title}</h2>
        <p>{stop.caption}</p>
        {stop.services && (
          <ul className="story-chips">
            {stop.services.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  ));
}

export default function StoryScene() {
  // Phone or modest computer (lighter quality)? Asked for less motion? Checked once, when the film opens.
  const [viewer] = useState(checkViewer);
  const captions = useRef<HTMLDivElement>(null);
  return (
    <>
      {/* dpr: sharp on high-resolution screens, but never more than twice the pixels (1.5 on phones and modest
          computers), which keeps it smooth.
          gl: AgX turns the scene's light into screen colours the way Blender does (the bake was judged there; with
          the camera effects on, Effects.tsx does this instead); localClippingEnabled lets the shutters disappear
          into their housing. */}
      <Canvas
        dpr={[1, viewer.light ? 1.5 : 2]}
        camera={{ fov: 45, near: 0.05, far: 400, position: STOPS[0].camera }}
        gl={{ toneMapping: AgXToneMapping, localClippingEnabled: true }}
      >
        <DawnSky />
        {/* Far things fade into the horizon's colour */}
        <fog attach="fog" args={["#e9d2bc", 35, 120]} />

        {/* What shiny things reflect: a small room of glowing panels built in code (a warm dawn sky in front, a cool
            sky behind, a ceiling light), drawn once into a reflection map. Nothing to download. */}
        <Environment resolution={256} frames={1} environmentIntensity={0.6}>
          <Lightformer form="rect" intensity={2} color="#ffd9b0" position={[-5, 5, 8]} scale={[10, 5, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1} color="#bcd0ff" position={[5, 3, -6]} scale={[8, 4, 1]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={0.8} color="#ffffff" position={[0, 8, 0]} scale={4} target={[0, 0, 0]} />
        </Environment>

        {/* One screen-height of scroll per stop; damping is how gently the camera catches up with the scroll
            (none for visitors who asked for less motion: the camera then moves only as they scroll) */}
        <ScrollControls pages={STOPS.length} damping={viewer.still ? 0 : 0.3}>
          <CameraRig />
          {/* Light for dad and the car (the shop has its own, baked): changes as the camera goes in and out */}
          <LiveLights />
          {/* The shop is a download (about 10 MB): nothing is drawn until it has arrived */}
          <Suspense fallback={null}>
            <ShopModel />
          </Suspense>
          <Suspense fallback={null}>
            <Dad />
          </Suspense>
          {/* The xerox, printer, laminator, fingerprint scanner and card machine at work, each at its stop */}
          <Machines still={viewer.still} />
          {/* Dad's white Carens, with him driving: parked out front, then off down the road */}
          <Suspense fallback={null}>
            <Car />
          </Suspense>
          {/* Coconut palms and street lights along the road past the shops */}
          <Suspense fallback={null}>
            <Roadside />
          </Suspense>
          <CaptionMover target={captions} />
        </ScrollControls>
        {/* Glow, colour and vignette over the finished picture */}
        <Effects light={viewer.light} />
      </Canvas>
      {/* The captions, over the film. They let the mouse wheel and touches through to the scroll area under them. */}
      <div className="story-captions-layer">
        <div ref={captions} className="story-captions">
          <Captions />
        </div>
      </div>
      {/* A progress bar while the shop downloads */}
      <Loader
        containerStyles={{ background: "#0a1838" }}
        barStyles={{ background: "#c9a24a" }}
        dataInterpolation={(p) => `Opening the shop… ${p.toFixed(0)}%`}
      />
    </>
  );
}
