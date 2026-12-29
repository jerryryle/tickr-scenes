// Test: everyone who lives in Overpost has a deck under their feet. It plays whole visits with their stops drawn from a seed,
// draws the walkers (src/crowd.ts) and the knots and scenes of people (src/city-scifi/life.ts) as the board would, and looks at
// everyone drawn, four times a second by a stop and once a second between stops.
// 1. Each person, dog and robot stands inside the railing of a block's deck, and, in a knot or a scene, off the dock's yard, and neither sinks into the
//    deck nor floats over it. (A figure of a scene may sit, or be buried in parcels, jump or climb, up to PFT_UP. One that rides something in the air is left out.)
// 2. No walker passes through somebody of a knot or a scene, nor through what they stand at.
// 3. No walker passes through a shop front that stands out over the walkway (flight.ts frontAt).
// 4. The knots and scenes are the same drawn by one who has watched from the start and by one who has only now come (as after a seek), and
//    no scene plays on two legs running. The one whose parcel goes up ("lift") is over 50 m from either end of its leg, where ships hover.
// The ship's own crew are test/footing.ts's.
// Args (optional): how many visits (10), the first one's seed (200), and "say" to list each fault.
import * as THREE from "three@0.187.0";
import { PLS_AFLOAT, RouteScenes } from "../src/city-scifi/life.ts";
import { plSetClock } from "../src/city-scifi/clock.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import { fileOf } from "../src/cityplan.ts";
import { CrowdView } from "../src/crowdview.ts";
import { readConfig } from "../src/env.ts";
import { FIG_STYLE } from "../src/bodies.ts";
import type { Body } from "../src/bodies.ts";
import { DECK_CORNER, DECK_FROM, frontAt } from "../src/flight.ts";
import { STREET_HALF } from "../src/cityfile.ts";
import { CURB_H } from "../src/grid.ts";
import { SIM_DT } from "../src/sim.ts";
import { newJourney } from "../src/simrun.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { OV_ID, OV_SEED, overpostVisits } from "../tools/overpostvisits.ts";

const PFT_RAIL = 0.45, PFT_UP = 6, PFT_BUMP = 0.42, PFT_BODY = 0.2;   // m: from the deck's edge to the middle of whoever stands at its railing; how high a scene's figure may be; and from one middle to another where two people are in each other; and half a walker's width
const pftArgs = (globalThis as any).process.argv.slice(2), pftVisits = Number(pftArgs[0] ?? 10), pftSeed0 = Number(pftArgs[1] ?? 200), pftSay = pftArgs[2] === "say";
const pftRoads = ["r71", "r41", "r52", "r18", "r28"], pftFile = fileOf(catalogue().find((c) => c.id === OV_ID)!);
const pftYards = new Map<number, number[]>();
const pftBlocks = (JSON.parse(unpackWorld("contents", OV_ID)!) as CityFileContents).blocks;
pftFile.blocks.forEach((_, i) => { for (const row of pftBlocks[i] ?? []) for (const D of row as any[]) if (D?.kind === "dock") pftYards.set(i, [D.side, 9, 31, D.edge]); });
// How far (dx, dz) from a block's middle is inside its deck's edge, or, less than 0, outside it.
const pftIn = (dx: number, dz: number) => { const H = 30 - DECK_FROM, x = Math.abs(dx), z = Math.abs(dz); return Math.min(H - x, H - z, (2 * H - DECK_CORNER - x - z) / Math.SQRT2); };
const pftInYard = ([side, a0, a1, n]: number[], dx: number, dz: number) => { const w = [Math.PI, 0, -Math.PI / 2, Math.PI / 2][side], x = Math.cos(w) * dx - Math.sin(w) * dz, z = Math.sin(w) * dx + Math.cos(w) * dz; return z > 21 - n && x > 30 - a1 && x < 30 - a0; };

interface PftOne { x: number; y: number; z: number; who: string; stage: boolean }
const places = new Map<string, number>(), pftTotals = new Map<string, number>(); let seeks = 0, repeats = 0, legs = 0, legScenes = 0, crowdMax = 0, pftSeen = 0, pftFaults = 0, pftBumps = 0, pftShops = 0;
for (let v = 0; v < pftVisits; v++) {
  const seed = pftSeed0 + v, visits = overpostVisits({ jobs: seed, hour: 6 + (5 * v) % 18, into: pftRoads[v % 5], out: pftRoads[(v + 1) % 5] });
  const { journey: j, life } = newJourney({ cfg: { ...readConfig({ seed: OV_SEED } as any), cityMinutes: 30 }, season: "autumn", scenario: { visits }, probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles } }, 0);
  if (!pftYards.size) throw new Error("scififeet: no block has a dock");
  const mat = () => new THREE.MeshBasicMaterial(), view = new CrowdView(new THREE.Scene(), mat(), mat()), scenes = new RouteScenes(view.vig) as any, cam = new THREE.PerspectiveCamera(), crowd = life.crowd as any;
  cam.position.set(0, 5000, 0); FIG_STYLE.theme = "scifi";
  let now: PftOne[] = [], things: (PftOne & { r: number })[] = [], who = "", stage = false;
  // (Whoever is drawn is noted: a walker by their number in the crowd, and a figure by its scene.)
  for (const F of [view.people, view.vig] as any[]) {
    const person = F.person.bind(F), dog = F.dog.bind(F);
    F.person = (b: Body) => { now.push({ x: b.x, y: b.y ?? 0, z: b.z, who, stage }); person(b); };
    F.dog = (d: any) => { now.push({ x: d.x, y: d.y ?? CURB_H, z: d.z, who: who + " dog", stage }); dog(d); };
  }
  let kinds0 = new Set<string>(), kinds1 = new Set<string>(), leg = -1;
  const set = scenes.stage.set.bind(scenes.stage); scenes.stage.set = (p: any) => { who = p.knot ? `knot ${p.knot}` : `scene ${p.kind}`; stage = true; if (!p.knot && PLS_AFLOAT(p.kind)) who = "-"; return set(p); };
  // (A figure of a scene is posed by its stage, and what is by it is made of the stage's boxes, those up to a head's height.)
  const S = scenes.stage, poseWho = S.who.bind(S), box = S.box.bind(S);
  S.who = (kind: string, look: number, u: number, w: number, face: number, o: any = {}) => { const p = S.at(u, o.y ?? 0, w); now.push({ x: p[0], y: p[1], z: p[2], who: `${who} (${kind})`, stage: true }); poseWho(kind, look, u, w, face, o); };
  S.box = (u: number, y: number, w: number, su: number, sy: number, sw: number, ...more: any[]) => { if (who !== "-" && y - sy / 2 < 1.7 && su * sw > 0.1) { const p = S.at(u, 0, w); things.push({ x: p[0], y: p[1], z: p[2], who, stage: true, r: Math.min(su, sw) / 2 * S.k }); } box(u, y, w, su, sy, sw, ...more); };
  const drawPed = crowd.drawPed.bind(crowd); crowd.drawPed = (p: any, s: boolean) => { who = `walker ${p.kind}`; stage = false; const n = now.length; drawPed(p, s); for (let i = n; i < now.length; i++) (now[i] as any).ped = p; };
  const said = new Map<string, number>(), kinds = new Map<string, number>(); let seen = 0, nearest = 99, looks = 0, boxes = 0, faults = 0, bumps = 0, shopped = 0;
  const G = () => j.plan.graph, D = () => j.plan.decks;
  for (let k = 0; k < 90 * 60 / SIM_DT; k++) {
    j.step(); const t = (k + 1) * SIM_DT, st = j.st;
    if (st.city > 1 && !j.country) break;
    if (st.city !== 1 || j.country || !j.plan.flown) continue;
    const P = j.path, near = st.mode !== "drive" || !P || st.s < 60 || P.length - st.s < 60;
    if (k % Math.round((near ? 0.25 : 1) / SIM_DT)) continue;
    now = []; things = []; plSetClock(t); crowd.draw(view, 1, t, j.hourAt(t)); scenes.draw(j, cam); boxes = Math.max(boxes, (view.people as any).n); crowdMax = Math.max(crowdMax, now.filter((o) => !o.stage && !o.who.endsWith("dog dog")).length);
    // (A fault counts once each 5 s for one place and one who.)
    const fault = (what: string, o: PftOne, more: string) => {
      const key = `${what}, ${o.who}`, at = `${key} ${Math.round(o.x / 3)},${Math.round(o.z / 3)}`; if (t - (said.get(at) ?? -9) < 5) return false; said.set(at, t);
      pftTotals.set(key, (pftTotals.get(key) ?? 0) + 1);
      if (pftSay) console.log(`  seed ${seed} ${t.toFixed(1)} s (${st.mode} ${st.s.toFixed(0)}/${P?.length.toFixed(0)}): ${key} at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}, ${Math.hypot(o.x - j.pose.x, o.z - j.pose.z).toFixed(0)} m from the ship: ${more}`);
      return true;
    };
    // (What another would draw who has not seen what went before.)
    const plans = (R: any) => JSON.stringify([R.next, R.last, R.passes, R.knots]);
    if (P && ++looks % 40 === 0) {
      const F = new RouteScenes(new CrowdView(new THREE.Scene(), mat(), mat()).vig) as any, was = plans(scenes); F.draw(j, cam);
      if (plans(F) !== was && plans({ next: null, last: null, passes: [], knots: [] }) !== plans(F)) { seeks++; if (pftSay) console.log(`  seed ${seed} ${t.toFixed(1)} s (${st.mode} ${st.s.toFixed(0)}/${P.length.toFixed(0)}): drawn otherwise after a seek`); }
    }
    if (P && scenes.path === P && st.mode === "drive") {
      const n = st.stopsDone; if (n !== leg) { leg = n; kinds0 = kinds1; kinds1 = new Set(); for (const p of [...scenes.passes, scenes.next]) if (p) { if (kinds0.has(p.kind) || kinds1.has(p.kind)) { repeats++; if (pftSay) console.log(`  seed ${seed} leg ${n}: ${p.kind} again`); } kinds1.add(p.kind); legScenes++; if (p.kind === "lift") for (const s of [0, P.length]) { const q = P.peek(s, { x: 0, z: 0, h: 0, k: 0 }), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 50) pftFaults += +fault("near a stop", { x: p.x, y: p.y, z: p.z, who: "scene lift", stage: true }, `${d.toFixed(0)} m`); } const at = `${p.view ? "corner" : p.s < 0 ? "stop" : "straight"} ${p.kind}`; places.set(at, (places.get(at) ?? 0) + 1); } legs++; }
    }
    for (const o of now) {
      if (o.who.startsWith("-")) continue;
      seen++; kinds.set(o.who, (kinds.get(o.who) ?? 0) + 1);
      const B = G().blockNear(o.x, o.z, 12), a = B ? pftIn(o.x - B.cx, o.z - B.cz) : -99, yard = B && pftYards.get(B.id), base = B ? D().blockBase(B.id) : 0;
      // (A walker is drawn from the pavement, and the drape puts them at the ground's height there: D.at.)
      const y = o.stage ? o.y - CURB_H - base : D().at(o.x, o.z) - base;
      if (a < 0) faults += +fault("off the deck", o, `${(-a).toFixed(2)} m out, of the block at ${B?.cx.toFixed(1)}, ${B?.cz.toFixed(1)}`);
      else if (a < PFT_RAIL) faults += +fault("on the railing", o, `${a.toFixed(2)} m from the edge, of the block at ${B?.cx.toFixed(1)}, ${B?.cz.toFixed(1)}`);
      else if (o.stage && yard && pftInYard(yard, o.x - B!.cx, o.z - B!.cz)) faults += +fault("over the yard", o, "");
      else if ((y < -0.12 && !o.who.startsWith("scene tower")) || y > (o.stage ? PFT_UP : 0.12)) faults += +fault("off the deck's height", o, `${y.toFixed(2)} m over it`);
    }
    for (const o of now) if (!o.stage && !o.who.endsWith("dog dog")) {
      const ped = (o as any).ped, B = G().block(ped.bx, ped.bz)!, f = B.sides[ped.side], [a, n] = G().toFace(f, o.x, o.z), front = frontAt(j.plan.flown!, f, a - PFT_BODY, a + PFT_BODY) - (n + STREET_HALF - DECK_FROM);
      if (front < PFT_BODY) shopped += +fault("in a shop front", o, `${(PFT_BODY - front).toFixed(2)} m into it, ${a.toFixed(1)} m along side ${f}`);
      const y = D().at(o.x, o.z) + CURB_H, by = (q: PftOne, r: number) => { const d = Math.abs(q.y - y) < 3 && !q.who.startsWith("-") ? Math.hypot(o.x - q.x, o.z - q.z) - r : 99; nearest = Math.min(nearest, d); return d < 0; };
      const q = now.find((q) => q.stage && by(q, PFT_BUMP)) ?? things.find((q) => by(q, q.r + 0.2));
      if (q) bumps += +fault(`through ${q.who}`, o, `they are at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
    }
  }
  if (pftSay) console.log(`  nearest walker to a figure ${nearest.toFixed(2)} m; at most ${boxes} boxes of walkers; seen: ${[...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  pftSeen += seen; pftFaults += faults; pftBumps += bumps; pftShops += shopped;
  console.log(`scififeet: seed ${seed}, ${seen} people looked at, ${faults} with nothing right under their feet, ${bumps} walkers through a knot or a scene`);
}
for (const [k, n] of [...pftTotals].sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(6)}  ${k}`);
console.log(`scififeet: ${pftVisits} visits, ${pftSeen} people looked at, ${pftFaults} faults, ${pftBumps} walkers through others, ${pftShops} through a shop front (${pftFile.key})`);
console.log(`scififeet: ${legs} legs with ${legScenes} scenes, ${repeats} seen again on the leg or the next, ${seeks} looks that a seek changes; at most ${crowdMax} walkers`);
if (pftSay) console.log([...places].sort().map(([k, n]) => `${k} ${n}`).join(", "));
if (pftFaults + pftBumps + pftShops + seeks + repeats) (globalThis as any).process.exit(1);
