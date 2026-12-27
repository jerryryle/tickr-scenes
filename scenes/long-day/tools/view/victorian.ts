// The viewer's Victorian subjects (tools/view.ts): Ravensgate's buildings, people, traffic, street
// pieces and goods, each on the stage on its own.
//
// The buildings and street pieces are drawn in the frame their source draws them in (the street
// along x at z < 0, the fronts facing -z) and turned a quarter so that their fronts face the
// viewer's +x. They use the city's own facade material (facade.ts), whose atlas is painted on the
// first frame (ctx.mats.facade), so their windows and gas lamps light after dark as the city's do
// (NIGHT_GLOW, which the viewer sets with night=1). By day a building stands before the city's
// spires backdrop (backdrop.ts) unless spires=0. Several subjects have named views of their own
// (cam=...), which put the camera where the old one-off viewers did; given h or ly, a named view
// takes those as its eye's and its target's heights, and given d as its distance.
import "../../src/city-whimsy/whimsy-landmark-knitting-works.ts";   // (first, as the whimsy palette must load before victorian-vehicles.ts takes its rig type from whimsyvehicles.ts)
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { mulberry32 } from "../../src/rng.ts";
import { FACADE, FACADE_GRID, FACADE_KINDS, FACADE_TILE } from "../../src/facadetiles.ts";
import { Backdrop } from "../../src/backdrop.ts";
import { STYLE_VICTORIAN } from "../../src/city-victorian/victorian-style.ts";
import { VIC } from "../../src/city-victorian/victorian-buildings-town.ts";
import { VIC_STREET, vicBackYard, vicCorner, vicGate, vicLot, vicPlanter, vicShed, vicSquare, vicTower, vicWorks, vicYard } from "../../src_world/designs/themes/victorian-buildings-town.ts";
import type { VicDistrict, VicRect } from "../../src_world/designs/themes/victorian-buildings-town.ts";
import { Figures } from "../../src/figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, VIC_PARASOLS, VIC_UMBRELLAS, walkSwing } from "../../src/bodies.ts";
import type { Body, VicDress, VicHat } from "../../src/bodies.ts";
import { CARTER_DRIVER, CARTER_MATE, Character, DRIVER_LOOK, HIP_Y, restPose, seatedPose, walkPose, WORKER_LOOK } from "../../src/character.ts";
import { CURB_H } from "../../src/grid.ts";
import { vicRigs } from "../../src/city-victorian/victorian-vehicles.ts";
import { makeLampMaterial, setSignalTime } from "../../src/signallamps.ts";
import { vicBench, vicBollard, vicCabShelter, vicDustBin, vicConstable, vicHitchPost, vicLamp, vicNewsStand, vicPillarBox, vicSignal, vicStreetPump, vicTrough } from "../../src_world/designs/themes/victorian-street.ts";
import { vicFingerPost } from "../../src/city-victorian/victorian-street.ts";
import type { FurniturePiece } from "../../src/decor.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { VIC_CARGO } from "../../src/cargo.ts";
import { num } from "./subject.ts";
import type { Built, Subject, View, ViewCtx } from "./subject.ts";

const VV_SKY = 0x8aa4bc, VV_Y0 = 0.15, VV_FLAGS = 0x8f8a80;
const vvNoDoor = () => {};

// ---- shared: the backdrop and the named views ---------------------------------------------------

// The spires backdrop, built on first use, and a backdrop that draws it behind a subject.
let vvBackdrop: Backdrop | null = null;
function vvSpires(): Backdrop { if (!vvBackdrop) { vvBackdrop = new Backdrop(); vvBackdrop.build(STYLE_VICTORIAN, 7); } return vvBackdrop; }
function vvSpiresBehind(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera) { const bd = vvSpires(); bd.sync(cam); r.render(bd.scene, bd.camera); }

// A named view as [eye, target, fov], both points in the subject's root's frame, and a set of
// them each computed from the shot's parameters, as the viewer takes them (subject.ts View).
type VVView = [number, number, number, number, number, number, number];
type VVViews = Record<string, (p: Record<string, string>) => VVView>;
const vvView = (v: VVView): View => ({ eye: [v[0], v[1], v[2]], at: [v[3], v[4], v[5]], fov: v[6] });
function vvViews(views: VVViews): Built["views"] {
  return Object.fromEntries(Object.entries(views).map(([k, f]) => [k, (p: Record<string, string>) => vvView(f(p))]));
}

// A Victorian model: what `draw` puts in the facade batch `s` and the ground batch `g`, in its
// source's frame, turned so that its front (-z there) faces +x. `views` are its named views. By
// day it stands before the spires unless spires=0.
function vvModel(about: string, draw: (s: Batch, g: Batch, p: Record<string, string>, ctx: ViewCtx, root: THREE.Group) => void, views: VVViews = {}, turn = true, spires = true): Subject {
  return {
    about,
    make(ctx, p) {
      const s = new Batch(), g = new Batch(), root = new THREE.Group();
      draw(s, g, p, ctx, root);
      const gm = g.build(ctx.mats.solid), sm = s.build(ctx.mats.facade());
      if (gm) root.add(gm); if (sm) root.add(sm);
      if (turn) root.rotation.y = -Math.PI / 2;
      root.updateMatrix(); root.updateMatrixWorld(true);
      // (Framed by the buildings alone where there are any: the street round them runs on.)
      const box = new THREE.Box3().setFromObject(sm ?? root), sphere = box.getBoundingSphere(new THREE.Sphere());
      return {
        root, focus: sphere.center, size: sphere.radius, sky: VV_SKY, views: vvViews(views),
        backdrop: spires && p.spires !== "0" ? vvSpiresBehind : undefined,
      };
    },
  };
}
// The street every building faces: setts along x at z < 0 from x0 to x1, a flagged pavement
// along its far side.
function vvStreet(g: Batch, x0: number, x1: number) {
  g.box((x0 + x1) / 2, 0.0, -12, x1 - x0, 0.04, 12, VIC_STREET.asphalt);
  g.box((x0 + x1) / 2, 0.075, -3, x1 - x0, 0.15, 6, VIC_STREET.sidewalk);
}
// (A seed whose first draws satisfy `ok`: to show a given kind of a function that picks its kind
// from its draws.)
function vvSeed(ok: (r: () => number) => boolean, from = 1): number { for (let k = from; ; k++) if (ok(mulberry32(k))) return k; }
const vvFirst = (lo: number, hi: number) => (r: () => number) => { const v = r(); return v >= lo && v < hi; };

// ---- buildings ----------------------------------------------------------------------------------

// Each district's run of lots, as the old viewer laid them: lots, their widths, depth, seed and
// downtown's height there (hs), and how far its view from above stands back.
const VV_RUNS: Record<VicDistrict, { n: number; w: [number, number]; d: number; seed: number; hs: number; above: number }> = {
  residential: { n: 7, w: [9, 12], d: 11, seed: 3, hs: 0.6, above: 26 },
  commercial: { n: 6, w: [8, 14], d: 13, seed: 5, hs: 0.6, above: 26 },
  downtown: { n: 4, w: [16, 26], d: 15, seed: 7, hs: 0.9, above: 34 },
  industrial: { n: 3, w: [18, 30], d: 17, seed: 11, hs: 0.6, above: 30 },
  park: { n: 3, w: [7, 9], d: 6, seed: 13, hs: 0.6, above: 14 },
};
function vvRunOf(p: Record<string, string>) {
  const district = (p.district ?? "residential") as VicDistrict, R = VV_RUNS[district];
  if (!R) throw new Error(`view: no district "${p.district}"; the districts are: ${Object.keys(VV_RUNS).join(", ")}`);
  const rr = mulberry32(num(p, "seed", R.seed)), ws: number[] = [];
  for (let i = 0; i < num(p, "n", R.n); i++) ws.push(R.w[0] + (R.w[1] - R.w[0]) * rr());
  return { district, R, ws, len: ws.reduce((a, b) => a + b, 0) };
}
const vvLots = vvModel(
  "a run of a district's lots on a street (vicLot): district=residential|commercial|downtown|industrial|park n= (lots) seed= d= (depth) hs=; cam=street along= (m from its start) | cam=above",
  (s, g, p) => {
    const { district, R, ws, len } = vvRunOf(p), d = num(p, "depth", R.d), seed = num(p, "seed", R.seed), hs = num(p, "hs", R.hs);
    vvStreet(g, -40, len + 40);
    let x = 0;
    ws.forEach((w, i) => {
      g.box(x + w / 2, VV_Y0 - 0.01, d / 2, w, 0.02, d, VIC_STREET.pavers);
      vicLot(s, { x0: x + 0.3, z0: 0.4, x1: x + w - 0.3, z1: d - 0.3 }, VV_Y0, district, hs, STYLE_VICTORIAN.walls[district === "park" ? "commercial" : district], mulberry32(seed * 31 + i), vvNoDoor);
      x += w;
    });
  },
  {
    street: (p) => { const xa = num(p, "along", 14), d = num(p, "d", 18); return [xa - d, num(p, "h", 2.2), -13, xa + 4, num(p, "ly", 5), 4, 40]; },
    above: (p) => { const { R, len } = vvRunOf(p), d = num(p, "d", R.above), xm = len / 2; return [xm - d * 0.7, d * 0.75, 6 - d, xm, 3, 6, 40]; },
  },
);
// The block middles: each kind's site and how it is drawn.
const VV_MIDDLES: Record<string, [number, number, (s: Batch, b: VicRect, seed: number) => void]> = {
  church: [36, 24, (s, b, k) => vicTower(s, b, VV_Y0, 0.8, STYLE_VICTORIAN.walls.downtown, mulberry32(vvSeed(vvFirst(0, 0.42), k)))],
  townhall: [38, 26, (s, b, k) => vicTower(s, b, VV_Y0, 0.8, STYLE_VICTORIAN.walls.downtown, mulberry32(vvSeed(vvFirst(0.42, 0.7), k)))],
  grand: [40, 28, (s, b, k) => vicTower(s, b, VV_Y0, 0.8, STYLE_VICTORIAN.walls.downtown, mulberry32(vvSeed(vvFirst(0.7, 1), k)))],
  chapel: [11, 9, (s, b, k) => vicTower(s, b, VV_Y0, 0.8, STYLE_VICTORIAN.walls.downtown, mulberry32(vvSeed(vvFirst(0, 0.4), k)))],
  // (vicWorks' fourth draw makes it a mill.)
  warehouse: [34, 22, (s, b, k) => vicWorks(s, b, VV_Y0, 8, 0x8a3e2c, mulberry32(vvSeed((r) => { r(); r(); r(); return r() >= 0.45; }, k)))],
  mill: [34, 22, (s, b, k) => vicWorks(s, b, VV_Y0, 8, 0x9a4a34, mulberry32(vvSeed((r) => { r(); r(); r(); return r() < 0.45; }, k)))],
};
const vvMiddle = vvModel(
  "a block's middle building on its own site (vicTower, vicWorks): kind=church|townhall|grand|chapel|warehouse|mill seed= (the first seed tried for that kind)",
  (s, g, p) => {
    const M = VV_MIDDLES[p.kind ?? "church"];
    if (!M) throw new Error(`view: no block middle "${p.kind}"; the kinds are: ${Object.keys(VV_MIDDLES).join(", ")}`);
    const [w, d, draw] = M;
    g.box(0, VV_Y0 - 0.01, 0, w + 4, 0.02, d + 4, VIC_STREET.pavers);
    draw(s, { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 }, num(p, "seed", 1));
  },
);
// What else stands in a block: a yard, back yards, a shed, a garden square, tree guards.
const vvYard = vvModel(
  "what stands in a block besides buildings: kind=yard|backyards|shed|square|planters; seed=, n= (back yards, planters), big=0 (a small square)",
  (s, g, p) => {
    const kind = p.kind ?? "yard", seed = num(p, "seed", 21), n = num(p, "n", 3);
    if (kind === "yard") { g.box(0, VV_Y0 - 0.01, 0, 26, 0.02, 18, VIC.flag); vicYard(s, 26, 18, VV_Y0, mulberry32(seed)); }
    else if (kind === "backyards") for (let i = 0; i < n; i++) {
      const n0 = s.mark(), m0 = g.mark();
      vicBackYard(s, g, -2.6, 0, 2.6, 9, VV_Y0, STYLE_VICTORIAN.grass, mulberry32(seed + 9 + i));
      s.transformFrom(n0, { ox: (i - (n - 1) / 2) * 5.4, oz: 0, rot: 0 }); g.transformFrom(m0, { ox: (i - (n - 1) / 2) * 5.4, oz: 0, rot: 0 });
    }
    else if (kind === "shed") { g.box(0, VV_Y0 - 0.01, 0, 6, 0.02, 6, VIC.flag); vicShed(s, VV_Y0, 0xb8a27a, mulberry32(seed)); }
    else if (kind === "square") { const big = p.big !== "0"; vicSquare(s, g, big ? 36 : 20, big ? 24 : 14, VV_Y0, big, STYLE_VICTORIAN.grass, mulberry32(seed)); }
    else if (kind === "planters") { g.box(0, VV_Y0 - 0.01, 0, n * 4 + 2, 0.02, 3, VIC_STREET.sidewalk); for (let i = 0; i < n; i++) { const n0 = s.mark(); vicPlanter(s, VV_Y0); s.transformFrom(n0, { ox: (i - (n - 1) / 2) * 4, oz: 0, rot: 0 }); } }
    else throw new Error(`view: no vicyard kind "${kind}"`);
  },
);
const vvGate = vvModel("the toll gate across the road into the city (vicGate)", (s, g) => {
  g.box(0, 0.0, 0, 60, 0.04, 18, VIC_STREET.asphalt);
  vicGate(s, 0, 0, 1, 0, 9 + 1.6, 0);
}, {}, false);
// The corner buildings by their kind: the range of vicCorner's first draw that gives it.
const VV_CORNERS: Record<string, Record<string, [number, number]>> = {
  residential: { house: [0.32, 1], shop: [0, 0.2], pub: [0.2, 0.32] },
  commercial: { pub: [0, 0.4], shop: [0.4, 0.85], bank: [0.85, 1] },
  downtown: { bank: [0, 0.45], pub: [0.45, 0.7], shop: [0.7, 1] },
};
const vvCorner = vvModel(
  "a corner building where two streets meet, a lot of its row beside it (vicCorner): district=residential|commercial|downtown kind=house|shop|pub|bank seed=; cam=street",
  (s, g, p) => {
    const district = (p.district ?? "residential") as "residential" | "commercial" | "downtown", kinds = VV_CORNERS[district];
    if (!kinds) throw new Error(`view: no corner district "${p.district}"`);
    const kind = p.kind ?? Object.keys(kinds)[0], range = kinds[kind];
    if (!range) throw new Error(`view: a ${district} corner is one of: ${Object.keys(kinds).join(", ")}`);
    const seed = num(p, "seed", 50), row = 700 + seed, D = district === "downtown" ? 15 : district === "commercial" ? 13 : 11, walls = STYLE_VICTORIAN.walls[district];
    g.box(-15, 0.0, -12, 42, 0.04, 12, VIC_STREET.asphalt); g.box(12, 0.0, 4, 12, 0.04, 44, VIC_STREET.asphalt);
    g.box(-15, 0.075, -3, 42, 0.15, 6, VIC_STREET.sidewalk); g.box(3, 0.075, 10, 6, 0.15, 32, VIC_STREET.sidewalk);
    g.box(-15, VV_Y0 - 0.01, 13, 42, 0.02, 26, district === "residential" ? STYLE_VICTORIAN.grass : VIC_STREET.pavers);
    vicCorner(s, [[-D + 0.04, D], [-0.4, D - 0.04], [-0.4, 0.4], [-D + 0.04, 0.4]], VV_Y0, district, 0.8, walls, mulberry32(vvSeed(vvFirst(range[0], range[1]), seed)), vvNoDoor, row);
    vicLot(s, { x0: -D - 10 + 0.3, z0: 0.4, x1: -D - 0.3, z1: D - 0.3 }, VV_Y0, district, 0.8, walls, mulberry32(row * 3), vvNoDoor, row);
  },
  { street: (p) => [16, num(p, "h", 2.2), -20, -6, num(p, "ly", 6), 6, 40] },
);
// The spires backdrop alone, round the horizon, from its middle at eye height looking az degrees
// round from +x toward -z and a little up.
const vvSpiresSubject: Subject = {
  about: "the Victorian city's spires backdrop round the horizon (backdrop.ts), alone: az= which way to look",
  make() {
    return {
      root: new THREE.Group(), focus: new THREE.Vector3(0, 2, 0), size: 1, ground: false, sky: VV_SKY, backdrop: vvSpiresBehind,
      camera(cam, shot) {
        const a = num(shot.params, "az", 35) * Math.PI / 180;
        cam.position.set(Math.cos(a) * 100, 2, -Math.sin(a) * 100); cam.up.set(0, 1, 0); cam.lookAt(0, 12, 0);
        return true;
      },
    };
  },
};
// The facade atlas's Victorian tiles, flat: each kind's four variants at half size, twelve a page.
const VV_TILE_KINDS = [FACADE.VICT_SASH, FACADE.VICT_DOOR, FACADE.VICT_SHOP, FACADE.VICT_SHOPWIN, FACADE.VICT_GOTHIC, FACADE.VICT_GRAND, FACADE.VICT_MILL, FACADE.VICT_WAREHOUSE];
const vvFacades: Subject = {
  about: "the facade atlas's Victorian tiles, flat (src_world/art/facade.ts): page=0..2 (twelve tiles each), mask=1 their masks",
  make(ctx) {
    ctx.atlas();   // (asked for now, so the viewer paints it before the first frame's draw)
    return {
      root: new THREE.Group(), focus: new THREE.Vector3(), size: 1,
      draw(c, s) {
        const atlas = ctx.atlas()!, page = num(s.params, "page", 0), src = s.params.mask === "1" ? atlas.mask : atlas.colour;
        c.fillStyle = "#3a6a9a"; c.fillRect(0, 0, 384, 128);
        const ids = VV_TILE_KINDS.flatMap((kind) => [0, 1, 2, 3].map((v) => kind + FACADE_KINDS * v)).slice(page * 12, page * 12 + 12);
        ids.forEach((id, i) => c.drawImage(src, (id % FACADE_GRID) * FACADE_TILE, Math.floor(id / FACADE_GRID) * FACADE_TILE, FACADE_TILE, FACADE_TILE, (i % 6) * 64, Math.floor(i / 6) * 64, 64, 64));
        return true;
      },
    };
  },
};

// ---- people -------------------------------------------------------------------------------------

// The line-up: each dress in its own colours (shirt: the coat or bodice; pants: the trousers or
// skirt; coat: the waistcoat, apron or shawl), with a hat and a parasol here and there.
const VV_LINEUP: (Partial<Body> & { dress: VicDress; vicHat?: VicHat })[] = [
  { dress: "frock", shirt: 0x1e1e24, pants: 0x4a4844, coat: 0x7a2a2a },
  { dress: "sack", shirt: 0x4a4236, pants: 0x5e5646, coat: 0xa08a5a },
  { dress: "sack", vicHat: "top", shirt: 0x283244, pants: 0x2a2a2c, coat: 0x2a2a2a },
  { dress: "cap", shirt: 0x3a3226, pants: 0x34302a },
  { dress: "sleeves", shirt: 0xece6da, pants: 0x3a3a42, coat: 0x3a4a3a },
  { dress: "woman", vicHat: "bonnet", shirt: 0x2a3a5a, pants: 0x2a3a5a, hat: 0xd8c08a },
  { dress: "woman", vicHat: "wide", shirt: 0x8a7a9a, pants: 0x8a7a9a, hat: 0xe8e0d0, parasol: VIC_PARASOLS[1] },
  { dress: "woman", vicHat: "bonnet", shirt: 0x7a2a32, pants: 0x5a2a4a, coat: 0xc8b89a, hat: 0x2a2a2a },
  { dress: "woman", vicHat: "none", shirt: 0x3a5a4a, pants: 0x6a5a3a, coat: 0x8a3a3a },
  { dress: "boy", s: 0.62, shirt: 0x4a4238, pants: 0x34302a, hat: 0x3a3a3a },
  { dress: "girl", s: 0.6, shirt: 0x9a6a4a, pants: 0x8a3a2a },
  { dress: "bobby", shirt: 0, pants: 0 },
];
const VV_GAP = 1.1;
// Figures in Victorian dress: FIG_STYLE.theme === "victorian" is set only while they are drawn.
function vvFigures(F: Figures, draw: () => void) {
  const was = FIG_STYLE.theme; FIG_STYLE.theme = "victorian";
  try { F.begin(); draw(); F.end_(); } finally { FIG_STYLE.theme = was; }
}
// The line-up's i'th person: standing at (x, z) facing yaw, or walking along it at phase ph.
function vvLineupPerson(F: Figures, i: number, x: number, z: number, yaw: number, walk: boolean, ph: number, over: Partial<Body> = {}) {
  const base = { skin: SKINS[i % SKINS.length], hair: HAIRS[(i * 2) % HAIRS.length], ...VV_LINEUP[i % VV_LINEUP.length], ...over } as Body;
  if (!walk) { F.person({ ...base, x, z, yaw, arms: [0.05, -0.05] }); return; }
  const w = walkSwing(ph + i * 0.7);
  F.person({ ...base, x, z, yaw, y: CURB_H + w.bob, legs: w.legs, arms: w.arms });
}
// The crowd: n people dressed from their own colours, as the scene's walkers are, walking each
// way along x, one with an umbrella.
function vvCrowd(F: Figures, n: number, seed: number, z: number, ph: number) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const s = rnd() < 0.15 ? 0.62 : 1, w = walkSwing(ph * (s < 1 ? 1.2 : 1) + i), umb = i === 3;
    F.person({ x: i * 0.95, z, yaw: i % 2 ? 0 : Math.PI, s, y: CURB_H + w.bob, legs: w.legs, arms: umb ? [w.arms[0], 0.55] : w.arms, fore: umb ? [w.arms[0], 2.2] : undefined,
      shirt: SHIRTS[Math.floor(rnd() * SHIRTS.length)], pants: PANTS[Math.floor(rnd() * PANTS.length)], skin: SKINS[Math.floor(rnd() * SKINS.length)], hair: HAIRS[Math.floor(rnd() * HAIRS.length)], parasol: VIC_PARASOLS[i % VIC_PARASOLS.length] });
    if (umb) { const hd = F.handR; F.umbrella(hd[0], F.head[1] + 0.42 * s, hd[2], hd, VIC_UMBRELLAS[0], 0, Math.PI / 4); }
  }
}
// A crew member in the carter's dress (period) or the modern one, and how he is posed at time t:
// rest standing, walking in place, or seated on a crate.
type VVPose = "rest" | "walk" | "seat";
function vvCarter(ctx: ViewCtx, mate: boolean, period: boolean) {
  const c = new Character(ctx.mats.solid, mate ? WORKER_LOOK : DRIVER_LOOK, false, mate ? CARTER_MATE : CARTER_DRIVER); c.period = period; return c;
}
function vvPoseCarter(c: Character, pose: VVPose, t: number, x: number, z: number, yaw: number) {
  c.apply(pose === "walk" ? walkPose(t * 0.8, restPose()) : pose === "seat" ? seatedPose(restPose(), 0) : restPose());
  c.root.position.set(x, pose === "seat" ? CURB_H + 0.56 - HIP_Y : CURB_H, z);
  c.root.rotation.y = yaw;
}
// A person subject: flagstones under them, and their pose drawn each frame.
function vvPeople(about: string, w: number, d: number, focus: THREE.Vector3, size: number, setup: (ctx: ViewCtx, root: THREE.Group, g: Batch, p: Record<string, string>) => (t: number) => void, views: VVViews = {}): Subject {
  return {
    about,
    make(ctx, p) {
      const root = new THREE.Group(), g = new Batch();
      g.box(focus.x, CURB_H / 2, focus.z, w, CURB_H, d, VV_FLAGS);
      const pose = setup(ctx, root, g, p);
      root.add(g.build(ctx.mats.solid)!); root.updateMatrix();
      return {
        root, focus, size, sky: 0x9aaec0,
        frame: (t) => pose(t), views: vvViews(views),
      };
    },
  };
}
const vvPerson = vvPeople(
  "one of Ravensgate's people (figure.ts vicPerson): i=0..11 the line-up's dress (frock, sack, top hat, cap, sleeves, four women, boy, girl, bobby), dress= hat= to change it; walk=1 walking in place",
  3, 3, new THREE.Vector3(0, 0.9, 0), 1.1,
  (_ctx, root, _g, p) => {
    const F = new Figures(root as unknown as THREE.Scene, _ctx.mats.solid, 200), i = num(p, "i", 0), walk = p.walk === "1";
    const over: Partial<Body> = {}; if (p.dress) over.dress = p.dress as VicDress; if (p.hat) over.vicHat = p.hat as VicHat;
    return (t) => vvFigures(F, () => vvLineupPerson(F, i, 0, 0, 0, walk, t * 1.3 - i * 0.7, over));
  },
);
const vvCrowdSubject = vvPeople(
  "a crowd of Ravensgate's walkers dressed from their own colours, as the scene's are (figure.ts): n= seed=",
  16, 3, new THREE.Vector3(6.2, 0.9, 0), 7,
  (ctx, root, _g, p) => {
    const F = new Figures(root as unknown as THREE.Scene, ctx.mats.solid, 3000), n = num(p, "n", 14), seed = num(p, "seed", 7);
    return (t) => vvFigures(F, () => vvCrowd(F, n, seed, 0, t * 1.3));
  },
);
const vvCarterSubject = vvPeople(
  "one of the crew (character.ts): mate=1 the mate (else the driver), period=0 modern dress (else the carter's), pose=rest|walk|seat (on a crate)",
  3, 3, new THREE.Vector3(0, 0.9, 0), 1.1,
  (ctx, root, g, p) => {
    const c = vvCarter(ctx, p.mate === "1", p.period !== "0"), pose = (p.pose ?? "rest") as VVPose; root.add(c.root);
    if (pose === "seat") g.box(-0.05, 0.25 + CURB_H, 0, 0.4, 0.5, 1.2, 0x5a3a22);
    return (t) => vvPoseCarter(c, pose, t, 0, 0, 0);
  },
);
// The old viewer's whole set: the line-up standing (z 0) and walking (z 1.5), the crowd (z 3), and
// the crew beside them, seen from its ten views.
const VV_LINEUP_VIEWS: Record<string, VVView> = {
  men: [2.2, 1.5, -3.2, 2.2, 1.0, 0, 46], women: [7.1, 1.5, -3.2, 7.1, 1.0, 0, 46], children: [11.6, 1.4, -3.4, 12.6, 0.9, 0, 50],
  side: [-3, 1.2, 1.5, 6, 1.0, 1.5, 36], crowd: [6.5, 1.6, -6.5, 6.5, 1.0, 3, 40], crew: [15.6, 1.4, -3.6, 15.6, 0.9, 0.8, 46],
  street: [8, 4, -12, 8, 1.0, 1.5, 34], chase: [8, 9, -20, 8, 1.0, 1.5, 30], rows: [4, 1.7, -3, 7, 1.0, 1.5, 50], behind: [14.5, 2.2, 4, 14.5, 1.0, 0, 44],
};
const vvLineup = vvPeople(
  "every Victorian dress standing and walking, a crowd behind and the crew beside them: cam=men|women|children|side|crowd|crew|street|chase|rows|behind",
  40, 12, new THREE.Vector3(8, 0.9, 2), 10,
  (ctx, root, g) => {
    g.box(8, -0.05, -8, 40, 0.1, 8, 0x5a524a);                   // (the setts)
    g.box(17.6, 0.25 + CURB_H, 1.75, 1.2, 0.5, 0.4, 0x5a3a22);   // (a crate to sit on)
    const F = new Figures(root as unknown as THREE.Scene, ctx.mats.solid, 3000);
    const crew: [Character, VVPose, number, number][] = ([[false, true, "rest", 14, 0], [true, true, "rest", 15.1, 0], [false, true, "walk", 14, 1.6], [true, true, "walk", 15.1, 1.6], [false, false, "rest", 16.4, 0], [false, true, "seat", 17.6, 1.7]] as const)
      .map(([mate, period, pose, x, z]) => { const c = vvCarter(ctx, mate, period); root.add(c.root); return [c, pose, x, z]; });
    return (t) => {
      const ph = t * 1.3;
      vvFigures(F, () => {
        VV_LINEUP.forEach((_, i) => { vvLineupPerson(F, i, i * VV_GAP, 0, Math.PI / 2 - 0.25, false, ph); vvLineupPerson(F, i, i * VV_GAP, 1.5, 0, true, ph); });
        vvCrowd(F, 14, 7, 3, ph);
      });
      for (const [c, pose, x, z] of crew) vvPoseCarter(c, pose, t, x, z, pose === "walk" ? 0 : pose === "seat" ? Math.PI / 2 : Math.PI / 2 - 0.25);
    };
  },
  Object.fromEntries(Object.entries(VV_LINEUP_VIEWS).map(([k, v]) => [k, () => v])),
);

// ---- traffic ------------------------------------------------------------------------------------

// A stride's length (m) for each rig, so copies a third of one apart show three points in it.
const VV_STRIDE: Record<string, number> = { hansom: 1.6, growler: 1.6, omnibus: 1.6, dray: 1.8, coster: 1.0, coalcart: 1.7, horseback: 1.6, pennyfarthing: 4.4, traction: 1.4 };
const vvRide: Subject = {
  about: "a Victorian traffic rig on a cobbled street (victorian-vehicles.ts): id=hansom|growler|omnibus|dray|coster|coalcart|horseback|pennyfarthing|traction; copies=n a third of its stride apart, its tints in turn; go=1 driving by over 3 s; cam=row|close|clip",
  make(ctx, p) {
    const rig = vicRigs().find((r) => r.id === (p.id ?? "hansom"));
    if (!rig) throw new Error(`view: no rig "${p.id}"; the rigs are: ${vicRigs().map((r) => r.id).join(", ")}`);
    const root = new THREE.Group(), g = new Batch(), copies = num(p, "copies", 1), go = p.go === "1", L = rig.len, step = L + 3.5;
    g.box(40, 0.0, 0, 300, 0.04, 7, 0x5a5650);
    for (let x = -100; x < 180; x += 0.6) g.box(x, 0.025, 0, 0.05, 0.01, 7, 0x4e4a44);   // (the setts' courses)
    for (const s of [-1, 1]) { g.box(40, 0.08, s * 4.6, 300, 0.16, 2.2, 0x9a958a); g.box(40, 0.09, s * 3.55, 300, 0.18, 0.2, 0x8a8680); }
    root.add(g.build(ctx.mats.solid)!);
    const tmp = Array.from({ length: Math.max(16, rig.parts.length) }, () => new THREE.Matrix4()), base = new THREE.Matrix4();
    const rows = Array.from({ length: copies }, (_, c) => rig.parts.map((build, k) => {
      const b = new Batch(); build(b);
      const m = b.build(ctx.mats.solid)!;
      if (k === 0) {
        const col = m.geometry.getAttribute("color"), tint = new THREE.Color(rig.colors[(c + num(p, "tint", 0)) % rig.colors.length]);
        for (let v = 0; v < col.count; v++) if (col.getX(v) > 0.99 && col.getY(v) > 0.99 && col.getZ(v) > 0.99) col.setXYZ(v, tint.r, tint.g, tint.b);
      }
      m.matrixAutoUpdate = false; root.add(m); return m;
    }));
    const mid = (copies - 1) * step / 2, speed = rig.vmax * 0.9;
    const views: Record<string, VVView> = {
      row: [mid + 4, 5.0, -17, mid, 1.6, 0, 50],
      close: [L * 0.5 + 3, 3.0, -L * 0.5 - 4.5, -0.1 * L, 1.5, 0, 30],
      clip: [1.5, 2.8, -12, 0, 1.4, 0, 34],
    };
    root.updateMatrix();
    return {
      root, focus: new THREE.Vector3(mid, 1.4, 0), size: Math.max(L, 2) * 0.7 + (copies - 1) * step / 2,
      frame(t) {
        rows.forEach((parts, c) => {
          const odo = go ? (t % 3) * speed : (c * VV_STRIDE[rig.id]) / 3, x = go ? -speed * 1.5 + odo : c * step;
          rig.pose({ odo, v: speed, t: go ? t : 1.3 + c * 0.7 + t, seed: c * 1.7 }, tmp);
          base.makeTranslation(x, 0, 0);
          parts.forEach((m, k) => { m.matrix.multiplyMatrices(base, tmp[k]); m.matrixWorldNeedsUpdate = true; });
        });
      },
      views: { row: vvView(views.row), close: vvView(views.close), clip: vvView(views.clip) },
    };
  },
};

// ---- street pieces --------------------------------------------------------------------------------

// The pieces of street furniture, each drawn at the kerb facing the road.
const VV_PIECES: Record<string, FurniturePiece> = {
  pump: vicStreetPump, bin: vicDustBin, bench: vicBench, pillar: vicPillarBox, news: vicNewsStand,
  hitch: vicHitchPost, shelter: vicCabShelter, trough: vicTrough, bollard: vicBollard,
};
// The signal's states by its lamps' offset, which at signal time 5 s shows that state.
const VV_SIGNAL: Record<string, number> = { go: 0, caution: 6, stop: 13 };
const VV_CURB = 0.15;
// The kerb the pieces stand on from x0 to x1: setts in courses, flags, the granite kerb.
function vvKerb(g: Batch, x0: number, x1: number) {
  const len = x1 - x0, xm = (x0 + x1) / 2;
  g.box(xm, -0.05, -6, len, 0.1, 12, VIC_STREET.asphalt);
  for (let x = x0, k = 0; x < x1; x += 0.45, k++) if ((k * 7) % 3 !== 0) g.box(x, 0.004, -6, 0.42, 0.01, 12, (k * 5) % 3 ? 0x625d56 : 0x56524c);
  g.box(xm, VV_CURB / 2, 2, len, VV_CURB, 4, VIC_STREET.sidewalk);
  for (let x = x0, k = 0; x < x1; x += 1.1, k++) for (const z of [0.25, 1.2, 2.3, 3.3]) if ((k + Math.round(z * 3)) % 3 === 0) g.box(x + (z > 2 ? 0.55 : 0), VV_CURB + 0.003, z + 0.45, 1.06, 0.006, 0.9, 0xa8a290);
  g.box(xm, VV_CURB + 0.004, 0.15, len, 0.008, 0.3, VIC_STREET.curb);
}
// A signal at x for traffic heading +x, showing `state`; a constable on point duty at (x, z) in pose
// 0 (side on) or 1 (face on). Their lamps are tagged to show their state at signal time 5 s.
function vvSignal(s: Batch, lamps: Batch, x: number, state: string) {
  const off = VV_SIGNAL[state] ?? 13;
  vicSignal(s, lamps, x, 1.2, 1, 0, 0, -1, (k, hide) => lamps.aux.set((k + (hide ? 3 : 0)) * 64 + off, -1, 0));
  lamps.aux.set(0, 0, -1);
}
function vvConstable(lamps: Batch, x: number, z: number, pose: number) {
  if (pose === 1) vicConstable(lamps, x, z, 0, [{ yaw: Math.PI / 2, tag: () => lamps.aux.set(6 * 64 + 13, -1, 1) }]);
  else vicConstable(lamps, x, z, 0, [{ yaw: 0, tag: () => lamps.aux.set(6 * 64, -1, 0) }]);
  lamps.aux.set(0, 0, -1);
}
// A street subject: the kerb, the facade batch `s`, the signal lamps' batch, turned to face +x.
function vvStreetModel(about: string, x0: number, x1: number, draw: (s: Batch, lamps: Batch, p: Record<string, string>) => void, views: VVViews): Subject {
  return {
    about,
    make(ctx, p) {
      const g = new Batch(), s = new Batch(), lamps = new Batch(), root = new THREE.Group();
      vvKerb(g, x0, x1); draw(s, lamps, p);
      const sm = s.build(ctx.mats.facade());
      root.add(g.build(ctx.mats.solid)!); if (sm) root.add(sm);
      const lm = lamps.build(makeLampMaterial()); if (lm) root.add(lm);
      root.rotation.y = -Math.PI / 2; root.updateMatrix(); root.updateMatrixWorld(true);
      const box = new THREE.Box3(); if (sm) box.expandByObject(sm); if (lm) box.expandByObject(lm);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      return {
        root, focus: sphere.center, size: sphere.radius, sky: 0x9cc4e8,
        frame() { setSignalTime(5); }, views: vvViews(views),
      };
    },
  };
}
// Each piece's close view: [eye, target, fov] round the piece at x = 0.
const VV_PIECE_VIEW: Record<string, VVView> = {
  lamp: [3, 2.6, -5, 0, 2.8, 0.8, 50], signal: [-4, 4.8, -3.5, 0, 4.6, 0.8, 50], constable: [0, 1.6, -7.5, 0, 1.2, -3, 44], finger: [-6, 2.2, -7, 0, 2.8, 0.8, 44],
};
const vvPieceSubject = vvStreetModel(
  "a Victorian street piece at the kerb (victorian-street.ts): kind=pump|bin|bench|pillar|news|hitch|shelter|trough|bollard|lamp|signal|constable|finger; state=go|caution|stop (signal), pose=0|1 (constable); cam=close",
  -8, 8,
  (s, lamps, p) => {
    const kind = p.kind ?? "lamp";
    if (VV_PIECES[kind]) VV_PIECES[kind](s, 0, 0, 0, 1, VV_CURB);
    else if (kind === "lamp") vicLamp(s, 0, 0.6, 0, -1.0, VV_CURB);
    else if (kind === "signal") vvSignal(s, lamps, 0, p.state ?? "stop");
    else if (kind === "constable") vvConstable(lamps, 0, -3, num(p, "pose", 0));
    else if (kind === "finger") vicFingerPost(s, 0, 1.5, VV_CURB, -1, 0, 0, -1, 3.2, 4.0, 0.5, 2.3);
    else throw new Error(`view: no street piece "${kind}"`);
  },
  { close: (p) => VV_PIECE_VIEW[p.kind ?? "lamp"] ?? [-2.4, 1.8, -2.6, 0, 0.7, 0.8, 44] },
);
// The old viewer's whole kerb: the furniture in a row, the lamp before it, the three signals, the
// constable in both poses, the finger post, and a box truck's height (a 3.6 m post) for scale.
const VV_ROW: [string, number][] = [["pump", 0], ["bin", 4], ["bench", 8], ["pillar", 12], ["news", 16], ["hitch", 20], ["shelter", 25], ["trough", 31], ["bollard", 35]];
const vvKerbSubject = vvStreetModel(
  "every Victorian street piece along one kerb: cam=row|signals|constables",
  -30, 90,
  (s, lamps) => {
    for (const [k, x] of VV_ROW) VV_PIECES[k](s, x, 0, 0, 1, VV_CURB);
    vicLamp(s, -6, 0.6, -6, -1.0, VV_CURB);
    vvSignal(s, lamps, 40, "go"); vvSignal(s, lamps, 46, "caution"); vvSignal(s, lamps, 52, "stop");
    vvConstable(lamps, 58, -3, 0); vvConstable(lamps, 61, -3, 1);
    vicFingerPost(s, 66, 1.5, VV_CURB, -1, 0, 0, -1, 3.2, 4.0, 0.5, 2.3);
    s.box(80, 1.8, 1.5, 0.1, 3.6, 0.1, 0xff00ff);
  },
  {
    row: () => [14, 4.5, -16, 14, 1.0, 1.5, 50],
    signals: () => [46, 3.5, -14, 46, 3.6, 0.6, 46],
    constables: () => [59.5, 1.6, -7.5, 59.5, 1.2, -3, 44],
  },
);

// ---- goods ----------------------------------------------------------------------------------------

const VV_CARGO_IDS = [...VIC_CARGO];
const vvGap = (id: string) => CARGO_MODELS[id].size[0] + 0.35;
const vvCargo: Subject = {
  about: "a Victorian good (cargo.ts VIC_CARGO, cargomodels.ts): id=, variant= one variant (else four in a row); cam=close",
  make(ctx, p) {
    const id = p.id ?? VV_CARGO_IDS[0], M = CARGO_MODELS[id];
    if (!M || !VIC_CARGO.has(id)) throw new Error(`view: no Victorian good "${id}"; they are: ${VV_CARGO_IDS.join(", ")}`);
    const b = new Batch(), root = new THREE.Group(), one = p.variant !== undefined;
    b.box(0, -0.05, 0, 12, 0.1, 6, VV_FLAGS);
    if (one) M.build(b, 0, 0, 0, num(p, "variant", 0));
    else for (let v = 0; v < 4; v++) M.build(b, (v - 1.5) * vvGap(id), 0, 0, v);
    root.add(b.build(ctx.mats.solid)!); root.updateMatrix();
    const [, h] = M.size, d = Math.max(1.6, (one ? M.size[0] : vvGap(id)) * 1.25, h * 1.6);
    return {
      root, focus: new THREE.Vector3(0, h * 0.45, 0), size: Math.max(M.size[0] * (one ? 0.7 : 2.2), h), sky: 0x7a94b0,
      views: { close: vvView([d * 0.35, h * 0.5 + d * 0.55, -d * 1.6, 0, h * 0.45, 0, 30]) },
    };
  },
};
const vvCargoAll: Subject = {
  about: "every Victorian good, each in four variants, a row each: cam=all",
  make(ctx) {
    const b = new Batch(), root = new THREE.Group(), N = VV_CARGO_IDS.length;
    b.box(0, -0.05, N * 3 / 2, 40, 0.1, N * 3 + 10, VV_FLAGS);
    VV_CARGO_IDS.forEach((id, k) => { for (let v = 0; v < 4; v++) CARGO_MODELS[id].build(b, (v - 1.5) * vvGap(id), 0, k * 3, v); });
    root.add(b.build(ctx.mats.solid)!); root.updateMatrix();
    return {
      root, focus: new THREE.Vector3(0, 0.5, N * 1.5), size: N * 1.5, sky: 0x7a94b0,
      views: { all: vvView([16, 12, -8, 0, 0.3, N * 1.5 - 2, 30]) },
    };
  },
};

export const SUBJECTS_VICTORIAN: Record<string, Subject> = {
  viclots: vvLots, vicmiddle: vvMiddle, vicyard: vvYard, vicgate: vvGate, viccorner: vvCorner, vicspires: vvSpiresSubject, vicfacades: vvFacades,
  vicperson: vvPerson, viccrowd: vvCrowdSubject, viccarter: vvCarterSubject, viclineup: vvLineup,
  vicride: vvRide,
  vicpiece: vvPieceSubject, vickerb: vvKerbSubject,
  viccargo: vvCargo, viccargoall: vvCargoAll,
};
