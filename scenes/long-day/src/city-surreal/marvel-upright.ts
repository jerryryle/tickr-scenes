// `upright`: the road folds up the front of the building at the street's end. The truck drives up it and over the roof's round edge, on to another street
// that stands on the roof. The truck and the camera stay level, so the building comes down under them, and its roof after it.
//
// The set is three pieces: the street, the building with the road on its front, and the street on the roof. None changes its shape. Together they turn
// about the truck, by as much as the line through its axles slopes on the road's middle line (marvel-upright-way.ts), so its wheels stay on the road. By the
// time the truck stands on the roof, the second street is where the street of the town has it, and the town is there round it again.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import { LAMP_SITES } from "../atmosphere.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { mulberry32 } from "../rng.ts";
import { Lens, LensGround, lensEase, lensLamp, lensPlots, lensShade, lensStreet, lensStreetGone, lensTree } from "./marvel-lens.ts";
import { UPRIGHT_ARRIVES, UPRIGHT_AXLES, UPRIGHT_CREST, UPRIGHT_EDGE, UPRIGHT_FOLD, UPRIGHT_FOOT, UPRIGHT_HIGH, UPRIGHT_LANDS, UPRIGHT_LEAVES, UPRIGHT_ROOF, UPRIGHT_WALL, uprightLine, uprightWay } from "./marvel-upright-way.ts";
import { LAMP_TALL, PLANT_FROM, PLANT_LINE, PLANT_STEP, STREET_INK, WALK_BACK } from "./marvel-street.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";

const UPRIGHT_HALF = 74, UPRIGHT_STRIP = WALK_BACK;   // m: half the building's width, which carries all of the street on its roof, and half the width of the road up its front with its pavements
const UPRIGHT_COURT = 18;                       // m: the open ground before the building. Houses there would swing past the camera as the truck goes up
const UPRIGHT_UNDER = 16;                       // m: how far the wall and its road go on below the ground, for the moment when the camera passes under it
const UPRIGHT_OVER = 60;                        // m: how much longer than the town's street the one on the roof is, while the town is not seen
const UPRIGHT_FOG = 2.2;                        // how many times as far off the haze is as in the town
const UPRIGHT_STONE = 0xb9a88c, UPRIGHT_TRIM = 0xd8cbb0, UPRIGHT_GLASS = 0x2c3f55, UPRIGHT_DARK = 0x6f6555, UPRIGHT_SLATE = 0x4b5057;

// The building in the frame of the line: x and y from the foot of the fold. The road up it is laid flat first and then carried on to the line.
function* uprightTower(lens: Lens, solid: THREE.Material, seed: number): Generator<void, THREE.Group, void> {
  const root = new THREE.Group(), rnd = mulberry32(seed * 6151 + 5), F = UPRIGHT_FOLD + 0.12, W = UPRIGHT_HALF, S = UPRIGHT_STRIP, top = UPRIGHT_HIGH - UPRIGHT_EDGE, I = STREET_INK, b = new Batch();
  b.boxFaces(2 | 16 | 32, F + 14, (top - UPRIGHT_UNDER) / 2, 0, 28, top + UPRIGHT_UNDER, 2 * W, UPRIGHT_STONE);
  const mid = (W + S + 0.5) / 2, wide = W - S - 0.5;
  for (const s of [-1, 1]) {
    // The kerb of the road up the wall, the plinth, the string courses and the cornice.
    b.span(F - 0.4, UPRIGHT_FOLD * 0.9, s * S, F, top, s * (S + 0.5), UPRIGHT_TRIM);
    for (const [y, h, d] of [[0, 1.2, 0.35], [6.2, 0.6, 0.4], [26.6, 0.5, 0.3], [47.2, 0.5, 0.3], [67.8, 0.5, 0.3], [top - 1.5, 1.7, 0.8]]) b.box(F - d / 2, y + h / 2, s * mid, d, h, wide, UPRIGHT_TRIM);
    for (let z = S + 2.4; z < W - 2; z += 4.1) {
      b.boxFaces(2, F, 3.6, s * z, 0.1, 4.6, 2.6, UPRIGHT_TRIM); b.boxFaces(2, F, 3.6, s * z, 0.16, 4, 2, UPRIGHT_GLASS);
      for (let i = 0; i < 18; i++) {
        const y = 9.2 + i * 4.12; if (y > top - 3.4) break; b.boxFaces(2, F, y, s * z, 0.12, 2.9, 2.2, UPRIGHT_TRIM); b.box(F - 0.14, y - 1.5, s * z, 0.28, 0.22, 2.4, UPRIGHT_TRIM);
        if (rnd() < 0.36) b.aux.z = -2; for (const k of [-0.46, 0.46]) b.boxFaces(2, F, y, s * z + k, 0.18, 2.4, 0.8, UPRIGHT_GLASS); b.aux.z = -1;
      }
    }
    yield;
  }
  // The wedge under the road's fold, which closes it at each side.
  const N = 8, e = S, on = (i: number) => { const [x, y] = uprightLine(UPRIGHT_WALL * i / N); return [x, y - 0.02]; };
  for (let i = 0; i < N; i++) { const p = on(i), q = on(i + 1); for (const s of [-1, 1]) { const n: [number, number, number] = [0, 0, s]; if (s > 0) b.tri(F, 0, e, q[0], q[1], e, p[0], p[1], e, UPRIGHT_DARK, n); else b.tri(F, 0, -e, p[0], p[1], -e, q[0], q[1], -e, UPRIGHT_DARK, n); } }
  root.add(b.build(solid, 0)!); yield;
  // The ground before the building, the road up it, and the roof's slates, which bend over its edge.
  const carry = (p: number[], n: number[]) => { const [x, y, a] = uprightLine(p[0]), c = Math.cos(a), s = Math.sin(a), nx = n[0]; p[0] = x - s * p[1]; p[1] = y + c * p[1]; n[0] = c * nx - s * n[1]; n[1] = s * nx + c * n[1]; };
  const g = new LensGround(), hem = new LensGround(), under = new LensGround(), flat = new LensGround(), things = new Batch(), lamps: number[] = [], cuts = [-UPRIGHT_COURT]; while (cuts[cuts.length - 1] < UPRIGHT_ROOF - 1e-6) { const x = cuts[cuts.length - 1], tight = x < 0 ? 6 : x < UPRIGHT_WALL ? 0.6 : x < UPRIGHT_CREST ? 6 : 1.2, next = [0, UPRIGHT_WALL, UPRIGHT_CREST, UPRIGHT_ROOF].find((v) => v > x + 1e-6)!; cuts.push(Math.min(next, x + tight)); }
  const paved = (g: LensGround, a: number, c: number, kerbs: LensGround) => {
    g.lay(a, -5.55, c, 5.55, 0, I.road, 1);
    for (const s of [-1, 1]) {
      const span = (z0: number, z1: number, y: number, ink: number, kind: number) => g.lay(a, Math.min(s * z0, s * z1), c, Math.max(s * z0, s * z1), y, ink, kind);
      span(5.55, 6, 0, I.gutter, 1); span(6, 6.3, CURB_H + 0.005, I.kerb, 0); span(6.3, S, CURB_H, I.flag, 2); kerbs.curb(a, c, s * 6, -0.05, CURB_H + 0.005, I.kerb);
      if (a >= UPRIGHT_CREST - 1e-6) span(S, W, CURB_H - 0.03, UPRIGHT_SLATE, 0);
    }
  };
  for (let i = 0; i + 1 < cuts.length; i++) paved(g, cuts[i], cuts[i + 1], cuts[i] < UPRIGHT_WALL - 1e-6 ? hem : g);
  // The road straight down the wall behind the fold, which the fold hides from anywhere above the ground.
  paved(under, UPRIGHT_WALL - UPRIGHT_FOLD - UPRIGHT_UNDER, UPRIGHT_WALL, under);
  under.move((p, n) => { const up = p[1], nx = n[0]; p[1] = UPRIGHT_FOLD + p[0] - UPRIGHT_WALL; p[0] = UPRIGHT_FOLD - up; n[0] = -n[1]; n[1] = nx; });
  for (const s of [-1, 1]) flat.lay(-UPRIGHT_COURT, s < 0 ? -W : S, F, s < 0 ? -S : W, CURB_H - 0.03, I.lot, 0);
  for (let x = PLANT_FROM + 3, i = 0; x < UPRIGHT_ROOF - 4; x += PLANT_STEP / 2, i++) for (const s of [-1, 1] as const) if (i % 2 === 0) lensTree(things, g, x, s); else {
    lensLamp(things, g, x, s); const p = [x, CURB_H + LAMP_TALL, s * PLANT_LINE]; carry(p, [0, 1, 0]); lamps.push(...p);
  }
  g.move(carry); hem.move(carry); const stands = things.build(lens.houses, 0)!, P = stands.geometry.getAttribute("position"), M = stands.geometry.getAttribute("normal"), p = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < P.count; i++) { p[0] = P.getX(i); p[1] = P.getY(i); n[0] = M.getX(i); n[1] = M.getY(i); carry(p, n); P.setXY(i, p[0], p[1]); M.setXY(i, n[0], n[1]); }
  stands.geometry.computeBoundingSphere(); root.add(stands, g.build(lens.ground), flat.build(lens.ground), under.build(lens.ground)); const kerbs = hem.build(lens.ground); kerbs.name = "hem"; root.add(kerbs); LAMP_SITES.set(root, lamps);
  return root;
}

export const uprightShow: MarvelMaker = function* (mats, seed) {
  const lens = new Lens(mats), root = new THREE.Group(), set = new THREE.Group(), end = uprightWay.length - MARVEL_MOUTH, slid = UPRIGHT_FOOT + UPRIGHT_ROOF - UPRIGHT_ARRIVES;   // (`slid`: how much farther the truck has driven than its street has gone by)
  const below = yield* lensStreet(lens, seed, { x0: MARVEL_MOUTH, x1: UPRIGHT_FOOT - UPRIGHT_COURT }), tower = yield* uprightTower(lens, mats.solid, seed), above = yield* lensStreet(lens, seed + 101, { x0: UPRIGHT_ARRIVES, x1: end + UPRIGHT_OVER, end });
  tower.position.x = UPRIGHT_FOOT; above.root.position.set(UPRIGHT_FOLD + UPRIGHT_EDGE - UPRIGHT_ROOF + slid, UPRIGHT_HIGH, 0); set.add(below.root, tower, above.root); root.add(set); lens.rest(); const hem = tower.getObjectByName("hem")!;
  const turns = (t: number) => t > UPRIGHT_LEAVES && t < UPRIGHT_LANDS;
  return {
    way: uprightWay, root,
    frame(t, truck, eye, sky) {
      const s = uprightWay.from + truck.rolled - UPRIGHT_FOOT, a = uprightLine(s), f = uprightLine(s + UPRIGHT_AXLES), pitch = Math.atan2(f[1] - a[1], f[0] - a[0]), c = Math.cos(pitch), n = Math.sin(pitch), x = UPRIGHT_FOOT + a[0], up = s >= UPRIGHT_ROOF, on = turns(t);
      lens.shade.value = lensShade(sky); set.rotation.z = -pitch; set.position.set(truck.x - (c * x + n * a[1]), -(-n * x + c * a[1]), 0); if (!on && !up) set.position.set(0, 0, 0); set.updateMatrixWorld(true);
      // (The camera is behind the truck, so as the truck goes up the wall it passes under the ground that the truck has left. That has no underside, and its kerbs would stand alone.)
      hem.visible = n * (eye.x - set.position.x) + c * (eye.y - set.position.y) > 0 && s < UPRIGHT_WALL; below.root.visible = s < 34; tower.visible = s < UPRIGHT_ROOF + 30;
      // (What stands on the roof is behind its edge until the truck is near it.)
      above.root.visible = s > UPRIGHT_CREST - 45; if (above.root.visible) lensPlots(above, -1e4, up ? end : 1e4, false);
    },
    town: (t) => ({ shown: !turns(t), past: t > (UPRIGHT_LEAVES + UPRIGHT_LANDS) / 2 }),
    // The camera goes low behind the truck before the fold, to look along the road wherever it goes.
    camera(t, look) {
      const x = uprightWay.along(t); look.eye.set(x - 7.2, 3.5, MARVEL_LANE - 2.8); look.aim.set(x + 12.8, 1.1, MARVEL_LANE + 4.2); look.fov = 50; look.fog = UPRIGHT_FOG;
      return lensEase((t - UPRIGHT_LEAVES + 2.8) / 2.6) - lensEase((t - UPRIGHT_LANDS - 0.1) / 2.4);
    },
    dispose() { lensStreetGone(below); lensStreetGone(above); LAMP_SITES.delete(tower); tower.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); lens.dispose(); },
  };
};
