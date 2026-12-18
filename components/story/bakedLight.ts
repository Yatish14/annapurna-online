// Makes a material show the light Blender baked (scripts/blender/bake_shop.py) instead of working light out live.
//
// Two kinds of stored light:
//   - a light map: a picture of how much light reaches each bit of a surface, read through the object's second
//     set of UV coordinates (big, plain surfaces: walls, floor, desk, the buildings, the road);
//   - vertex colours: the light at each corner point of the object (the detailed downloaded models).
// Either way the stored numbers were divided by `intensity` to fit in 0..1 (public/story/lightmaps.json), so they
// are multiplied back here.
//
// A baked object must ignore the page's live lights (sun, sky light), or it would be lit twice: the shader is
// changed so its light comes only from the bake. Reflections of the surroundings (the environment map) stay, so
// glossy things still shine.
import type { Material, MeshStandardMaterial, Texture } from "three";

// three.js divides light-map light by π when it turns it into colour (a matte surface spreads light over a half
// sphere); Blender's bake doesn't, so the numbers are made π times bigger to match.
const PI = Math.PI;

type Baked = { kind: "map"; map: Texture; intensity: number } | { kind: "vertex"; intensity: number };

export function applyBakedLight(source: Material, baked: Baked): MeshStandardMaterial {
  // A copy: the same material can be used by objects in different light maps
  const material = (source as MeshStandardMaterial).clone();
  if (baked.kind === "map") {
    material.lightMap = baked.map;
    material.lightMapIntensity = baked.intensity * PI;
  } else {
    material.vertexColors = true; // gives the shader the colour attribute (named "Light" in Blender)
    material.defines = { ...material.defines, BAKED_VERTEX: "" };
  }
  const vertexIntensity = baked.kind === "vertex" ? baked.intensity * PI : 0;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.bakedVertexIntensity = { value: vertexIntensity };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float bakedVertexIntensity;")
      // The vertex colours are light, not paint: don't tint the surface's colour with them
      .replace("#include <color_fragment>", "#ifndef BAKED_VERTEX\n#include <color_fragment>\n#endif")
      .replace(
        "#include <lights_fragment_maps>",
        [
          // Forget the live lights (sun, sky, lamps): the bake already has them
          "irradiance = vec3( 0.0 );",
          "reflectedLight.directDiffuse = vec3( 0.0 );",
          "reflectedLight.directSpecular = vec3( 0.0 );",
          // three's own light-map code adds the baked light here
          "#include <lights_fragment_maps>",
          // The environment's soft all-round light is baked too; only its reflections stay
          "iblIrradiance = vec3( 0.0 );",
          "#ifdef BAKED_VERTEX",
          "  irradiance += vColor.rgb * bakedVertexIntensity;",
          "#endif",
        ].join("\n"),
      );
  };
  // Tells three.js these shaders differ from the unchanged ones, so each gets its own compiled program
  material.customProgramCacheKey = () => (baked.kind === "map" ? "baked-map" : "baked-vertex");
  return material;
}
