// The pop-up town's theme (theme.ts): the box works' line, the town's panels standing up round the
// truck (popup-blocks.ts), the card trucks (Truck.popupCard), the movers' paper (popup-craft.ts)
// and the paper sky (popup-street.ts KgSky).
import * as THREE from "three@0.187.0";
import { popupBlocks, popupCardMaterials } from "../citypopup.ts";
import { speck } from "../geom.ts";
import type { CityPlan } from "../cityplan.ts";
import { NIGHT_GLOW } from "../nightlight.ts";
import type { Theme } from "../theme.ts";
import { BoxWorksFx } from "./popup-landmark-box-works.ts";
import type { PbMotion } from "./popup-blocks.ts";
import { PP, ppCardSamples, ppShadowMaterials } from "./popup-cards.ts";
import { pcfReach } from "./popup-craft.ts";
import { KgSky } from "./popup-street.ts";
import { ptkCabDoorMaterial, ptkRearMaterial } from "./popup-truck.ts";
import { ppAtlasTexture } from "./popup-print.ts";

let boxFx: BoxWorksFx, kgSky: KgSky;
let ppStepped: CityPlan | null = null, ppPainted = false;   // (the town whose panels are being stepped, and whether its print is painted)

export const POPUP: Theme = {
  id: "popup",
  setup(S) { boxFx = new BoxWorksFx(S.engine.world); kgSky = new KgSky(S.backdrop.scene); },
  // (The cards and their shadows, the landmark, the sky, and the truck's crayon doors: popupCard.)
  samples() {
    const door = new THREE.BoxGeometry();
    return [...ppCardSamples([...popupCardMaterials().flat(), ...ppShadowMaterials()]), ...boxFx.samples(), ...kgSky.samples(), speck(door, ptkRearMaterial()), speck(door, ptkCabDoorMaterial())];
  },
  city(plan, dockOf) { boxFx.build(plan, dockOf); },
  // The panels are stepped on whole ticks with the truck's pose in the city's coordinates, set as
  // they stand near it after a jump, and written at the moment drawn.
  tick(S, time, dt, fresh, part) {
    const plan = S.journey.plan;
    if (plan.style.theme?.id !== "popup") { ppStepped = null; return; }
    const B = popupBlocks(plan), P = S.journey.pose, h: [number, number] = [Math.cos(P.h), -Math.sin(P.h)];
    if (fresh || ppStepped !== plan) { B.reset(P.x, P.z, h); ppStepped = plan; ppPainted ||= (PP.atlas.value = ppAtlasTexture(), true); }
    else if (!part && dt > 0) B.step(time, dt, P.x, P.z, h);
    B.write(time); PP.state.value = B.texture.value; PP.time.value = time;
  },
  // (The town stepped and its panels' motion: a scrub back lands where playing forward was.)
  pres: {
    save(into?: { plan: CityPlan | null; blocks: PbMotion[] }) { const p = into ?? { plan: null, blocks: [] }; p.plan = ppStepped; if (ppStepped) popupBlocks(ppStepped).save(p.blocks); return p; },
    load(p: { plan: CityPlan | null; blocks: PbMotion[] }) { ppStepped = p.plan; if (p.plan) popupBlocks(p.plan).load(p.blocks); },
  },
  // (Set at the setup too, so that a start in the town compiles the buildings' paper with the rest.)
  looks(S) { pcfReach(S.journey.themeReach("popup")); },
  life(t) { boxFx.update(t); },
  frame(S, shown, weather) {
    const pop = S.journey.themeReach("popup");   // (as far as the collage has reached the land)
    S.truck.popupCard(pop); S.other?.popupCard(pop); pcfReach(pop);
    PP.glow.value = NIGHT_GLOW.value;   // (the town's lit windows: popup-cards.ts)
    kgSky.update(pop >= 0.5, S.engine.camera, shown, S.atmosphere.night, weather); S.atmosphere.collage(pop, S.engine);
  },
};
