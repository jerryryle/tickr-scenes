// Overpost's theme (theme.ts): its air (scifi-air.ts), which comes and goes with the road into town, and its painted signs.
import type { Theme } from "../theme.ts";
import { canBakeTextures } from "../canvas.ts";
import { PO_SHADE, PO_SHADE_K, PO_SHIP, scifiAirAt, setScifiMist } from "./scifi-air.ts";
import { scifiAdvertsAhead, scifiSignsAhead, scifiSignTexture } from "./scifi-signs.ts";
import { PO_GLINT, PO_SIGNS, pwAhead } from "./scifi-walls.ts";
import * as THREE from "three@0.187.0";

const PT_CLEAR = [110, 16];   // m: how far off the mist begins while the truck is down on the land, and once it is up among the decks
// Paints a little more of the walls' patterns, the signs and the adverts, a step a frame on the road before the town. Answers whether there was any to paint.
export const scifiPaintAhead = (): boolean => pwAhead() || canBakeTextures() && (scifiSignsAhead() || scifiAdvertsAhead());
export const SCIFI: Theme = {
  id: "scifi",
  frame(S, shown, weather) {
    const w = S.journey.themeReach("scifi"), A = S.atmosphere;
    if (w > 0 && !PO_SIGNS.value.userData.painted && canBakeTextures()) { PO_SIGNS.value = scifiSignTexture(); PO_SIGNS.value.userData.painted = true; }
    PO_SHIP.value = w;
    if (w <= 0) { setScifiMist(0, 0, PO_GLINT.value, [0, 0], 0); return; }
    const air = scifiAirAt(A.elevation, weather.cloud), up = THREE.MathUtils.smoothstep(S.engine.camera.position.y, 14, 40);
    // (What is as near as the ship stays clear of both, however far off the camera hangs.)
    const clear = S.engine.camera.position.distanceTo(S.focus) + 8;
    A.scifiLight(w, S.engine, S.backdrop, air, clear);
    setScifiMist(w * (0.66 + 0.14 * A.night), PT_CLEAR[0] + (Math.max(PT_CLEAR[1], clear) - PT_CLEAR[0]) * up, air.mist, S.worldOffset(), shown); PO_GLINT.value.copy(air.low); PO_SHADE.value.copy(air.shade); PO_SHADE_K.value = 0.2 * (1 - 0.7 * A.night);
  },
};
