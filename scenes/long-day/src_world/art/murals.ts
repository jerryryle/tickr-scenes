// The murals painted on the walls of a city's arts quarter, each in a file of its own
// (mural-<name>.ts), as src/facadetiles.ts MURALS names them. Each paints a MURAL_W by MURAL_H panel at
// the origin, and src_world/art/facade.ts paints them into the facade atlas under its tiles, so a
// mural is a wall like any other (src/facade.ts) and takes the light, the haze and the night as
// the walls round it do.
//
// (Plain Node: pack.ts imports this as it is.)
import type { MURALS } from "../../src/facadetiles.ts";
import { paintCanalHeron } from "./mural-canalHeron.ts";
import { paintPourer } from "./mural-pourer.ts";
import { paintKoi } from "./mural-koi.ts";
import { paintLockKeeper } from "./mural-lockKeeper.ts";
import { paintNightBarge } from "./mural-nightBarge.ts";
import { paintBloom } from "./mural-bloom.ts";
import { paintSkyline } from "./mural-skyline.ts";
import { paintBlastFurnace } from "./mural-blastFurnace.ts";
import { paintHighSteel } from "./mural-highSteel.ts";
import { paintRollingMill } from "./mural-rollingMill.ts";
import { paintOreTrain } from "./mural-oreTrain.ts";
import { paintScrapCrane } from "./mural-scrapCrane.ts";
import { paintNightShift } from "./mural-nightShift.ts";
import { paintMillPortrait } from "./mural-millPortrait.ts";
import { paintTrussBridge } from "./mural-trussBridge.ts";

export const MURAL_PAINTINGS: Record<(typeof MURALS)[number], (g: CanvasRenderingContext2D) => void> = { canalHeron: paintCanalHeron, pourer: paintPourer, koi: paintKoi, lockKeeper: paintLockKeeper, nightBarge: paintNightBarge, bloom: paintBloom, skyline: paintSkyline, blastFurnace: paintBlastFurnace, highSteel: paintHighSteel, rollingMill: paintRollingMill, oreTrain: paintOreTrain, scrapCrane: paintScrapCrane, nightShift: paintNightShift, millPortrait: paintMillPortrait, trussBridge: paintTrussBridge };
