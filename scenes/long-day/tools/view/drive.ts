// The viewer's country-drive subjects (tools/view.ts): `drive`, a place on one of the journey's
// country drives with everything the drive builds round it, and the roadside's models, each on
// the stage on its own.
//
// `drive` finds its place on a drive (DV_DRIVES' letter, seed= and minute= for any journey's drive
// at that minute, or road= a world road's id, driven in summer): a set piece by kind (piece=, its
// variant=, or the nth= of its kind), or a roadside item by kind
// (item=, the first well into the drive; for trees variant= picks a kind, TREE_KINDS' index; for
// pylons end=1 the last of a run and end=2 the first; for poles run=n the n'th end of a run). Its
// camera: the focus da metres along the road from the place and dn across it (times the piece's
// side with side=1), the camera d away from the focus at az degrees off the road (0 back down it),
// h over the ground, looking at ly over the focus's ground; top=1 straight down from h. train=n
// puts a crossing's train n metres past the crossing, fog=1 the drive's own fog.
import * as THREE from "three@0.187.0";
import { Batch, quadGeometry } from "../../src/geom.ts";
import { readConfig } from "../../src/env.ts";
import { Journey } from "../../src/journey.ts";
import { COUNTRY_CLEAR, CountryWorld, turbineRotor, turbineRotorAt, turbineTower } from "../../src/countryworld.ts";
import { CountryRoad } from "../../src/country.ts";
import { roadMapOf } from "../../src/roadmap.ts";
import { STYLES } from "../../src/styles.ts";
import { catalogue } from "../../src/world.ts";
import { WORLD_ROADS } from "../../src/world-roads.ts";
import { attractionSigns } from "../../src/attsigns.ts";
import type { Climate, Season, WeatherKind } from "../../src/climate.ts";
import { mulberry32 } from "../../src/rng.ts";
import { AD_BILLBOARD, signAtlas } from "../../src/signs.ts";
import { pylonTower } from "../../src/pylon.ts";
import { billboardFace, roadBillboard } from "../../src/billboard.ts";
import { GD_ENTRANCE, GD_ROADSIDE, guideFace, guideSign } from "../../src/guidesign.ts";
import { SignNight } from "../../src/signlight.ts";
import { truckStop, TS_BRANDS } from "../../src/truckstop.ts";
import { gasStation } from "../../src/gasstation.ts";
import { weighStation } from "../../src/weighstation.ts";
import { railCrossing } from "../../src/railcrossing.ts";
import { coveredBridge } from "../../src/coveredbridge.ts";
import { excavator, roadRoller, roadStockpile } from "../../src/roadworks.ts";
import { farmstead, hayBale } from "../../src/farmstead.ts";
import { fruitStand } from "../../src/fruitstand.ts";
import { rockCluster } from "../../src/rocks.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";

// The drives the presets visit: [seed, journey minute], each on a drive with the pieces named.
export const DV_DRIVES: Record<string, [number, number]> = { A: [1, 53], B: [1, 189], C: [1, 253], D: [1, 421], E: [3, 29], F: [1, 93], G: [1, 949] };
const DV_SKY = 0x9cc4e8;
const DV_STRIDE: Record<string, number> = { trees: 4, rocks: 2, ponds: 2, turbines: 2, pylons: 1, farms: 2, cows: 2, poles: 1, fences: 2 };

// The country world every drive shot shares, made on the first, and its drives by seed and minute.
let dvWorld: CountryWorld | null = null;
const dvRoot = new THREE.Group(), dvRoads = new Map<string, CountryRoad>();
function dvWorldOf(ctx: ViewCtx) {
  if (!dvWorld) {
    // (The fleet's trucks as plain boxes, nose to +x, to see where they stand.)
    dvWorld = new CountryWorld(dvRoot as unknown as THREE.Scene, { ground: ctx.mats.solid, solid: ctx.mats.solid, lamp: ctx.mats.solid } as never, (stalls) => {
      const g = new THREE.Group();
      for (const st of stalls) {
        const L = st.model === "tractor" ? 16 : 9, m = new THREE.Mesh(new THREE.BoxGeometry(L, 3.6, 2.5), new THREE.MeshLambertMaterial({ color: 0xc8c0e0 }));
        m.position.set(st.x, 1.8, st.z); m.rotation.y = st.h; g.add(m);
      }
      return g;
    });
    dvWorld.exact = true;
  }
  return dvWorld;
}
// A world road by its id, driven in summer from its a end.
function dvWorldRoad(id: string) {
  let r = dvRoads.get(id);
  if (!r) {
    const w = WORLD_ROADS.find((q) => q.id === id);
    if (!w) throw new Error(`view: no world road "${id}"`);
    const A = catalogue().find((c) => c.id === w.a.city)!, B = catalogue().find((c) => c.id === w.b.city)!, summer: Climate = { season: "summer", weather: "clear", snowCover: false };
    r = new CountryRoad({
      seed: 0, city: 0, index: 0, kind: "exit", map: roadMapOf(w), back: false, driveSeed: 1, frame: { x: 0, z: 0, h: 0 }, dEst: 0,
      fromTruck: "box16", toTruck: "box16", fromStyle: STYLES[A.style], toStyle: STYLES[B.style], fromName: A.name, toName: B.name,
      fromClimate: summer, toClimate: summer, toFreeway: false, fromCurve: null, fromKey: 0, toKey: 0,
    });
    dvRoads.set(id, r);
  }
  return r;
}
// (The drive at that minute of a seed's journey; in a season and weather, every city's visit spec
// gives them, as many visits as the minute could reach.)
function dvRoad(seed: number, minute: number, season: string | null) {
  const key = `${seed}:${minute}`;
  let r = dvRoads.get(key);
  if (!r) {
    const [s, w] = season ? season.split("/") as [Season, WeatherKind] : [undefined, undefined];
    const visits = s ? Object.fromEntries(Array.from({ length: Math.ceil(minute / 5) + 2 }, (_, i) => [i, { season: s, weather: w }])) : undefined;
    r = new Journey(readConfig({ seed } as SceneEnv), minute * 60, "autumn", { visits }).country!; dvRoads.set(key, r);
  }
  return r;
}

const dvDrive: Subject = {
  about: "a place on a country drive: drive=A..G or seed= minute=; piece= variant= | item= variant= end= run=; da dn side d h ly az top train fog",
  make(ctx, p) {
    const world = dvWorldOf(ctx), [seed, minute] = p.drive ? DV_DRIVES[p.drive] : [num(p, "seed", 1), num(p, "minute", 53)];
    const road = p.road ? dvWorldRoad(p.road) : dvRoad(seed, minute, ctx.season), geo = road.geo;
    // The place, in the map's own coordinates (the frame countryworld.ts builds pieces in).
    let sm = 600, nm = 0, side = 1;
    if (p.piece) {
      const q = geo.map.pieces.filter((x) => x.kind === p.piece && (p.variant === undefined || x.variant === num(p, "variant", 0)))[num(p, "nth", 0)];
      if (!q) throw new Error(`view: drive ${p.drive ?? `${seed}:${minute}`} has no ${p.piece}`);
      sm = q.s; side = q.side;
    } else if (p.item) {
      const I = (geo.map.items as unknown as Record<string, number[]>)[p.item], st = DV_STRIDE[p.item];
      if (!I) throw new Error(`view: no item kind "${p.item}"`);
      let k = 0; while (k + st < I.length && I[k] / 10 < 400) k += st;   // (one well into the drive)
      if (p.item === "trees" && p.variant !== undefined) { k += st * 40; while (k + st < I.length && I[k + 2] !== num(p, "variant", 0)) k += st; }
      if (p.item === "pylons" && p.end) { const d = p.end === "1" ? 1800 : -1800; while (k + 1 < I.length && I.includes(I[k] + d)) k++; }
      if (p.item === "poles" && p.run) { let v = num(p, "run", 1); while (k + 1 < I.length && !((!I.includes(I[k] + 500) || !I.includes(I[k] - 500)) && --v === 0)) k++; }
      sm = I[k] / 10; nm = st > 1 && p.item !== "fences" ? I[k + 1] / 10 : p.item === "fences" ? I[k + 1] : 0;
    }
    sm += num(p, "da", 0); nm += num(p, "dn", 0) * (p.side === "1" ? side : 1);
    const P = { x: 0, z: 0, h: 0, k: 0 }, Q = { x: 0, z: 0, h: 0, k: 0 };
    const train = p.train !== undefined && road.trainT >= 0 ? road.trainT + (150 + num(p, "train", 0)) / 20 : 0;
    const b: Built = {
      root: dvRoot, focus: new THREE.Vector3(), size: 10, ground: false, sky: DV_SKY,
      fog: p.fog ? [COUNTRY_CLEAR * 0.45, COUNTRY_CLEAR * 0.95] : undefined,
      frame() { world.setRoad(road); world.update(train, road.ds(sm), true, false); },
      camera(cam, shot) {
        // (Its own shot's camera: shots of one place share what it builds.)
        const c = shot.params, y = geo.groundAt(sm, nm), sg = Math.sign(nm) || 1, az = num(c, "az", 49) * Math.PI / 180, d = num(c, "d", 30);
        geo.point(sm, nm, Q);
        if (c.top) { cam.position.set(Q.x, y + num(c, "h", 50), Q.z); cam.up.set(Math.sin(Q.h) * sg, 0, Math.cos(Q.h) * sg); cam.lookAt(Q.x, y, Q.z); return true; }
        const cs = sm - d * Math.cos(az), cn = nm - sg * d * Math.sin(az);
        geo.point(cs, cn, P);
        cam.position.set(P.x, Math.max(geo.groundAt(cs, cn), y) + num(c, "h", 4), P.z);
        cam.up.set(0, 1, 0); cam.lookAt(Q.x, y + num(c, "ly", 1), Q.z);
        return true;
      },
    };
    return b;
  },
};

// A roadside model on the stage: what `draw` puts in a batch at the origin (+x along the road),
// framed by its bounds.
function dvModel(about: string, draw: (b: Batch, p: Record<string, string>, ctx: ViewCtx, root: THREE.Group) => void): Subject {
  return {
    about,
    make(ctx, p) {
      const b = new Batch(), root = new THREE.Group();
      draw(b, p, ctx, root);
      const m = b.build(ctx.mats.solid); if (m) root.add(m);
      const box = new THREE.Box3().setFromObject(root), sphere = box.getBoundingSphere(new THREE.Sphere());
      return { root, focus: sphere.center, size: sphere.radius };
    },
  };
}

export const SUBJECTS_DRIVE: Record<string, Subject> = {
  drive: dvDrive,
  pylon: dvModel("a power line's lattice tower (pylon.ts)", (b) => pylonTower(b, 0, 0, 0)),
  billboard: dvModel("a roadside billboard (billboard.ts): over=1 its lights over the face; ad= the ad's index", (b, p, _c, root) => {
    roadBillboard(b, 0, 0, 0, p.over === "1");
    { const F = billboardFace(p.over === "1"), L = new SignNight(); L.add(0, 0, 0, 0, F.face, F.rects); for (const m of L.build()) root.add(m); }
    const g = quadGeometry([{ x: -0.05, y: 9, z: 0, w: 14.6, h: 5, rotY: -Math.PI / 2, ...signAtlas.adUV(AD_BILLBOARD[num(p, "ad", 0) % AD_BILLBOARD.length]) }]);
    root.add(new THREE.Mesh(g, signAtlas.material));
  }),
  guidesign: dvModel("a green road sign, unlettered (guidesign.ts): over=1 its lamps over the board; entrance=1 a freeway entrance sign's size", (b, p, _c, root) => {
    const S = p.entrance === "1" ? GD_ENTRANCE : GD_ROADSIDE;
    guideSign(b, S, 0, 0, 0, p.over === "1");
    { const F = guideFace(S, p.over === "1", S.w - 0.6, S.h * 0.5), L = new SignNight(); L.add(0, 0, 0, 0, F.face, F.rects); for (const m of L.build()) root.add(m); }
  }),
  truckstop: dvModel("a truck stop (truckstop.ts): brand= its chain, TS_BRANDS' index", (b, p) => truckStop(b, 0, 0, 0, num(p, "brand", 0) % TS_BRANDS.length)),
  gasstation: dvModel("a gas station (gasstation.ts)", (b) => gasStation(b, 0, 0, 0)),
  weighstation: dvModel("a weigh station's buildings (weighstation.ts)", (b) => weighStation(b, 0, 0, 0)),
  crossing: dvModel("a railroad crossing (railcrossing.ts): half= the road's half width", (b, p) => railCrossing(b, 0, 0, 0, num(p, "half", 4.1))),
  coveredbridge: dvModel("a covered bridge (coveredbridge.ts)", (b) => coveredBridge(b, 0, 0, 0)),
  roller: dvModel("a road roller (roadworks.ts)", (b) => roadRoller(b, 0, 0, 0)),
  stockpile: dvModel("a roadworks stockpile (roadworks.ts)", (b) => roadStockpile(b, 0, 0, 0)),
  excavator: dvModel("an excavator (roadworks.ts): slew= its turn, radians", (b, p) => excavator(b, 0, 0, 0, num(p, "slew", 0))),
  farmstead: dvModel("a farmstead (farmstead.ts): seed=, period=1 before the motor age", (b, p) => farmstead(b, 0, 0, 0, mulberry32(num(p, "seed", 1)), p.period === "1")),
  haybale: dvModel("a round hay bale (farmstead.ts)", (b, p) => hayBale(b, 0, 0, 0, num(p, "seed", 1))),
  fruitstand: dvModel("a fruit stand (fruitstand.ts): variant=", (b, p) => fruitStand(b, 0, 0, 0, num(p, "variant", 0))),
  rocks: dvModel("a rock and the stones round it (rocks.ts): rad=, seed=", (b, p) => rockCluster(b, num(p, "rad", 1.4), 0x8a8478, mulberry32(num(p, "seed", 1)), (ds, dn) => [ds, 0, dn])),
  attsign: {
    about: "a roadside attraction's painted sign, flat (attsigns.ts): variant=",
    make() {
      return {
        root: new THREE.Group(), focus: new THREE.Vector3(), size: 1,
        draw(c, s) {
          const sc = 128 / 96; c.fillStyle = "#222"; c.fillRect(0, 0, 384, 128);
          c.save(); c.translate((384 - 256 * sc) / 2, 0); c.scale(sc, sc); c.beginPath(); c.rect(0, 0, 256, 96); c.clip();
          attractionSigns()[num(s.params, "variant", 0) % attractionSigns().length](c); c.restore();
          return true;
        },
      };
    },
  },
  turbine: {
    about: "a wind turbine (countryworld.ts turbineTower): rpm= its rotor's speed, yaw= the way it faces (radians)",
    make(ctx, p) {
      const root = new THREE.Group(), t = new Batch(); turbineTower(t); root.add(t.build(ctx.mats.solid)!);
      const rb = new Batch(); turbineRotor(rb); const pivot = new THREE.Group(), rotor = rb.build(ctx.mats.solid)!;
      turbineRotorAt(pivot, 0, 0, 0, 0); pivot.add(rotor); root.add(pivot);
      const w = num(p, "rpm", 15) * Math.PI / 30; root.rotation.y = num(p, "yaw", 0);
      return { root, focus: new THREE.Vector3(0, 40, 0), size: 45, frame: (tt) => { rotor.rotation.y = -tt * w; } };
    },
  },
};
