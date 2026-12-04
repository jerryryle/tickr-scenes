// The pop-up town's theme (theme.ts): the box works' line, the town's panels standing up round the
// truck (popup-blocks.ts), the card trucks (Truck.popupCard), the movers' paper (popup-craft.ts)
// and the paper sky (popup-street.ts KgSky).
import * as THREE from "three@0.187.0";
import { ARRIVE_LEN, SKETCH_FROM, SKETCH_TO } from "../country.ts";
import { popupBlocks } from "../city.ts";
import type { CityPlan } from "../city.ts";
import type { Journey } from "../journey.ts";
import { NIGHT_GLOW } from "../nightlight.ts";
import type { Theme } from "../theme.ts";
import { BoxWorksFx } from "./popup-landmark-box-works.ts";
import { PP } from "./popup-cards.ts";
import { PCF } from "./popup-craft.ts";
import { KgSky } from "./popup-street.ts";
import { ppAtlasTexture } from "./popup-print.ts";

let boxFx: BoxWorksFx, kgSky: KgSky;
let ppStepped: CityPlan | null = null, ppPainted = false;   // (the town whose panels are being stepped, and whether its print is painted)

// How far the town has reached the trucks: wholly in the town, and on the road over the stretch
// where the sketch city reaches the land (country.ts SKETCH_FROM), at either end that is the town's.
function popupReach(j: Journey) {
  if (j.st.mode !== "country") return j.plan.style.popup ? 1 : 0;
  const road = j.country, s = j.countryS;
  if (!road) return 0;
  const k = (d: number) => THREE.MathUtils.clamp((SKETCH_FROM - d) / (SKETCH_FROM - SKETCH_TO), 0, 1);
  return Math.max(road.inp.fromStyle.popup ? k(s - ARRIVE_LEN) : 0, road.inp.toStyle.popup ? k(road.geo.length - ARRIVE_LEN - s) : 0);
}

export const POPUP: Theme = {
  id: "popup",
  setup(S) { boxFx = new BoxWorksFx(S.engine.world); kgSky = new KgSky(S.backdrop.scene); },
  city(plan, dockOf) { boxFx.build(plan, dockOf); },
  // The panels are stepped on whole ticks with the truck's pose in the city's coordinates, set as
  // they stand near it after a jump, and written at the moment drawn.
  tick(S, time, dt, fresh, part) {
    const plan = S.journey.plan;
    if (!plan.style.popup) return;
    const B = popupBlocks(plan), P = S.journey.pose, h: [number, number] = [Math.cos(P.h), -Math.sin(P.h)];
    if (fresh || ppStepped !== plan) { B.reset(P.x, P.z, h); ppStepped = plan; ppPainted ||= (PP.atlas.value = ppAtlasTexture(), true); }
    else if (!part && dt > 0) B.step(time, dt, P.x, P.z, h);
    B.write(time); PP.state.value = B.texture.value; PP.time.value = time;
  },
  life(t) { boxFx.update(t); },
  frame(S, shown, weather) {
    const pop = popupReach(S.journey);
    S.truck.popupCard(pop); S.other?.popupCard(pop); PCF.on.value = pop;
    PP.glow.value = NIGHT_GLOW.value;   // (the town's lit windows: popup-cards.ts)
    kgSky.update(pop >= 0.5, S.engine.camera, shown, S.atmosphere.night, weather); S.atmosphere.collage(pop >= 0.5, S.engine);
  },
};
