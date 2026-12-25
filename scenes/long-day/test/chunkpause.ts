// Test: a chunk comes out the same however its build is paused. A chunk's builder pauses between the parts of
// its tile (src/city.ts tileParts), and other tiles can be drawn meanwhile: a probe of another block, or a part of
// another city. Every chunk of a few cities is built straight through, then again with a tile of another city, of
// another style, drawn at each pause. Both must give the same geometry, lists and lamps, so whatever a tile keeps
// in module state must be put back after a pause (setAside). Then builds are dropped at each of their pauses in
// turn, and must hand back every sign and plate slot they took.
//
//   make run TEST=chunkpause [ARGS="port-ferryport ..."]
import * as THREE from "three@0.187.0";
import { LAMP_SITES } from "../src/atmosphere.ts";
import { cityBatches, makeCityChunkBuilder } from "../src/city.ts";
import { disposeTree } from "../src/chunks.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { CityPlan } from "../src/cityplan.ts";
import { plateAtlas, signAtlas } from "../src/signs.ts";
import { cityById } from "../src/visits.ts";

const proc = (globalThis as any).process, { createHash } = proc.getBuiltinModule("node:crypto");
// (Flat and hill towns, and the towns whose dressing or theme keeps state of its own.)
const NAMED: string[] = proc.argv.slice(2), IDS = NAMED.length ? NAMED : ["port-ferryport", "coastal-golden-hollow", "desert-saguaro-springs", "popup-storybrook", "whimsy-fizzlebury"], EVERY = NAMED.length ? 1 : 3;
const mats = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
const cpPlan = (id: string) => { const F = cityById(id)!, p = new CityPlan(F.key, cityStyleOf(F)); p.climate = { season: "autumn", weather: "clear", snowCover: false }; while (!p.prepare(1)); return p; };
const others = [cpPlan("metro-midtown"), cpPlan("victorian-ravensgate")];
let failed = false;

function cpHash(g: THREE.Object3D | null): string {
  const h = createHash("sha1"); if (!g) return "none";
  g.traverse((o: any) => {
    const geo = o.geometry as THREE.BufferGeometry | undefined; h.update(o.type + (o.count ?? ""));
    // (A sign shows whichever free slot of its atlas it was given, so where it is read from is left out.)
    const slotted = o.material === signAtlas.material || o.material === plateAtlas.material;
    if (geo) for (const k of Object.keys(geo.attributes).sort()) {
      if (slotted && k === "uv") continue;
      const a = (geo.attributes[k] as any).array ?? (geo.attributes[k] as any).data.array; h.update(k).update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    }
    if (geo?.index) { const a = geo.index.array; h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
  });
  h.update(JSON.stringify([g.userData.over, g.userData.masses, g.userData.district, LAMP_SITES.get(g as THREE.Group)]));
  return h.digest("hex");
}
for (const id of IDS) {
  const plan = cpPlan(id), build = makeCityChunkBuilder(mats, plan); let chunks = 0, pauses = 0, n = 0;
  for (let cx = CITY_LO; cx <= CITY_HI; cx++) for (let cz = CITY_LO; cz <= CITY_HI; cz++) {
    if (cityDistance(cx, cz) > 0 || n++ % EVERY) continue;
    const go = (pause: () => void) => { const g = build(cx, cz); let r = g.next(); while (!r.done) { pause(); r = g.next(); } const h = cpHash(r.value); if (r.value) disposeTree(r.value); return h; };
    const straight = go(() => {});
    const paused = go(() => { const p = others[pauses++ % others.length]; cityBatches(p, CITY_LO + 8 + pauses % 7, CITY_LO + 8 + pauses % 5, null); });
    chunks++;
    if (straight !== paused) { failed = true; console.error(`${id}: chunk ${cx},${cz} comes out different when another city is drawn in its pauses`); }
  }
  console.log(`${id}: ${chunks} chunks, ${pauses} pauses`);
  // (Dropped at its first pause, its second, and so on.)
  const free = () => [signAtlas, plateAtlas].map((a) => a.freeSlots).join(" and "), before = free();
  for (let cx = -2; cx <= 1; cx++) for (let stop = 1, done = false; !done; stop++) {
    const g = build(cx, 0); let r = g.next();
    for (let k = 1; k < stop && !r.done; k++) r = g.next();
    if (r.done) { if (r.value) disposeTree(r.value); done = true; } else g.return(null);
    if (free() !== before) { failed = true; console.error(`${id}: chunk ${cx},0 dropped at pause ${stop} keeps sign or plate slots: ${before} were free before it, ${free()} after`); done = true; }
  }
}
if (failed) proc.exit(1);
