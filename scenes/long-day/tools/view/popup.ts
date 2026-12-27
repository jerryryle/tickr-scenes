// The viewer's pop-up city subjects (tools/view.ts), for the prototype of the pop-up book city
// (src/city-popup/): a straight street printed on the table, lined both sides with two rows of
// blocks that are panels in the ground folded in half, and a truck driving down it, so the blocks open ahead of it and
// shut behind it.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { mulberry32 } from "../../src/rng.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { SPECS } from "../../src/truckspec.ts";
import { PP, PpCards, ppCardMaterial, ppShadowMaterial } from "../../src/city-popup/popup-cards.ts";
import { PpBlocks } from "../../src/city-popup/popup-blocks.ts";
import { PP_PAGE } from "../../src/city-popup/popup-buildings-town.ts";
import { ppBlock, ppTree } from "../../src_world/designs/themes/popup-buildings-town.ts";
import type { PpCentre, PpRows } from "../../src_world/designs/themes/popup-buildings-town.ts";
import { ppAtlasTexture } from "../../src/city-popup/popup-print.ts";
import { PCF } from "../../src/city-popup/popup-craft.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

const VO_LEN = 320, VO_ROAD = 4, VO_PAVE = 3.2, VO_SPEED = 9, VO_BLOCK = 44, VO_CROSS = 10, VO_DEEP = 36;
let voKit: TruckKit | null = null, voPainted = false;
// (The print's atlas, painted on the first frame, once the canvas class is known.)
const voAtlas = () => { if (!voPainted) { PP.atlas.value = ppAtlasTexture(); voPainted = true; } };

// The street: the table with the roads and pavements printed on it, and either side two rows of
// blocks, each a panel folded in half, with cross streets between them and a tree on the pavement now and then.
function voStreet(cards: PpCards, page: Batch, seed: number) {
  const y = PP_PAGE.y, rnd = mulberry32(seed), W = VO_LEN + 400;
  page.box(0, -0.05, 0, W, 0.1, 400, PP_PAGE.table);
  // (A road along x at z, its pavements either side.)
  const road = (z: number) => {
    page.box(0, y * 0.33, z, W, 0.01, VO_ROAD * 2, PP_PAGE.road);
    for (let x = -W / 2; x < W / 2; x += 6) page.box(x, y * 0.5, z, 3, 0.01, 0.18, PP_PAGE.dash);
    for (const s of [1, -1]) page.box(0, y * 0.33, z + s * (VO_ROAD + VO_PAVE / 2), W, 0.01, VO_PAVE, PP_PAGE.pavement);
  };
  const pitch = VO_DEEP + 2 * (VO_ROAD + VO_PAVE);
  for (let k = -2; k <= 2; k++) road(k * pitch);
  for (let x = -VO_LEN / 2 + VO_BLOCK; x < VO_LEN / 2; x += VO_BLOCK + VO_CROSS) page.box(x + VO_CROSS / 2, y * 0.4, 0, VO_CROSS - 2 * VO_PAVE, 0.01, 400, PP_PAGE.road);
  for (const s of [1, -1] as const) for (let row = 0; row < 2; row++) {
    const z0 = s * (VO_ROAD + VO_PAVE + row * pitch), z1 = z0 + s * VO_DEEP;
    for (let x = -VO_LEN / 2; x + VO_BLOCK <= VO_LEN / 2 + 1; x += VO_BLOCK + VO_CROSS) {
      // (Each block gets mixed rows and corner shops, now and then a fire station on one corner, and
      // a centre piece or none; one block in ten is a park.)
      const pick = rnd(), centres: PpCentre[] = ["clock", "market", "flats", "church", "theatre", "school", "park", null, null];
      ppBlock(cards, x, x + VO_BLOCK, z0, z1, rnd, { rows: "mixed", corners: rnd() < 0.2 ? "fire" : true, centre: centres[Math.floor(pick * centres.length)] });
      if (row === 0) for (let tx = x + 4; tx < x + VO_BLOCK; tx += 7 + rnd() * 8) if (rnd() < 0.5) ppTree(cards, tx, s * (VO_ROAD + VO_PAVE - 0.9), rnd);
    }
  }
}

// The street with a truck driving down it at VO_SPEED from one end (towards +x, or towards -x with
// dir=-1), the blocks opening round it. With stop=1 it pulls up beside a block for VO_DWELL
// seconds and drives on, so the blocks round it show they hold still while it stands. With spin=1
// it stands still in the street's middle and turns its heading round once over the shot, so the
// far blocks show how they change their fold. The blocks' state is stepped from the shot's start
// (popup-blocks.ts), again from the start whenever the time goes back. Cameras: chase (behind and
// above the truck, as the city's camera often is), side (fixed on the near pavement, looking
// across at the far side as the truck passes), ahead (fixed over the road, the truck coming on
// towards it), high (above and behind, over the blocks; over the street's middle with spin=1).
// The fixed ones stand where a truck driving towards +x passes within a shot's first 16 s.
const VO_STOP = -40, VO_DWELL = 8, VO_DT = 1 / 30;
const voStreetSubject: Subject = {
  about: "the pop-up prototype's street (src/city-popup/): a truck drives down a street of folded panels that open round it; seed=, dir=1|-1 which way it drives, stop=1 it pulls up for a while, spin=1 it stands and turns round; cam=chase|side|ahead|high (own camera, chase by default)",
  make(ctx, p) {
    const root = new THREE.Group(), blocks = new PpBlocks(), cards = new PpCards(blocks), page = new Batch();
    voStreet(cards, page, num(p, "seed", 7));
    PP.page.value = PP_PAGE.top + 0.02;
    root.add(page.build(ctx.mats.solid)!, cards.build(ppCardMaterial(), ppShadowMaterial())!);
    const kit = voKit ??= new TruckKit(), model = "box26", truck = new Truck(kit, model); PCF.on.value = 1;   // (the town's paper on the truck: popup-craft.ts)
    root.add(truck.root);
    const d = num(p, "dir", 1) < 0 ? -1 : 1, spin = p.spin === "1", stop = p.stop === "1", lane = -d * VO_ROAD / 2, at = new THREE.Vector3();
    // (How far it has driven by t: with stop=1 it slows to a stand VO_STOP - x0 along over its
    // last 2 s, waits VO_DWELL, and pulls away over 2 s.)
    const x0 = -VO_LEN / 2 + 10, ta = (VO_STOP - x0 - VO_SPEED) / VO_SPEED, odo = (t: number) => {
      if (!stop || t < ta) return VO_SPEED * t;
      if (t < ta + 2) { const u = t - ta; return VO_SPEED * (ta + u - u * u / 4); }
      const u = Math.max(0, t - ta - 2 - VO_DWELL);
      return VO_SPEED * (ta + 1 + (u < 2 ? u * u / 4 : u - 1));
    };
    // (The truck's middle and heading at t.)
    const where = (t: number, secs: number): [number, number, number] => spin ? [0, lane, 2 * Math.PI * t / secs] : [d * (x0 + odo(t)), lane, d > 0 ? 0 : Math.PI];
    const hv = (h: number): [number, number] => [Math.cos(h), -Math.sin(h)];
    let last = Infinity;
    const stepTo = (t: number, secs: number) => {
      if (t < last) { const [x, z, h] = where(0, secs); blocks.reset(x, z, hv(h)); last = 0; }
      while (last + VO_DT <= t + 1e-9) { last += VO_DT; const [x, z, h] = where(last, secs); blocks.step(last, VO_DT, x, z, hv(h)); }
      blocks.write(t); PP.state.value = blocks.texture.value;
    };
    const pose = (t: number, secs: number) => {
      const [x, z, h] = where(t, secs), L = SPECS[model].noseFront / 2;
      truck.distance = spin ? 0 : odo(t); truck.setPose(x - Math.cos(h) * L, z + Math.sin(h) * L, h); truck.update(0, t);
      return x;
    };
    return {
      root, focus: new THREE.Vector3(0, 3, 0), size: 20, ground: false, sky: 0xcfe0ee,
      frame(t, shot) { kit.paintLiveries(); truck.popupCard(1); voAtlas(); pose(t, shot.secs); stepTo(t, shot.secs); PP.time.value = t; },
      camera(cam, shot, t) {
        const x = pose(t, shot.secs), view = shot.params.cam ?? "chase";
        if (view === "side") { cam.position.set(-70, 6, -5.5); at.set(-70, 3, 12); }
        else if (view === "ahead") { cam.position.set(-20, 9, 1); at.set(-90, 1, 0); }
        else if (view === "high") { cam.position.set(x - d * 40, 45, lane - 40); at.set(x + d * 25, 0, lane + 8); }
        else { cam.position.set(x - d * 16, 9, lane + d); at.set(x + d * 30, 0, lane); }
        cam.up.set(0, 1, 0); cam.lookAt(at);
        return true;
      },
    };
  },
};

// One block with a centre piece (piece=tower|hall|vee|tree), roads round it, and the truck driving
// past it along x (line=x: the block folds along z) or along z (line=z: it folds along x), from
// 110 m off to 110 m past, filmed from a fixed corner high across the block from the truck (closer
// with near=1).
const VO_BW = 42, VO_RUN = 110;
const voMechSubject: Subject = {
  about: "one pop-up block with a centre piece and the truck driving past: piece=tower|hall|vee|tree|clock|market|flats|church|theatre|school|park|none, rows=plain|gable|terrace|mixed, corners=1|fire, line=x|z (the street it drives along), near=1 its camera closer, cam=front|corner|top|tower (fixed close views); its own camera",
  make(ctx, p) {
    const root = new THREE.Group(), blocks = new PpBlocks(), cards = new PpCards(blocks), page = new Batch(), y = PP_PAGE.y, h = VO_BW / 2;
    page.box(0, -0.05, 0, 600, 0.1, 600, PP_PAGE.table);
    for (const sgn of [-1, 1]) {
      const m = sgn * (h + VO_PAVE + VO_ROAD);
      page.box(0, y * 0.33, m, 600, 0.01, VO_ROAD * 2, PP_PAGE.road); page.box(m, y * 0.33, 0, VO_ROAD * 2, 0.01, 600, PP_PAGE.road);
      for (let k = -300; k < 300; k += 6) { page.box(k, y * 0.5, m, 3, 0.01, 0.18, PP_PAGE.dash); page.box(m, y * 0.5, k, 0.18, 0.01, 3, PP_PAGE.dash); }
      page.box(0, y * 0.4, sgn * (h + VO_PAVE / 2), VO_BW + 2 * VO_PAVE, 0.01, VO_PAVE, PP_PAGE.pavement);
      page.box(sgn * (h + VO_PAVE / 2), y * 0.4, 0, VO_PAVE, 0.01, VO_BW, PP_PAGE.pavement);
    }
    ppBlock(cards, -h, h, -h, h, mulberry32(num(p, "seed", 11)), { centre: (p.piece === "none" ? null : p.piece ?? "tower") as PpCentre, rows: (p.rows ?? "plain") as PpRows, corners: p.corners === "fire" ? "fire" : p.corners === "1" });
    PP.page.value = PP_PAGE.top + 0.02;
    root.add(page.build(ctx.mats.solid)!, cards.build(ppCardMaterial(), ppShadowMaterial())!);
    const kit = voKit ??= new TruckKit(), model = "box26", truck = new Truck(kit, model); PCF.on.value = 1;   // (the town's paper on the truck: popup-craft.ts)
    root.add(truck.root);
    const alongZ = p.line === "z", lane = -(h + VO_PAVE + VO_ROAD) - VO_ROAD / 2 * (alongZ ? -1 : 1), at = new THREE.Vector3();
    // (The truck's middle and heading at t: along x at z = lane, or along z at x = lane.)
    const where = (t: number): [number, number, number] => {
      const u = -VO_RUN + VO_SPEED * t;
      return alongZ ? [lane, u, -Math.PI / 2] : [u, lane, 0];
    };
    const hv = (a: number): [number, number] => [Math.cos(a), -Math.sin(a)];
    let last = Infinity;
    const stepTo = (t: number) => {
      if (t < last) { const [x, z, a] = where(0); blocks.reset(x, z, hv(a)); last = 0; }
      while (last + VO_DT <= t + 1e-9) { last += VO_DT; const [x, z, a] = where(last); blocks.step(last, VO_DT, x, z, hv(a)); }
      blocks.write(t); PP.state.value = blocks.texture.value;
    };
    const pose = (t: number) => {
      const [x, z, a] = where(t), L = SPECS[model].noseFront / 2;
      truck.distance = VO_SPEED * t; truck.setPose(x - Math.cos(a) * L, z + Math.sin(a) * L, a); truck.update(0, t);
    };
    return {
      root, focus: new THREE.Vector3(0, 6, 0), size: 25, ground: false, sky: 0xcfe0ee,
      frame(t) { kit.paintLiveries(); truck.popupCard(1); voAtlas(); pose(t); stepTo(t); PP.time.value = t; },
      camera(cam, shot, t) {
        pose(t);
        const k = shot.params.near === "1" ? 0.55 : 1, view = shot.params.cam;
        if (view === "front") { cam.position.set(4, 7, -(h + 16)); at.set(4, 5, -h + 4); }          // (the -z street's row, from across the street)
        else if (view === "corner") { cam.position.set(h + 14, 9, -(h + 14)); at.set(h - 5, 5, -h + 5); }   // (the +x -z corner)
        else if (view === "top") { cam.position.set(0, 60, 0.01); at.set(0, 0, 0); }
        else if (view === "tower") { cam.position.set(20, 15, -30); at.set(0, 10, 0); }       // (the centre piece up close, its top in frame)
        else if (alongZ) cam.position.set(52 * k, 30 * k, 30 * k); else cam.position.set(30 * k, 30 * k, 52 * k);
        if (!view || view === "near") at.set(0, 4, 0); cam.up.set(0, 1, 0); cam.lookAt(at);
        return true;
      },
    };
  },
};

export const SUBJECTS_POPUP: Record<string, Subject> = { popupstreet: voStreetSubject, popupmech: voMechSubject };
