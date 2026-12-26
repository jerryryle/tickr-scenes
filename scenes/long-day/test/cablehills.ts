// Test: the cable car lines of the hill towns that have them, Twin Peaks Bay and Seacliff (CITIES).
//
// 1. A hill town's file is refused with any tag but a cable car's or a scenic road's.
// 2. Every rail and slot is drawn the whole length of each line, over the junctions too, and its top
//    lies 1 to 3.5 cm over the road drawn under it.
// 3. Traffic runs for RUN_SECS round each line's highest street and round its two ends, and a cable
//    car comes within END_MAX m of each end and turns round. Each cable car keeps to its line's streets, its wheels drawn
//    are on the ground within 5 cm, the underside of its body clears the road by 10 cm, and it goes
//    no faster than SPEED_MAX. It touches no other cable car, and no other vehicle except within
//    TURN_SECS of turning round: as it crosses to the other track its tail can clip a car beside
//    it, in a flat city too.
import * as THREE from "three@0.187.0";
import { cityBatches } from "../src/city.ts";
import { DC } from "../src/decor.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { StreetTag } from "../src/cityfile.ts";
import { graphOfFile } from "../src/cityfile.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { cityById } from "../src/visits.ts";
import { drain } from "../src/slices.ts";
import { SIM_DT } from "../src/sim.ts";
import { Traffic } from "../src/traffic.ts";
import { TrafficView } from "../src/trafficview.ts";
import { BLOCK } from "../src/grid.ts";
import { C } from "../src/palette.ts";

const RUN_SECS = 600, SPEED_MAX = 6.6, TURN_SECS = 15, END_MAX = 25, RAIL_COL = 0x8a8f94, SLOT_COL = 0x111214;
// Each town and how many lines it has. (An arg names one town to check alone.)
const CITIES = ([["coastal-twin-peaks-bay", 3], ["coastal-seacliff", 1]] as [string, number][]).filter(([id]) => !(globalThis as any).process.argv[2] || id === (globalThis as any).process.argv[2]);

const fails: string[] = [];
let town = "";
const fail = (s: string) => { if (fails.length < 40) fails.push(`${town}: ${s}`); };
for (const [ID, LINES] of CITIES) {
  town = ID;
  // 1. What the loader takes.
  const F = fileOf(cityById(ID)!);
  for (const tag of ["elevated", "monorail", "freeway"] as StreetTag[]) {
    let threw = false;
    try { drain(graphOfFile({ ...F, streets: F.streets.map((s, i) => (i ? s : { ...s, tags: [tag] })) })); } catch { threw = true; }
    if (!threw) fail(`a hill town with a street tagged ${tag} loads`);
  }
  const P = new CityPlan(F.key, cityStyleOf(F)), G = P.graph, gr = P.ground;
  P.climate = { season: "autumn", weather: "clear", snowCover: false };
  // (Each line runs north to south, so its streets share an x: in order from the north.)
  const cable = G.streets.filter((st) => st.tags.cable), lines = [...new Set(cable.map((st) => G.nodes[st.n0].x))].map((x) => cable.filter((st) => G.nodes[st.n0].x === x).sort((a, b) => G.nodes[a.n0].z - G.nodes[b.n0].z));
  if (lines.length !== LINES) fail(`${lines.length} cable lines, not ${LINES}`);

  // 2. The rails. Each tile's level faces in the three colours, by the 1 m cells they cover.
  type Faces = Map<string, Float64Array[]>;
  const tiles = new Map<string, Record<number, Faces>>();
  const colours = [RAIL_COL, SLOT_COL, C.asphalt].map((hex) => { const c = new THREE.Color(hex); return [hex, c.r, c.g, c.b]; });
  const tile = (cx: number, cz: number) => {
    const key = `${cx},${cz}`, had = tiles.get(key);
    if (had) return had;
    const out: Record<number, Faces> = { [RAIL_COL]: new Map(), [SLOT_COL]: new Map(), [C.asphalt]: new Map() };
    const b = cityBatches(P, cx, cz, null).ground, pos = b.view().pos, { col, nrm } = b as any;
    DC.plates?.discard();
    for (let o = 0; o < pos.length; o += 9) {
      const hit = colours.find(([, r, g, b]) => Math.abs(col[o] - r) + Math.abs(col[o + 1] - g) + Math.abs(col[o + 2] - b) < 1e-4);
      if (!hit || nrm[o + 1] < 0.5) continue;
      const t = Float64Array.from(pos.subarray(o, o + 9), (q, i) => q + (i % 3 === 0 ? cx * BLOCK : i % 3 === 2 ? cz * BLOCK : 0));
      for (let i = Math.floor(Math.min(t[0], t[3], t[6])); i <= Math.max(t[0], t[3], t[6]); i++) for (let j = Math.floor(Math.min(t[2], t[5], t[8])); j <= Math.max(t[2], t[5], t[8]); j++) {
        const k = `${i},${j}`, a = out[hit[0]].get(k);
        if (a) a.push(t); else out[hit[0]].set(k, [t]);
      }
    }
    tiles.set(key, out);
    return out;
  };
  // (The highest face of a colour over (x, z), or -Infinity. A street is drawn with the tile it
  // is anchored in, so the tiles round the point are asked.)
  const top = (hex: number, x: number, z: number) => {
    let y = -Infinity;
    const cx = Math.floor(x / BLOCK), cz = Math.floor(z / BLOCK);
    for (let a = cx - 2; a <= cx + 2; a++) for (let b = cz - 2; b <= cz + 2; b++) for (const t of tile(a, b)[hex].get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) {
      const d = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2]);
      const u = ((x - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (z - t[2])) / d, w = ((t[3] - t[0]) * (z - t[2]) - (x - t[0]) * (t[5] - t[2])) / d;
      if (u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6) y = Math.max(y, t[1] + u * (t[4] - t[1]) + w * (t[7] - t[1]));
    }
    return y;
  };
  let points = 0, lo = Infinity, hi = -Infinity, steepest = 0;
  for (const st of cable) {
    const id = st.id;
    steepest = Math.max(steepest, Math.abs(gr.grade(id, st.len / 2)));
    for (let s = 0.25; s < st.len; s += 0.5) for (const lane of [-1.5, 1.5]) for (const [k, hex] of [[-0.72, RAIL_COL], [0, SLOT_COL], [0.72, RAIL_COL]]) {
      const p = G.streetPt(id, s, lane + k), up = top(hex, p.x, p.z) - top(C.asphalt, p.x, p.z);
      points++; lo = Math.min(lo, up); hi = Math.max(hi, up);
      if (!(up >= 0.01 && up <= 0.035)) fail(`street ${id} at ${s} m, ${(lane + k).toFixed(2)} across: the ${hex === RAIL_COL ? "rail" : "slot"} is ${up.toFixed(3)} m over the road`);
    }
  }
  console.log(`cablehills: ${ID}: steepest ${(steepest * 100).toFixed(1)}%; ${points} points of rail and slot ${(lo * 100).toFixed(1)} to ${(hi * 100).toFixed(1)} cm over the road`);

  // 3. The cars.
  let turned = 0, crested = 0, graded = 0;
  const line = new Set(cable.map((st) => st.id)), m4 = new THREE.Matrix4(), w = new THREE.Vector3();
  for (const l of lines) for (const at of [l.reduce((a, b) => (gr.node(b.n0) + gr.node(b.n1) > gr.node(a.n0) + gr.node(a.n1) ? b : a)), l[0], l[l.length - 1]]) {
    const end = at === l[0] ? 0 : at === l[l.length - 1] ? 1 : -1, stop = G.nodes[end ? at.n1 : at.n0];
    const focus = G.streetPt(at.id, end === 0 ? 0 : at.len, 0), name = `${at.name} at z ${focus.z}`;
    const T = new Traffic(), V = new TrafficView(new THREE.Scene(), new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial(), null);
    const was = new Map<number, number>(), ids = new Set<number>(), turnedAt = new Map<number, number>();
    let frames = 0, grade = 0, slow = 0, worstWheel = 0, least = Infinity, turns = 0, crests = 0, fastest = 0, nearest = Infinity;
    for (let i = 0; i < RUN_SECS / SIM_DT; i++) {
      // (Seen from beside a cable car on its line's last street, so it stays and turns round.)
      const last = ((T as any).cars as any[]).find((c) => c.cable && !c.next), eye = last ? { x: last.x, z: last.z, h: last.h } : null;
      T.step(P, i * SIM_DT, [], focus, [], 0, [], null, null, null, [], [], eye);
      V.draw(T, 1, null, gr);
      const mesh = (V as any).byKind.get("cablecar").mesh as THREE.InstancedMesh, cars = (T as any).cars as any[];
      const turning = (c: any) => (i - (turnedAt.get(c.id) ?? -Infinity)) * SIM_DT < TURN_SECS;
      let k = 0;
      for (const c of cars) {
        if (!c.cable) continue;
        const who = `at ${(i * SIM_DT).toFixed(1)} s: cable car ${c.id} at (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`;
        ids.add(c.id); frames++; fastest = Math.max(fastest, c.v); nearest = Math.min(nearest, Math.hypot(c.x - stop.x, c.z - stop.z));
        const old = was.get(c.id);
        if (old !== undefined && Math.cos(c.h - old) < 0) { turns++; turnedAt.set(c.id, i); }
        was.set(c.id, c.h);
        // (On its line: within the two inner lanes of one of its streets.)
        let off = Infinity, on = -1;
        for (const id of line) { const q = G.streetPt(id, G.toStreet(id, c.x, c.z)[0], 0), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < off) { off = d; on = id; } }
        if (off > 1.75) fail(`${who} is ${off.toFixed(2)} m off its line`);
        else {
          const g = Math.abs(gr.grade(on, G.toStreet(on, c.x, c.z)[0]));
          if (g > 0.1) { grade++; if (c.v < 0.5) slow++; }
        }
        mesh.getMatrixAt(k++, m4);
        for (const x of [-2.9, 2.9]) for (const z of [-0.65, 0.65]) {
          w.set(x, 0, z).applyMatrix4(m4);
          const e = Math.abs(w.y - gr.at(w.x, w.z));
          worstWheel = Math.max(worstWheel, e);
          if (e > 0.05) fail(`${who}: a wheel is ${e.toFixed(3)} m off the ground`);
        }
        // (The underside: the trucks' box 0.3 m up over its 7.4 m, and the floor's ends 0.6 m up.)
        for (let x = -4.2; x <= 4.2; x += 0.3) {
          w.set(x, Math.abs(x) <= 3.7 ? 0.3 : 0.6, 0).applyMatrix4(m4);
          const up = w.y - gr.at(w.x, w.z);
          least = Math.min(least, up);
          if (up < 0.1) fail(`${who}: its underside is ${up.toFixed(3)} m over the road ${x.toFixed(1)} m along it`);
        }
        const gy = gr.at(c.x, c.z), fx = Math.cos(c.h) * 18, fz = -Math.sin(c.h) * 18;
        if (gy - (gr.at(c.x + fx, c.z + fz) + gr.at(c.x - fx, c.z - fz)) / 2 > 0.4) crests++;
        for (const o of cars) if (o !== c && (o.cable || (!turning(c) && !turning(o))) && Math.hypot(o.x - c.x, o.z - c.z) < 12) {
          // (Two boxes overlap when no side of either parts them.)
          let apart = false;
          for (const h of [c.yaw, c.yaw + Math.PI / 2, o.yaw, o.yaw + Math.PI / 2]) {
            const ux = Math.cos(h), uz = -Math.sin(h), reach = (q: any) => Math.abs(Math.cos(q.yaw - h)) * q.kind.len / 2 + Math.abs(Math.sin(q.yaw - h)) * q.kind.width / 2;
            if (Math.abs((o.x - c.x) * ux + (o.z - c.z) * uz) > reach(c) + reach(o) - 0.1) apart = true;
          }
          if (!apart) fail(`${who} runs into a ${o.kind.id} at (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`);
        }
      }
    }
    if (fastest > SPEED_MAX) fail(`a cable car at ${fastest.toFixed(1)} m/s round ${name}`);
    if (frames < 60 / SIM_DT) fail(`only ${(frames * SIM_DT).toFixed(0)} s of cable cars round ${name}`);
    if (end >= 0 && nearest > END_MAX) fail(`no cable car came nearer than ${nearest.toFixed(0)} m to its line's end round ${name}`);
    turned += turns; crested += crests;
    graded += grade;
    console.log(`cablehills: ${ID}: round ${name}: ${ids.size} cable cars, ${(frames * SIM_DT).toFixed(0)} s of running, ${(grade * SIM_DT).toFixed(0)} s on a grade (${(slow * SIM_DT).toFixed(0)} s standing there), ${(crests * SIM_DT).toFixed(0)} s over a crest, ${turns} turned round; at most ${fastest.toFixed(1)} m/s, wheels within ${(worstWheel * 100).toFixed(1)} cm, underside ${(least * 100).toFixed(0)} cm clear`);
  }
  if (graded < 60 / SIM_DT) fail(`only ${(graded * SIM_DT).toFixed(0)} s of cable cars on a grade`);
  if (!turned) fail(`no cable car turned round`);
  if (!crested) fail(`no cable car went over a crest`);
}
if (fails.length) { console.error(`FAIL (${fails.length}):\n${fails.join("\n")}`); (globalThis as any).process.exit(1); }
console.log("PASS");
