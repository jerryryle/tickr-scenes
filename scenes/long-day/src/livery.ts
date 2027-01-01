// The trucks' liveries: each panel's canvas and where the Ryder logo sits on it, and the sharper
// mipmap their materials sample. The truck (truck.ts) and the pop-up town's card truck
// (city-popup/popup-truck.ts) both paint them, so they live apart from both.
import * as THREE from "three@0.187.0";

export type LiveryName = "liverySide26" | "liverySide16" | "liverySideTrailer" | "liveryRear" | "liveryCabDoor";
// Each livery is the Ryder logo (logos.ts) on the body's white, painted into a canvas of its panel's
// shape: [canvas width, height, the logo's left, top, height], in canvas pixels.
export const LIVERIES: Record<LiveryName, [number, number, number, number, number]> = {
  liverySide26: [1024, 350, 205, 88, 146],
  liverySide16: [1024, 502, 175, 151, 160],
  liverySideTrailer: [1636, 368, 389, 67, 204],
  liveryRear: [512, 512, 57, 137, 94],
  liveryCabDoor: [256, 200, 26, 60, 49],
};
export const LIVERY_NAMES = Object.keys(LIVERIES) as LiveryName[];
// sharpMipmaps makes the material sample its map one mipmap level sharper than the GPU picks.
// The livery spans a few hundred board pixels at most, where the level the GPU picks holds about
// one texel per pixel and the lettering of the tagline blurs away. The signs' lettering (signs.ts)
// is sampled the same way.
const LIVERY_MIP_BIAS = -1;
export function sharpMipmaps<M extends THREE.Material>(mat: M): M {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>",
      `#ifdef USE_MAP\n  diffuseColor *= texture2D( map, vMapUv, ${LIVERY_MIP_BIAS.toFixed(1)} );\n#endif`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|sharpMipmaps";
  return mat;
}
