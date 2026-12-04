// A theme is one of the styles that remake everything near them (styles.ts ThemeId): the
// storybook, the Victorian city, the sketch and the pop-up town. Each keeps its own per-frame work
// (its landmark's machinery, its sky, the trucks' look as it nears) in one module, and main.ts
// calls every theme at each of the moments below, in THEMES's order. A theme not in play finds its
// reach 0 and puts its looks back to plain, so main.ts never asks which themes are about.
//
// The trucks' looks (Truck.toon, carriage, sketchLines, popupCard) are not in Truck.SAVED: a theme
// sets them afresh every tick and frame from where the journey is.
import type { Engine } from "./engine.ts";
import type { Backdrop } from "./backdrop.ts";
import type { Atmosphere } from "./atmosphere.ts";
import type { Journey } from "./journey.ts";
import type { Truck } from "./truck.ts";
import type { CityPlan } from "./city.ts";
import type { DockLayout } from "./facilities.ts";
import type { ThemeId } from "./styles.ts";
import type { WeatherMix } from "./climate.ts";
import { STORYBOOK } from "./city-storybook/storybook-theme.ts";
import { VICTORIAN } from "./city-victorian/victorian-theme.ts";
import { SKETCH } from "./city-sketch/sketch-theme.ts";
import { POPUP } from "./city-popup/popup-theme.ts";

// What the themes draw on, owned by main.ts. Its fields are read when a hook runs, since the
// trucks change at a Ryder lot.
export interface ThemeStage {
  readonly engine: Engine;
  readonly backdrop: Backdrop;
  readonly atmosphere: Atmosphere;
  readonly journey: Journey;
  readonly truck: Truck;
  readonly other: Truck | null;
}

export interface Theme {
  readonly id: ThemeId;
  // Once, at the scene's setup: the theme's landmark machinery and sky.
  setup?(S: ThemeStage): void;
  // At the first frame, sending to the GPU what only shows later.
  warm?(S: ThemeStage): void;
  // Around the setup's precompile: shows (on) and hides again what is hidden until the theme is near.
  compile?(on: boolean): void;
  // As each city is built: its landmark, built in the theme's own city and cleared elsewhere.
  city?(plan: CityPlan, dockOf: (bx: number, bz: number) => DockLayout | null): void;
  // Every tick, once the truck is placed and before the crew (fresh: set afresh after a jump; part:
  // a part-tick, undone after drawing).
  tick?(S: ThemeStage, time: number, dt: number, fresh: boolean, part: boolean): void;
  // Every tick after the crew, and at the setup: the trucks' looks, just before they update.
  looks?(S: ThemeStage): void;
  // Every frame, with the street life: the landmark's moving parts at the moment shown.
  life?(t: number): void;
  // Every frame, after the atmosphere: the trucks' looks, the theme's sky and its uniforms.
  frame?(S: ThemeStage, shown: number, weather: WeatherMix): void;
}

// (The sketch's frame runs before the pop-up town's: each draws on the atmosphere after the other.)
export const THEMES: readonly Theme[] = [STORYBOOK, VICTORIAN, SKETCH, POPUP];
