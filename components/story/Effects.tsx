"use client";

// Camera effects over the finished picture, like a film camera's (plan steps R5 and 8):
//   - Bloom: very bright things (the glowing signboard, monitor screens, tube lights, sunlit patches) spill a
//     soft glow onto what's around them, as they do through a real lens;
//   - ToneMapping (AgX): turns the scene's light amounts into screen colours the way Blender does, so the baked
//     light looks as it did there (the composer turns off the renderer's own tone mapping, so it lives here);
//   - colour grading: a touch more colour and contrast, for a warm morning look;
//   - Vignette: slightly darker corners, which draws the eye to the middle;
//   - Noise: a faint film grain (not on phones and modest computers: `light`).
// They run in one combined pass after the scene is drawn. Depth of field (soft focus) is left out: with the
// camera always moving it mostly blurred what the visitor was looking at, and it costs phones a lot.
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";

export default function Effects({ light }: { light: boolean }) {
  return (
    // multisampling: smooths jagged edges (the composer draws the scene itself, so the canvas's own smoothing
    // doesn't apply). Phones have small, sharp pixels and get less.
    <EffectComposer multisampling={light ? 0 : 4}>
      {/* Only light brighter than about white glows; mipmapBlur makes the glow wide and soft */}
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.3} intensity={0.55} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <HueSaturation saturation={0.1} />
      <BrightnessContrast contrast={0.06} />
      <Vignette offset={0.3} darkness={0.5} />
      {/* Grain mixed in gently ("soft light"), so it shows in the mid-tones and not as speckles on black */}
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={light ? 0 : 0.22} />
    </EffectComposer>
  );
}
