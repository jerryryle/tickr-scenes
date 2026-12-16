// This is the viewer's waterfall (tools/view.ts): the `falls` recipe (src/falls.ts) on a stand-in hill town,
// one block of height field cut to the recipe's profile, with its rock drawn by city.ts fieldGround
// as a town's is. Its preset is `waterfall`. Its keys are these:
//
//   yaw=<degrees>    sets the recipe's heading: 0 falls toward +z
//   prof=1           draws a narrower falls of two drops, in place of the three-drop one
//   snow=1           makes it a snowy winter
//   lights=colour    sets coloured floodlights in place of the warm white ones, and lights=0 sets none
//   rocks=0          leaves out the outcrops
//   light=day|dusk|bow|night|fog   sets the light, which is the atmosphere's by its elevation (src/atmosphere.ts)
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { fieldGround, inFrame } from "../../src/city.ts";
import { PoolBuilder } from "../../src/atmosphere.ts";
import { seasonalStyle } from "../../src/climate.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLE_MAINSTREET } from "../../src/city-mainstreet/mainstreet-style.ts";
import { DC } from "../../src/decor.ts";
import { CONTENTS, drawRecipe } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { FallsBuilder, setFallsTime } from "../../src/falls.ts";
import { FIELD_ZERO } from "../../src/ground.ts";
import type { FieldGrid } from "../../src/ground.ts";
import type { CityPlan } from "../../src/cityplan.ts";
import { carKindAt, parkedCar } from "../../src/cars.ts";
import { hash2 } from "../../src/rng.ts";
import type { Subject } from "./subject.ts";

const VF_PROFS = [
  [-28, 68.5, 11, -5, 68.3, 11, 0, 67.6, 12, 10, 43, 15, 15, 42.4, 17, 24, 20, 15, 30, 19.4, 19, 38.5, -1.3, 20, 46, -1.5, 30, 76, -1.5, 28],
  [-28, 68.5, 7, -3, 68.3, 7, 0, 67.6, 7, 14, 33, 10, 21, 32.4, 14, 34.5, -1.3, 12, 42, -1.5, 22, 76, -1.5, 22],
];
const VF_HALF = 150, VF_CELL = 2;
// The floods of lights=colour are a blue pair, a violet pair and a rose pair from the top down.
const VF_COLOURS = [0x3a7aff, 0x8a4aff, 0xff4a9a];
// VF_LIGHT holds the sky's, the sun's and the fog's settings of each light: the sun's direction in the recipe's
// frame, its colour and strength, the sky light's strength and colour, and the sky.
const VF_LIGHT: Record<string, { sun: [number, number, number]; c: number; k: number; hemi: number; hc: number; sky: number; fog: [number, number] }> = {
  day: { sun: [40, 60, 50], c: 0xffffff, k: 2.4, hemi: 2, hc: 0xcfe6ff, sky: 0x9cc4e8, fog: [150, 420] },
  dusk: { sun: [70, 16, 40], c: 0xffb878, k: 2, hemi: 1.3, hc: 0xa8a8d8, sky: 0xe0a070, fog: [150, 420] },
  bow: { sun: [-22, 30, 75], c: 0xfff0dc, k: 2.4, hemi: 1.8, hc: 0xcfe6ff, sky: 0x7aa8d8, fog: [150, 420] },
  night: { sun: [40, 60, 50], c: 0x9ab0ff, k: 0.6, hemi: 0.8, hc: 0x5a6ab0, sky: 0x0a1020, fog: [150, 420] },
  fog: { sun: [40, 60, 50], c: 0xffffff, k: 0.7, hemi: 1.8, hc: 0xcfe6ff, sky: 0xa0b0c4, fog: [10, 110] },
};

const falls: Subject = {
  about: "the waterfall on stand-in rock: yaw=, prof=1, snow=1, lights=colour|0, rocks=0, light=day|dusk|bow|night|fog",
  make(ctx, p) {
    const yaw = Number(p.yaw ?? 0) * Math.PI / 180, prof = VF_PROFS[p.prof === "1" ? 1 : 0], sn = Math.sin(yaw), cs = Math.cos(yaw);
    const r: Recipe = { k: "falls", at: [0, 0, yaw], prof, s: 7 };   // (The seed is fixed, so one shot differs from another only by its keys.)
    const tri = (i: number) => prof.slice(i * 3, i * 3 + 3), N = prof.length / 3;
    const surf = (z: number) => { let i = 1; while (i < N - 1 && tri(i)[0] < z) i++; const a = tri(i - 1), b = tri(i), t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (a[1] - b[1]) / (b[0] - a[0])]; };
    const snow = p.snow === "1";
    if (p.rocks === "0") r.rocks = [];
    if (p.lights === "0") r.lights = [];
    if (p.lights === "colour") {
      const L: number[] = []; let d = 0;
      for (let i = 1; i < N; i++) { const a = tri(i - 1), b = tri(i); if ((a[1] - b[1]) / (b[0] - a[0]) > 1) { for (const k of [-1, 1]) L.push(k * (b[2] / 2 + 1.5), b[0] + 5, VF_COLOURS[d]); d++; } }
      r.lights = L;
    }
    // `land` gives the land's height: the channel lies 0.9 m under the water, with a bank beside it and
    // rough rock on the steeps.
    const land = (wx: number, wz: number) => {
      const x = cs * wx - sn * wz, z = sn * wx + cs * wz, [y, w, g] = surf(z), e = Math.abs(x) - w / 2;
      if (z < -14) return e < 1 ? y - 0.9 : 70;
      if (z > 60) return e < 1 ? y - 0.9 : 0;
      if (e < 1) return y - 0.9;
      const rough = (hash2(Math.floor(x / 5), Math.floor(z / 4), 7, 1) - 0.3) * 4, lvl = z > 46 || y < 0 ? 0 : g > 1 ? y + 1 + rough * Math.min(1, e / 4) : y + 2.2 + Math.max(0, rough);
      return Math.max(0, Math.min(70, lvl + (y > 2 && y < 60 ? Math.min(5, e * 0.12) : 0)));
    };
    const n = 2 * VF_HALF / VF_CELL, h = new Uint16Array((n + 1) ** 2);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h[j * (n + 1) + i] = Math.round(land(i * VF_CELL - VF_HALF, j * VF_CELL - VF_HALF) * 100) + FIELD_ZERO;
    const grid: FieldGrid = { x0: -VF_HALF, z0: -VF_HALF, cell: VF_CELL, n, h };
    const field = (x: number, z: number) => { const i = Math.round((x + VF_HALF) / VF_CELL), j = Math.round((z + VF_HALF) / VF_CELL); return i < 0 || j < 0 || i > n || j > n ? 0 : (h[j * (n + 1) + i] - FIELD_ZERO) / 100; };
    const H = VF_HALF - 1, B = { id: 0, poly: [[-H, -H], [H, -H], [H, H], [-H, H]] };
    const plan = {
      ground: { flat: false, grid, field, at: field, sloped: () => true, blockBase: () => 0 }, climate: { season: snow ? "winter" : "summer", weather: snow ? "snow" : "clear", snowCover: snow },
      graph: { blocks: [B], blocksOver: () => [0], tile: () => ({ blocks: [] }) }, contents: { blocks: new Map([[0, [r]]]) },
    } as unknown as CityPlan;
    setCityStyle(seasonalStyle(STYLE_MAINSTREET, plan.climate!), null);
    const root = new THREE.Group(), FB = new FallsBuilder(), solid = new Batch();
    for (let cx = -3; cx < 3; cx++) for (let cz = -3; cz < 3; cz++) { const g = new Batch(); fieldGround(g, plan, cx, cz); const m = g.build(ctx.mats.solid); if (m) { m.position.set(cx * 60, 0, cz * 60); root.add(m); } }
    Object.assign(DC, { plan, falls: FB, pools: new PoolBuilder(), plates: null, lampSites: [] }); CONTENTS.ox = CONTENTS.oz = 0;
    drawRecipe(r, solid, solid, (f, fn) => inFrame(f, [solid], fn));
    // Two bridges cross the water near its ends, and cars stand on the lower one for scale.
    const deck = new Batch();
    for (const [z, y] of [[-24, 70], [71, 0]]) {
      deck.span(-60, y - 0.2, z - 9, 60, y, z + 9, 0x6a6d72);
      for (const k of [-1, 1]) { deck.span(-60, y - 1.5, z + k * 9 - 0.2, 60, y + 1.1, z + k * 9 + 0.2, 0x9c968a); deck.span(-60, y, z + k * 7.5 - 1.5, 60, y + 0.15, z + k * 7.5 + 1.5, 0xb8b2a4); }
    }
    for (let i = 0; i < 5; i++) parkedCar(deck, carKindAt(i / 5, false), -24 + i * 11, 0, 71 + (i % 2 ? 2.2 : -2.2), i % 2 ? 0 : Math.PI, [0xb22222, 0xe8e8e8, 0x1f4fa0, 0xd4a017, 0x2e7d4f][i]);
    const k0 = deck.build(ctx.mats.solid)!; k0.rotation.y = yaw; root.add(k0);
    const stones = solid.build(ctx.mats.solid); if (stones) root.add(stones);
    const water = FB.build(); root.add(...water);
    let tris = 0, rock = 0; for (const m of water) tris += m.geometry.index!.count / 3; if (stones) rock = stones.geometry.attributes.position.count / 3;
    console.log(`falls: ${water.length} draws of one program, ${tris} triangles of water, spray and mist; ${rock} of stone in the chunk's own mesh`);
    const at = (x: number, y: number, z: number): [number, number, number] => [cs * x + sn * z, y, -sn * x + cs * z];
    const L = VF_LIGHT[p.light ?? "day"];
    return {
      root, focus: new THREE.Vector3(0, 30, 20), size: 45, ground: false, sky: snow && !p.light ? 0xb8c4d4 : L.sky,
      frame(t) {
        setFallsTime(t + 100);
        ctx.scene.fog = new THREE.Fog(snow && !p.light ? 0xb8c4d4 : L.sky, ...L.fog);
        ctx.scene.traverse((o: any) => {
          if (o.isDirectionalLight) { o.position.set(...at(...L.sun)); o.color.setHex(L.c); o.intensity = L.k; }
          if (o.isHemisphereLight) { o.intensity = L.hemi; o.color.setHex(L.hc); }
        });
      },
      views: {
        foot: { eye: at(-13, 4, 78), at: at(2, 24, 10), fov: 50 }, near: { eye: at(9, 3, 60), at: at(-1, 14, 24), fov: 45 },
        mid: { eye: at(45, 22, 165), at: at(0, 33, 20), fov: 38 }, far: { eye: at(-60, 30, 285), at: at(0, 34, 20), fov: 30 },
        side: { eye: at(85, 40, 70), at: at(0, 34, 18), fov: 45 }, lip: { eye: at(-8, 75, -13), at: at(2, 20, 34), fov: 55 }, pool: { eye: at(16, 14, 62), at: at(0, -1, 47), fov: 45 },
        drop: { eye: at(20, 38, 50), at: at(0, 40, 12), fov: 40 },
      },
    };
  },
};
export const SUBJECTS_FALLS: Record<string, Subject> = { falls };
