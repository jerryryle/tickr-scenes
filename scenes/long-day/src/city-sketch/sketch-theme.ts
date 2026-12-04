// The sketch city's theme (theme.ts): the printing works' machinery, the pencil drawing over the
// frame (sketch.ts), its sun, moon and clouds (sketch-sky.ts), and the trucks drawn in ink.
import * as THREE from "three@0.187.0";
import { keepMaterialWarm } from "../geom.ts";
import { NIGHT_GLOW } from "../nightlight.ts";
import { SK, sketchDrawing, skFadeInkMaterial, skFillMaterial, skGroundMaterial, skInkMaterial, skLandInkMaterial, skSkyFadeInkMaterial, skSkyInkMaterial } from "../sketch.ts";
import type { Theme } from "../theme.ts";
import { PrintingWorksFx } from "./sketch-landmark-printing-works.ts";
import { SketchSky } from "./sketch-sky.ts";

let pressFx: PrintingWorksFx, sketchSky: SketchSky;

export const SKETCH: Theme = {
  id: "sketch",
  setup(S) { pressFx = new PrintingWorksFx(S.engine.world); sketchSky = new SketchSky(S.backdrop.scene); },
  // (The fills and inks, which first show on the road in, and the pass and its buffer.)
  warm(S) {
    for (const m of [skFillMaterial(), skGroundMaterial(), skInkMaterial(), skLandInkMaterial(), skFadeInkMaterial(), skSkyInkMaterial(), skSkyFadeInkMaterial()]) keepMaterialWarm(S.engine.scene, m);
    S.engine.sketch.warm(S.engine.renderer);
  },
  compile(on) { sketchSky.group.visible = on; },
  city(plan, dockOf) { pressFx.build(plan, dockOf); },
  life(t) { pressFx.update(t); },
  // The sketch city is drawn on paper whatever the hour, its sky and haze the paper's, and the pass
  // draws its night. On the road in everything comes in together as the town reaches the land
  // (reach): the land's colours go to paper and its ink comes in where it lies (countryworld.ts);
  // the pass, the paper sky and the movers' tones come in over the whole reach; the ink on the
  // trucks and the sky's sun and clouds fade in over its first half (SK.fade), and the trucks morph
  // (Truck.sketchLines).
  frame(S, shown, weather) {
    const { engine, atmosphere } = S, sk = engine.sketch, reach = S.journey.themeReach("sketch");
    sk.weight = THREE.MathUtils.smoothstep(reach, 0.1, 1); sk.night = atmosphere.night; sketchDrawing(shown);
    SK.tone.value = sk.weight; SK.fade.value = THREE.MathUtils.smoothstep(reach, 0.05, 0.6); S.truck.sketchLines(reach); S.other?.sketchLines(reach);
    atmosphere.paper(sk.weight, engine, S.backdrop, reach > 0); SK.glow.value = NIGHT_GLOW.value;
    sketchSky.update(shown, reach, engine.sunDir, atmosphere.elevation, atmosphere.night, weather.cloud, weather.fog);
  },
};
