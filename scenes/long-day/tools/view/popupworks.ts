// The viewer's pop-up box works subject (tools/view.ts): the pop-up city's landmark
// (src/city-popup/popup-landmark-box-works.ts) on a 42 m block with streets round it, its dock and
// hall drawn as a chunk draws them, the box line running, and the truck coming down the street,
// which opens the hall's panel. The site's frame is the grid block's side 0 (city.ts frontPt),
// centred on the origin: a along +x, n along +z, the dock's street on -z.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import type { Quad } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import type { DockLayout } from "../../src/facilities.ts";
import { PP, PpCards, ppCardMaterial, ppShadowMaterial } from "../../src/city-popup/popup-cards.ts";
import { PpBlocks } from "../../src/city-popup/popup-blocks.ts";
import { PP_PAGE } from "../../src/city-popup/popup-buildings-town.ts";
import { ppAtlasTexture } from "../../src/city-popup/popup-print.ts";
import { BoxWorksFx } from "../../src/city-popup/popup-landmark-box-works.ts";
import { boxWorksDock, buildBoxWorksStatic } from "../../src_world/designs/themes/popup-landmark-box-works.ts";
import { mulberry32 } from "../../src/rng.ts";
import { PCF } from "../../src/city-popup/popup-craft.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

const BXV_ROAD = 4, BXV_PAVE = 3.2, BXV_SPEED = 9, BXV_DT = 1 / 30;
// The site's frame: a from 9 to 51 and n from 0 to 42 across the block.
const bxvP = (a: number, n: number): [number, number] => [a - 30, n - 21];
// A box works' dock as facilities.ts siteLayout lays one out: four bays, the second used.
const BXV_LAYOUT: DockLayout = { kind: "dock", side: 0, deep: false, edge: 12, wall: 14, a0: 11.5, a1: 29.5, bays: [13.75, 18.25, 22.75, 27.25], active: 0, activeBox: 1, stair: "left", look: 0.3 };
let bxvKit: TruckKit | null = null, bxvPainted = false;

// The works with the truck: route=dock (default) drives along the dock's street towards +x, pulls
// past its bay and backs into it; route=pass drives past; route=side drives along the side street
// towards +z (the hall folds along its other line); route=back drives along the back street towards
// -x. Cameras (cam=): wide (across the dock's street, the director's wide shot), dock (nearer,
// level with the platform), line (the box line up close), drop (the belt's end and the pallet it drops onto), carton (the carton over the sheds), top, west and east (the hall from either end),
// back (from the back street), chase (behind the truck).
const bxvSubject: Subject = {
  about: "the pop-up box works on its block with the truck: route=dock|pass|side|back; cam=wide|dock|line|drop|carton|top|west|east|back|chase",
  make(ctx, p) {
    const root = new THREE.Group(), blocks = new PpBlocks(), cards = new PpCards(blocks), page = new Batch(), s = new Batch(), g = new Batch(), y = PP_PAGE.y, h = 21;
    // The table, the streets round the block and their pavements, the yard and the raised base.
    page.box(0, -0.05, 0, 600, 0.1, 600, PP_PAGE.table);
    for (const sgn of [-1, 1]) {
      const m = sgn * (h + BXV_PAVE + BXV_ROAD);
      page.box(0, y * 0.33, m, 600, 0.01, BXV_ROAD * 2, PP_PAGE.road); page.box(m, y * 0.33, 0, BXV_ROAD * 2, 0.01, 600, PP_PAGE.road);
      for (let k = -300; k < 300; k += 6) { page.box(k, y * 0.5, m, 3, 0.01, 0.18, PP_PAGE.dash); page.box(m, y * 0.5, k, 0.18, 0.01, 3, PP_PAGE.dash); }
      page.box(0, y * 0.4, sgn * (h + BXV_PAVE / 2), 2 * h + 2 * BXV_PAVE, 0.01, BXV_PAVE, PP_PAGE.pavement);
      page.box(sgn * (h + BXV_PAVE / 2), y * 0.4, 0, BXV_PAVE, 0.01, 2 * h, PP_PAGE.pavement);
    }
    const span = (a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, col: number) => { const [x0, z0] = bxvP(a0, n0), [x1, z1] = bxvP(a1, n1); g.span(x0, y0, z0, x1, y1, z1, col); };
    span(9, 51, 0, 0.13, 12.02, 42, 0xe6dcc4); span(31, 51, 0, 0.13, 0, 12.02, 0xe6dcc4); span(9, 31, 0, 0.02, 0, 12.02, 0x66655f);
    const pp = { cards, slot: (x: number, z: number, hx: number, hz: number) => blocks.add(false, x, z, hx, hz), at: bxvP };
    buildBoxWorksStatic(s, g, 0, BXV_LAYOUT, bxvP, pp, mulberry32(num(p, "seed", 5)));
    const lamps: number[] = [], quads: Quad[] = [];
    boxWorksDock(s, g, 0, BXV_LAYOUT, bxvP, 3.2, lamps, quads, null);
    PP.page.value = PP_PAGE.top + 0.02;
    root.add(page.build(ctx.mats.solid)!, g.build(ctx.mats.solid)!, s.build(ctx.mats.solid)!, cards.build(ppCardMaterial(), ppShadowMaterial())!);
    const fx = new BoxWorksFx(root); fx.buildAt(bxvP);
    const kit = bxvKit ??= new TruckKit(), model = "box26", truck = new Truck(kit, model);
    root.add(truck.root); PCF.on.value = 1;   // (the truck's paper, as longday.ts gives it in the town: popup-craft.ts)
    // The truck's rear axle and heading at t (heading 0 is +x, pi/2 is -z: three.js's sense).
    const route = p.route ?? "dock", lane = -(h + BXV_PAVE + BXV_ROAD / 2), [bayX] = bxvP(BXV_LAYOUT.bays[BXV_LAYOUT.activeBox], 0);
    const [, dockZ] = bxvP(0, BXV_LAYOUT.edge), S: [number, number] = [bayX + 13, lane], E: [number, number] = [bayX, dockZ - 2.7], K = 9;
    const tIn = (S[0] + 110) / BXV_SPEED, tRev = 8;
    const where = (t: number): [number, number, number] => {
      if (route === "side") return [-(h + BXV_PAVE + BXV_ROAD / 2), -110 + BXV_SPEED * t, -Math.PI / 2];
      if (route === "back") return [110 - BXV_SPEED * t, h + BXV_PAVE + BXV_ROAD / 2, Math.PI];
      if (route === "pass" || t < tIn) return [-110 + BXV_SPEED * t, lane, 0];
      // (Backing in along a curve from S to E, rear first, once stopped for a second.)
      const u0 = Math.min(1, Math.max(0, (t - tIn - 1) / tRev)), u = u0 * u0 * (3 - 2 * u0), v = 1 - u;
      const C1 = [S[0] - K, S[1]], C2 = [E[0], E[1] - K];
      const x = v * v * v * S[0] + 3 * v * v * u * C1[0] + 3 * v * u * u * C2[0] + u * u * u * E[0];
      const z = v * v * v * S[1] + 3 * v * v * u * C1[1] + 3 * v * u * u * C2[1] + u * u * u * E[1];
      const w = Math.min(0.999, Math.max(0.001, u)), q = 1 - w;
      const mx = 3 * q * q * (C1[0] - S[0]) + 6 * q * w * (C2[0] - C1[0]) + 3 * w * w * (E[0] - C2[0]), mz = 3 * q * q * (C1[1] - S[1]) + 6 * q * w * (C2[1] - C1[1]) + 3 * w * w * (E[1] - C2[1]);
      return [x, z, Math.atan2(mz, -mx)];
    };
    const hv = (a: number): [number, number] => [Math.cos(a), -Math.sin(a)];
    // (The panel's state is stepped from the truck's middle, 3 m ahead of its rear axle.)
    const mid = (t: number): [number, number, number] => { const [x, z, a] = where(t), [dx, dz] = hv(a); return [x + dx * 3, z + dz * 3, a]; };
    let last = Infinity;
    const stepTo = (t: number) => {
      if (t < last) { const [x, z, a] = mid(0); blocks.reset(x, z, hv(a)); last = 0; }
      while (last + BXV_DT <= t + 1e-9) { last += BXV_DT; const [x, z, a] = mid(last); blocks.step(last, BXV_DT, x, z, hv(a)); }
      blocks.write(t); PP.state.value = blocks.texture.value;
    };
    const pose = (t: number) => { const [x, z, a] = where(t); truck.distance = BXV_SPEED * t; truck.setPose(x, z, a); truck.update(0, t); return [x, z, a]; };
    const at = new THREE.Vector3();
    return {
      root, focus: new THREE.Vector3(0, 4, 0), size: 25, ground: false, sky: 0xcfe0ee,
      frame(t) { kit.paintLiveries(); truck.popupCard(1); if (!bxvPainted) { PP.atlas.value = ppAtlasTexture(); bxvPainted = true; } pose(t); stepTo(t); PP.time.value = t; fx.update(t); },
      camera(cam, shot, t) {
        const [x, z, a] = pose(t), view = shot.params.cam ?? "wide";
        if (view === "dock") { cam.position.set(-4, 4.5, -32); at.set(-2, 4.5, 0); }
        else if (view === "line") { cam.position.set(9, 4.2, -22); at.set(12, 1.5, -12); }
        else if (view === "drop") { cam.position.set(2.0, 4.6, -18); at.set(4.8, 0.7, -12.5); }
        else if (view === "carton") { cam.position.set(14, 13, -24); at.set(0, 6, 6); }
        else if (view === "top") { cam.position.set(0, 70, 0.01); at.set(0, 0, 0); }
        else if (view === "west") { cam.position.set(-40, 16, 6); at.set(0, 6, 6); }
        else if (view === "east") { cam.position.set(44, 16, 6); at.set(0, 6, 6); }
        else if (view === "back") { cam.position.set(8, 12, 46); at.set(0, 5, 4); }
        else if (view === "chase") { const [dx, dz] = hv(a); cam.position.set(x - dx * 16, 9, z - dz * 16); at.set(x + dx * 20, 2, z + dz * 20); }
        else { cam.position.set(-4, 10, -45); at.set(2, 4.5, 0); }
        cam.up.set(0, 1, 0); cam.lookAt(at);
        return true;
      },
    };
  },
};

export const SUBJECTS_POPUPWORKS: Record<string, Subject> = { popupworks: bxvSubject };
