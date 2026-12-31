// A theme is one of the styles that remake everything near them (styles.ts ThemeId): the
// whimsy, the Victorian city, the sketch, the pop-up town, the World's Fair, Overpost, Kneadham's clay and Otherwise. Each keeps its own per-frame work
// (its landmark's machinery, its sky, the trucks' look as it nears) in one module, and longday.ts
// calls every theme at each of the moments below, in THEMES's order. A theme not in play finds its
// reach 0 and puts its looks back to plain, so longday.ts never asks which themes are about.
//
// The trucks' looks (Truck.toon, carriage, sketchLines, popupCard, atomic) are not in Truck.SAVED: a theme
// sets them afresh every tick and frame from where the journey is.
import * as THREE from "three@0.187.0";
import type { PresPart, SceneParts } from "./parts.ts";
import type { CityPlan } from "./cityplan.ts";
import type { DockLayout } from "./facilities.ts";
import type { ThemeId } from "./styles.ts";
import type { WeatherMix } from "./climate.ts";
import { WHIMSY } from "./city-whimsy/whimsy-theme.ts";
import { VICTORIAN } from "./city-victorian/victorian-theme.ts";
import { SKETCH } from "./city-sketch/sketch-theme.ts";
import { POPUP } from "./city-popup/popup-theme.ts";
import { FAIR } from "./city-fair/fair-theme.ts";
import { SCIFI } from "./city-scifi/scifi-theme.ts";
import { PUTTY } from "./city-putty/putty-theme.ts";
import { SURREAL } from "./city-surreal/surreal-theme.ts";

export interface Theme {
  readonly id: ThemeId;
  // Once, at the scene's setup: the theme's landmark machinery and sky.
  setup?(S: SceneParts): void;
  // At the first frame, sending to the GPU what only shows later.
  warm?(S: SceneParts): void;
  // Around the setup's precompile: shows (on) and hides again what is hidden until the theme is near.
  compile?(on: boolean): void;
  // Once, when the theme's land is LOOK_AHEAD s ahead (longday.ts): stand-ins (geom.ts speck) of
  // what only the theme's city draws and the road doesn't, such as its landmark, compiled a
  // program a frame on the road before the hand-over (Engine.sampleAhead).
  samples?(): THREE.Object3D[];
  // As each city is built: its landmark, built in the theme's own city and cleared elsewhere.
  city?(plan: CityPlan, dockOf: (bx: number, bz: number) => DockLayout | null): void;
  // Every tick, once the truck is placed and before the crew (fresh: set afresh after a jump; part:
  // a part-tick, undone after drawing).
  tick?(S: SceneParts, time: number, dt: number, fresh: boolean, part: boolean): void;
  // Every tick after the crew, and at the setup: the trucks' looks, just before they update.
  looks?(S: SceneParts): void;
  // Every frame, with the street life: the landmark's moving parts at the moment shown.
  life?(t: number): void;
  // What the theme carries from tick to tick, saved with the presentation's snapshots.
  pres?: PresPart<any>;
  // Every frame, after the atmosphere: the trucks' looks, the theme's sky and its uniforms.
  frame?(S: SceneParts, shown: number, weather: WeatherMix): void;
}

// (The sketch's frame runs before the pop-up town's: each draws on the atmosphere after the other.)
export const THEMES: readonly Theme[] = [WHIMSY, VICTORIAN, SKETCH, POPUP, FAIR, SCIFI, PUTTY, SURREAL];
